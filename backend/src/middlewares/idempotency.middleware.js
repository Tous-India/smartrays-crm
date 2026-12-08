import IdempotencyRecord, { IDEMPOTENCY_STATES } from "../modules/idempotency/idempotencyRecord.model.js";

/**
 * Safe automatic retry (owner's brief, 2026-12-08). On a bad connection the
 * phone cannot tell "the server never got it" from "the server did it but the
 * answer was lost". So the field app gives every claim, leave request,
 * check-in/out and job photo a unique ID in the `Idempotency-Key` header,
 * keeps it across retries, and this middleware makes the repeats harmless:
 *
 *   first request with the key   runs normally; a 2xx answer is remembered
 *   the same key again           gets the remembered answer; nothing runs
 *   again while the first runs   409 IDEMPOTENCY_IN_PROGRESS (the phone waits and retries)
 *   the first was refused/failed nothing is remembered: the key can try again
 *   the same key, other endpoint 422 (a phone bug, never a silent replay)
 *   no header                    exactly as before (the website sends none)
 *
 * Mount AFTER `authenticate` (keys are per person) and BEFORE the upload
 * middleware, so a repeat does not even read the photo again.
 *
 * A first attempt that never finished (the function was killed mid-request)
 * holds its key for STALE_AFTER_MS; after that a repeat takes it over.
 */
const KEY_PATTERN = /^[A-Za-z0-9_-]{8,100}$/;
const STALE_AFTER_MS = 2 * 60 * 1000;
const DUPLICATE_KEY_ERROR = 11000;

function sendJson(res, statusCode, body) {
  return res.status(statusCode).json(body);
}

async function claimKey({ userId, key, method, path }) {
  try {
    await IdempotencyRecord.create({ userId, key, method, path, state: IDEMPOTENCY_STATES.IN_PROGRESS, startedAt: new Date() });
    return { claimed: true };
  } catch (error) {
    if (error?.code !== DUPLICATE_KEY_ERROR) throw error;
  }

  const existing = await IdempotencyRecord.findOne({ userId, key }).lean();
  if (!existing) {
    // Removed in between (the first attempt was refused): try once more.
    return claimKey({ userId, key, method, path }).catch(() => ({ claimed: false, existing: null }));
  }

  if (existing.state === IDEMPOTENCY_STATES.IN_PROGRESS && Date.now() - new Date(existing.startedAt).getTime() > STALE_AFTER_MS && existing.method === method && existing.path === path) {
    const takenOver = await IdempotencyRecord.findOneAndUpdate(
      { _id: existing._id, state: IDEMPOTENCY_STATES.IN_PROGRESS, startedAt: existing.startedAt },
      { $set: { startedAt: new Date() } },
      { new: true }
    );
    if (takenOver) return { claimed: true };
  }

  return { claimed: false, existing };
}

export default async function idempotency(req, res, next) {
  const key = req.get("Idempotency-Key");
  if (!key) {
    return next();
  }

  if (!KEY_PATTERN.test(key)) {
    return sendJson(res, 400, { success: false, message: "Invalid Idempotency-Key", errors: [] });
  }

  const userId = req.user._id;
  const method = req.method;
  const path = req.originalUrl.split("?")[0];

  let result;
  try {
    result = await claimKey({ userId, key, method, path });
  } catch (error) {
    return next(error);
  }

  if (!result.claimed) {
    const { existing } = result;
    if (existing && (existing.method !== method || existing.path !== path)) {
      return sendJson(res, 422, { success: false, message: "This Idempotency-Key was already used for a different request", errors: [] });
    }
    if (existing?.state === IDEMPOTENCY_STATES.DONE) {
      res.set("Idempotent-Replayed", "true");
      return sendJson(res, existing.statusCode, existing.body);
    }
    return sendJson(res, 409, {
      success: false,
      code: "IDEMPOTENCY_IN_PROGRESS",
      message: "The first attempt is still being processed. Try again in a moment.",
      errors: [],
    });
  }

  // Remember the answer before it goes out (a serverless function may be
  // frozen as soon as the response is sent).
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    res.json = originalJson;
    const ok = res.statusCode >= 200 && res.statusCode < 300;
    const remember = ok
      ? IdempotencyRecord.updateOne(
          { userId, key },
          { $set: { state: IDEMPOTENCY_STATES.DONE, statusCode: res.statusCode, body: JSON.parse(JSON.stringify(body ?? null)) } }
        )
      : IdempotencyRecord.deleteOne({ userId, key });
    remember
      .catch((error) => console.error("[idempotency] could not save the result:", error.message))
      .finally(() => originalJson(body));
    return res;
  };

  return next();
}
