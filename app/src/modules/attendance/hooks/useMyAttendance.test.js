import { act, renderHook } from "@testing-library/react-native";
import NetInfo from "@react-native-community/netinfo";
import useMyAttendance from "./useMyAttendance";
import { getMyAttendance } from "../api/attendanceApi";

/**
 * One dropped request must not hide the shift (app audit, 2026-12-15). The
 * card shows an error instead of the Check out button whenever `error` is
 * set, and a failed FIRST load used to count as "loaded, no shift", which
 * stops location tracking in the middle of a shift.
 */
jest.mock("../api/attendanceApi", () => ({ getMyAttendance: jest.fn() }));

const open = { _id: "a1", date: new Date().toISOString(), checkIn: { time: new Date().toISOString() } };
const ok = (data) => ({ data: { data } });

afterEach(() => jest.clearAllMocks());

test("a failed reload keeps the open shift and reports no error", async () => {
  getMyAttendance.mockResolvedValueOnce(ok([open]));
  const { result } = await renderHook(() => useMyAttendance());
  await act(async () => {});
  expect(result.current.openRecord).toBeTruthy();

  getMyAttendance.mockRejectedValueOnce(new Error("Network Error"));
  await act(async () => result.current.refetch());

  expect(result.current.openRecord).toBeTruthy();
  expect(result.current.error).toBeNull();
  expect(result.current.hasLoaded).toBe(true);
});

test("a failed first load is an error and is NOT 'loaded'; a good one after it clears both", async () => {
  getMyAttendance.mockRejectedValueOnce(new Error("Network Error"));
  const { result } = await renderHook(() => useMyAttendance());
  await act(async () => {});
  expect(result.current.isLoading).toBe(false);
  expect(result.current.error).toBeTruthy();
  expect(result.current.hasLoaded).toBe(false);

  getMyAttendance.mockResolvedValueOnce(ok([open]));
  await act(async () => result.current.refetch());
  expect(result.current.error).toBeNull();
  expect(result.current.hasLoaded).toBe(true);
});

test("the internet comes back: the shift is read again by itself", async () => {
  let tell;
  NetInfo.addEventListener.mockImplementationOnce((listener) => {
    tell = listener;
    return () => {};
  });
  getMyAttendance.mockRejectedValueOnce(new Error("Network Error")).mockResolvedValue(ok([open]));
  const { result } = await renderHook(() => useMyAttendance());
  await act(async () => tell({ isConnected: false, isInternetReachable: false }));
  expect(result.current.openRecord).toBeFalsy();

  await act(async () => tell({ isConnected: true, isInternetReachable: true }));
  expect(result.current.openRecord).toBeTruthy();
  expect(getMyAttendance).toHaveBeenCalledTimes(2);
});
