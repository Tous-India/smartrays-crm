import { act, renderHook } from "@testing-library/react-native";
import useServerData from "./useServerData";

/**
 * "Screen shakes while refreshing" (client, 2026-12-14). A quiet reload (on
 * focus, on a poll such as Team > Live every 45 s) that FAILED set `error`,
 * and screens render `isLoading || error || !data ? <ListState/> : list` — so
 * one dropped request on a weak mobile signal swapped the whole list for an
 * error box, and the next good poll swapped it back. A quiet reload with data
 * on screen must keep the data; only the first load (or a pull / "Try again")
 * reports a failure.
 */
jest.mock("@react-navigation/native", () => ({ useFocusEffect: (effect) => require("react").useEffect(effect, [effect]) }));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

async function flush() {
  await act(async () => {
    await Promise.resolve();
  });
}

test("a failed quiet poll keeps the rows and shows no error", async () => {
  const load = jest.fn(async () => ["row"]);
  const { result } = await renderHook(() => useServerData(load, { initialData: null, pollMs: 45000 }));
  await flush();
  expect(result.current.data).toEqual(["row"]);

  load.mockRejectedValueOnce(new Error("offline"));
  await act(async () => jest.advanceTimersByTime(45000));
  await flush();

  expect(result.current.data).toEqual(["row"]);
  expect(result.current.error).toBeNull();
  expect(result.current.isLoading).toBe(false);
});

test("refetchQuietly reloads without the pull spinner, and a failure keeps the rows", async () => {
  const load = jest.fn(async () => ["row"]);
  const { result } = await renderHook(() => useServerData(load, { initialData: null }));
  await flush();

  load.mockRejectedValueOnce(new Error("offline"));
  let pending;
  await act(async () => {
    pending = result.current.refetchQuietly();
  });
  expect(result.current.isRefreshing).toBe(false);
  await act(async () => pending);

  expect(result.current.data).toEqual(["row"]);
  expect(result.current.error).toBeNull();
});

test("the first load still reports its failure", async () => {
  const load = jest.fn(async () => {
    throw new Error("offline");
  });
  const { result } = await renderHook(() => useServerData(load, { initialData: null }));
  await flush();

  expect(result.current.error).toBeTruthy();
  expect(result.current.isLoading).toBe(false);
});
