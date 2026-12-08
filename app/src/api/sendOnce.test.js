import { renderHook } from "@testing-library/react-native";
import { isRetryable, newRequestKey, sendOnce, useRequestKeys } from "./sendOnce";

/**
 * Safe automatic retry (2026-12-08): the same ID on every attempt, so the
 * server can return the first result instead of making a second record.
 */
const networkError = () => Object.assign(new Error("Network Error"), { request: {} });
const serverSaid = (status, data = {}) => Object.assign(new Error(`HTTP ${status}`), { request: {}, response: { status, data } });
const noWait = { delays: [0, 0] };

test("a new ID each time, in the characters the server accepts", () => {
  const a = newRequestKey();
  const b = newRequestKey();
  expect(a).not.toBe(b);
  expect(a).toMatch(/^[A-Za-z0-9_-]{8,100}$/);
});

test("a lost connection is retried with the SAME ID, and the answer comes back", async () => {
  const request = jest.fn().mockRejectedValueOnce(networkError()).mockRejectedValueOnce(networkError()).mockResolvedValueOnce({ data: "ok" });

  await expect(sendOnce(request, "key-12345678", noWait)).resolves.toEqual({ data: "ok" });
  expect(request).toHaveBeenCalledTimes(3);
  for (const [config] of request.mock.calls) expect(config.headers["Idempotency-Key"]).toBe("key-12345678");
});

test("gives up after the last retry and throws the error (for the one Try again button)", async () => {
  const request = jest.fn().mockRejectedValue(networkError());
  await expect(sendOnce(request, "key-12345678", noWait)).rejects.toThrow("Network Error");
  expect(request).toHaveBeenCalledTimes(3);
});

test("a refusal from the server is not retried", async () => {
  const request = jest.fn().mockRejectedValue(serverSaid(400));
  await expect(sendOnce(request, "key-12345678", noWait)).rejects.toThrow("HTTP 400");
  expect(request).toHaveBeenCalledTimes(1);
});

test("'the first is still being processed' is waited out", async () => {
  const request = jest.fn().mockRejectedValueOnce(serverSaid(409, { code: "IDEMPOTENCY_IN_PROGRESS" })).mockResolvedValueOnce({ data: "first result" });
  await expect(sendOnce(request, "key-12345678", noWait)).resolves.toEqual({ data: "first result" });
});

test("without an ID: one plain attempt, no header — as before", async () => {
  const request = jest.fn().mockRejectedValue(networkError());
  await expect(sendOnce(request, undefined, noWait)).rejects.toThrow();
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith({});
});

test("which failures are worth another try", () => {
  expect(isRetryable(networkError())).toBe(true);
  expect(isRetryable(serverSaid(503))).toBe(true);
  expect(isRetryable(serverSaid(409, { code: "IDEMPOTENCY_IN_PROGRESS" }))).toBe(true);
  expect(isRetryable(serverSaid(409, { message: "already checked in" }))).toBe(false);
  expect(isRetryable(serverSaid(422))).toBe(false);
});

test("a screen keeps one ID per request until it succeeds; a changed request gets a new one", async () => {
  const { result } = await renderHook(() => useRequestKeys());
  const first = result.current.keyFor({ startDate: "2026-12-22", reason: "Sick" });

  expect(result.current.keyFor({ startDate: "2026-12-22", reason: "Sick" })).toBe(first);
  expect(result.current.keyFor({ startDate: "2026-12-23", reason: "Sick" })).not.toBe(first);

  result.current.forget();
  expect(result.current.keyFor({ startDate: "2026-12-22", reason: "Sick" })).not.toBe(first);
});
