import { act, renderHook } from "@testing-library/react-native";
import useServerData from "./useServerData";

// A screen in view: the focus effect runs like an ordinary effect, and its
// cleanup runs on unmount (as when the screen loses focus).
jest.mock("@react-navigation/native", () => ({ useFocusEffect: (effect) => require("react").useEffect(effect, [effect]) }));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

async function flush() {
  await act(async () => {
    await Promise.resolve();
  });
}

test("with pollMs it reloads quietly every interval while in view, and stops when it leaves (owner, 2026-12-11)", async () => {
  const load = jest.fn(async () => ["row"]);
  const { result, unmount } = await renderHook(() => useServerData(load, { initialData: [], pollMs: 60000 }));
  await flush();

  const afterFirstLoad = load.mock.calls.length;
  expect(result.current.data).toEqual(["row"]);

  await act(async () => jest.advanceTimersByTime(60000));
  await flush();
  expect(load.mock.calls.length).toBe(afterFirstLoad + 1);
  expect(result.current.isRefreshing).toBe(false);

  await unmount();
  await act(async () => jest.advanceTimersByTime(180000));
  expect(load.mock.calls.length).toBe(afterFirstLoad + 1);
});

test("without pollMs nothing reloads on a timer", async () => {
  const load = jest.fn(async () => []);
  await renderHook(() => useServerData(load));
  await flush();
  const calls = load.mock.calls.length;

  await act(async () => jest.advanceTimersByTime(300000));
  expect(load.mock.calls.length).toBe(calls);
});
