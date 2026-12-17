import { renderHook, act } from "@testing-library/react-native";
import { AppState } from "react-native";
import useRefetchOnSync from "./useRefetchOnSync";

/**
 * Found on the emulator (2026-12-03): back online, the queued locations
 * uploaded, but "What the office sees" kept saying "Offline — No internet …
 * Open Wi-Fi settings" — it was read once, when the screen gained focus, and
 * never again. Coming back to the app from the background didn't re-read it
 * either (screen focus doesn't fire for that).
 */
describe("useRefetchOnSync", () => {
  let appStateListener;

  beforeEach(() => {
    appStateListener = null;
    jest.spyOn(AppState, "addEventListener").mockImplementation((event, listener) => {
      appStateListener = listener;
      return { remove: jest.fn() };
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("re-reads once the upload queue has drained", async () => {
    const refetch = jest.fn();
    const hook = await renderHook(({ queued }) => useRefetchOnSync(queued, refetch), { initialProps: { queued: 2 } });
    expect(refetch).not.toHaveBeenCalled();

    await hook.rerender({ queued: 0 });

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  test("does not re-read while the queue only grows (still offline)", async () => {
    const refetch = jest.fn();
    const hook = await renderHook(({ queued }) => useRefetchOnSync(queued, refetch), { initialProps: { queued: 0 } });

    await hook.rerender({ queued: 1 });
    await hook.rerender({ queued: 2 });

    expect(refetch).not.toHaveBeenCalled();
  });

  test("re-reads when the app comes back to the foreground", async () => {
    const refetch = jest.fn();
    await renderHook(() => useRefetchOnSync(0, refetch));

    await act(async () => appStateListener("background"));
    expect(refetch).not.toHaveBeenCalled();

    await act(async () => appStateListener("active"));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
