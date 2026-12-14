import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { useMyAttendance } from "./useMyAttendance";
import * as attendanceApi from "../api/attendanceApi";
import { notifyAttendanceChanged } from "../utils/attendanceEvents";
import HeaderAttendanceControl from "../../../layouts/HeaderAttendanceControl";

/**
 * "Screen shakes while refreshing" (client, 2026-12-14). `useMyAttendance`
 * set `isLoading` back to true on EVERY refetch — after any check-in, break or
 * check-out anywhere on the page — so the header control (which renders
 * nothing while loading) vanished and came back, shifting the whole top bar,
 * and the Attendance widget / My day card swapped to a skeleton and back.
 * A refresh with data already on screen must be silent: loading is for the
 * first load of a month only.
 */

vi.mock("../api/attendanceApi", () => ({
  getMyAttendance: vi.fn(),
  breakIn: vi.fn(),
  breakOut: vi.fn(),
  checkIn: vi.fn(),
  checkOut: vi.fn(),
}));
vi.mock("./useCheckedInHeartbeatLoop", () => ({ default: vi.fn() }));
vi.mock("../components/AttendanceCaptureFlow", () => ({ default: () => null }));

const OPEN = { _id: "a1", checkIn: { time: "2026-12-14T04:00:00.000Z" }, checkOut: { time: null } };
const CLOSED = { _id: "a1", checkIn: { time: "2026-12-14T04:00:00.000Z" }, checkOut: { time: "2026-12-14T12:00:00.000Z" } };

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const reply = (records) => ({ data: { data: records } });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useMyAttendance — silent background refresh", () => {
  it("shows the loading state on the very first load", async () => {
    const first = deferred();
    attendanceApi.getMyAttendance.mockReturnValueOnce(first.promise);

    const { result } = renderHook(() => useMyAttendance("2026-12"));

    expect(result.current.isLoading).toBe(true);
    expect(result.current.records).toEqual([]);

    await act(async () => first.resolve(reply([OPEN])));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.records).toEqual([OPEN]);
  });

  it("does NOT go back to loading on a refresh while data is shown, and keeps the old rows until the new ones arrive", async () => {
    attendanceApi.getMyAttendance.mockResolvedValueOnce(reply([OPEN]));
    const { result } = renderHook(() => useMyAttendance("2026-12"));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const refresh = deferred();
    attendanceApi.getMyAttendance.mockReturnValueOnce(refresh.promise);
    act(() => notifyAttendanceChanged());

    expect(attendanceApi.getMyAttendance).toHaveBeenCalledTimes(2);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.records).toEqual([OPEN]);

    await act(async () => refresh.resolve(reply([CLOSED])));
    expect(result.current.records).toEqual([CLOSED]);
    expect(result.current.isLoading).toBe(false);
  });

  it("keeps the rows (and shows no error) when a background refresh fails", async () => {
    attendanceApi.getMyAttendance.mockResolvedValueOnce(reply([OPEN]));
    const { result } = renderHook(() => useMyAttendance("2026-12"));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    attendanceApi.getMyAttendance.mockRejectedValueOnce(new Error("offline"));
    await act(async () => {
      await result.current.refetch();
    });

    expect(result.current.records).toEqual([OPEN]);
    expect(result.current.error).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  it("still reports an error when the FIRST load fails", async () => {
    attendanceApi.getMyAttendance.mockRejectedValueOnce(new Error("offline"));
    const { result } = renderHook(() => useMyAttendance("2026-12"));

    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.isLoading).toBe(false);
  });

  it("treats a different month as a first load (loading, no old month's rows)", async () => {
    attendanceApi.getMyAttendance.mockResolvedValueOnce(reply([OPEN]));
    const { result, rerender } = renderHook(({ month }) => useMyAttendance(month), { initialProps: { month: "2026-12" } });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const next = deferred();
    attendanceApi.getMyAttendance.mockReturnValueOnce(next.promise);
    rerender({ month: "2026-11" });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.records).toEqual([]);

    await act(async () => next.resolve(reply([CLOSED])));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.records).toEqual([CLOSED]);
  });
});

describe("HeaderAttendanceControl — stays put while it refreshes", () => {
  it("keeps the same control node mounted during a background refresh", async () => {
    attendanceApi.getMyAttendance.mockResolvedValueOnce(reply([OPEN]));
    render(<HeaderAttendanceControl />);
    const before = await screen.findByTestId("header-attendance-control");

    const refresh = deferred();
    attendanceApi.getMyAttendance.mockReturnValueOnce(refresh.promise);
    act(() => notifyAttendanceChanged());

    // Mid-refresh: still there (it used to render nothing while loading).
    expect(screen.getByTestId("header-attendance-control")).toBe(before);

    await act(async () => refresh.resolve(reply([OPEN])));
    expect(screen.getByTestId("header-attendance-control")).toBe(before);
  });

  it("uses fixed-width digits for the ticking timer, so the bar does not jiggle every second", async () => {
    attendanceApi.getMyAttendance.mockResolvedValueOnce(reply([OPEN]));
    render(<HeaderAttendanceControl />);

    expect(await screen.findByTestId("header-elapsed-timer")).toHaveClass("tabular-nums");
  });
});
