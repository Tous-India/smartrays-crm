import { useCallback, useRef } from "react";

/**
 * Safe automatic retry (owner's brief, 2026-12-08). On a weak connection a
 * claim, leave request, check-in/out or job photo can reach the server while
 * its answer is lost. Sending it again used to risk a second record, so the
 * person had to judge whether to press "Try again".
 *
 * Now each such action gets a unique ID (`requestKey`), sent as the
 * `Idempotency-Key` header. The server remembers the first answer for that ID
 * and returns it for any repeat without creating anything
 * (backend: middlewares/idempotency.middleware.js). So the app can retry by
 * itself: a few times, with a pause, before showing "Try again" — and that
 * button reuses the same ID too.
 */
export const RETRY_DELAYS_MS = [1500, 4000];

let counter = 0;

/** A new ID: time + counter + randomness, in the characters the server accepts. */
export function newRequestKey() {
  counter = (counter + 1) % 1e6;
  const random = () => Math.random().toString(36).slice(2, 10).padEnd(8, "0");
  return `${Date.now().toString(36)}-${counter.toString(36)}-${random()}${random()}`;
}

/** A failure that a repeat with the same ID may fix: never reached, server error, or the first still running. */
export function isRetryable(error) {
  const response = error?.response;
  if (!response) {
    return Boolean(error?.request || error?.message === "Network Error" || error?.code === "ECONNABORTED");
  }
  return response.status >= 500 || (response.status === 409 && response.data?.code === "IDEMPOTENCY_IN_PROGRESS");
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Runs `request(config)` with the ID header; repeats a retryable failure after
 * each of RETRY_DELAYS_MS. Without a key it is one plain attempt, as before.
 */
export async function sendOnce(request, requestKey, { delays = RETRY_DELAYS_MS } = {}) {
  if (!requestKey) {
    return request({});
  }

  const config = { headers: { "Idempotency-Key": requestKey } };
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await request(config);
    } catch (error) {
      if (attempt >= delays.length || !isRetryable(error)) {
        throw error;
      }
      await wait(delays[attempt]);
    }
  }
}

/**
 * One ID per distinct action on a screen. `keyFor(what)` returns the same ID
 * for the same `what` (the same photo, the same leave dates…) until `forget()`
 * after success — so "Try again" repeats safely, and a changed request gets a
 * new ID.
 */
export function useRequestKeys() {
  const keys = useRef(new Map());

  const keyFor = useCallback((what) => {
    const name = typeof what === "string" ? what : JSON.stringify(what);
    if (!keys.current.has(name)) {
      keys.current.set(name, newRequestKey());
    }
    return keys.current.get(name);
  }, []);

  const forget = useCallback(() => keys.current.clear(), []);

  return { keyFor, forget };
}
