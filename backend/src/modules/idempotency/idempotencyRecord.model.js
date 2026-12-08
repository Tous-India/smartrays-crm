import mongoose from "mongoose";

/**
 * One remembered request (owner's brief, 2026-12-08: safe automatic retry).
 * The field app gives each claim, leave request, check-in/out and job photo a
 * unique ID in the `Idempotency-Key` header and retries on a bad connection.
 * The first request with that ID runs; every repeat gets the first result
 * back. See middlewares/idempotency.middleware.js.
 *
 * Unique per person: two people's phones cannot collide. Kept 7 days (a TTL
 * index) — far longer than any retry.
 */
export const IDEMPOTENCY_STATES = { IN_PROGRESS: "in_progress", DONE: "done" };

const idempotencyRecordSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  key: { type: String, required: true },
  method: { type: String, required: true },
  path: { type: String, required: true },
  state: { type: String, enum: Object.values(IDEMPOTENCY_STATES), required: true },
  statusCode: { type: Number, default: null },
  body: { type: mongoose.Schema.Types.Mixed, default: null },
  startedAt: { type: Date, default: Date.now },
  createdAt: { type: Date, default: Date.now, expires: 7 * 24 * 60 * 60 },
});

idempotencyRecordSchema.index({ userId: 1, key: 1 }, { unique: true });

const IdempotencyRecord = mongoose.model("IdempotencyRecord", idempotencyRecordSchema);

export default IdempotencyRecord;
