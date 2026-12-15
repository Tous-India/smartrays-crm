import { act, renderHook } from "@testing-library/react-native";
import NetInfo from "@react-native-community/netinfo";
import useServerData from "./useServerData";

/**
 * Pulling to refresh with no internet (app audit, 2026-12-15): the banner
 * says "showing what was last loaded", so what was last loaded must stay —
 * the cards used to turn into "Could not load". Online, a failed pull still
 * reports its error.
 */
jest.mock("@react-navigation/native", () => ({ useFocusEffect: (effect) => require("react").useEffect(effect, [effect]) }));

const loaded = async (load) => {
  const { result } = await renderHook(() => useServerData(load, { initialData: null }));
  await act(async () => {});
  expect(result.current.data).toEqual(["row"]);
  return result;
};

test("offline, a failed pull keeps what was loaded and shows no error", async () => {
  const load = jest.fn(async () => ["row"]);
  const result = await loaded(load);
  NetInfo.fetch.mockResolvedValueOnce({ isConnected: false, isInternetReachable: false });
  load.mockRejectedValueOnce(new Error("Network Error"));

  await act(async () => result.current.refetch());

  expect(result.current.data).toEqual(["row"]);
  expect(result.current.error).toBeNull();
  expect(result.current.isRefreshing).toBe(false);
});

test("online, a failed pull still reports its error", async () => {
  const load = jest.fn(async () => ["row"]);
  const result = await loaded(load);
  load.mockRejectedValueOnce(new Error("Server error"));

  await act(async () => result.current.refetch());

  expect(result.current.error).toBeTruthy();
});

test("offline and nothing loaded yet: the error is shown", async () => {
  NetInfo.fetch.mockResolvedValueOnce({ isConnected: false, isInternetReachable: false });
  const { result } = await renderHook(() => useServerData(async () => Promise.reject(new Error("Network Error"))));
  await act(async () => {});

  expect(result.current.error).toBeTruthy();
});
