import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { getMyAttendance } from "../api/attendanceApi";
import { subscribeToAttendanceChanges } from "../utils/attendanceEvents.js";

const EMPTY = [];

/**
 * Own attendance records for a given month (`GET /attendance/me?month=`) —
 * used both by the Personal Attendance timeline (a user-selected month) and
 * by `CheckInOutWidget` (always the current month, to derive whether a
 * shift is currently open). `openRecord` is the one record with no
 * `checkOut.time` yet — the backend only ever allows one at a time, so
 * finding it is enough to answer "am I checked in right now."
 */
export function useMyAttendance(month) {
  // Silent refresh (client "screen shakes while refreshing", 2026-12-14):
  // every refetch used to flip `isLoading` back on, so the header control
  // (which renders nothing while loading) vanished and came back after each
  // check-in/break/check-out, and the Attendance / My day cards swapped to a
  // skeleton. Now `isLoading` means "no rows for THIS month yet" — the first
  // load, or a different month. A refresh with rows on screen keeps them until
  // the new ones arrive, and a failed refresh keeps them too (no error box).
  const [loaded, setLoaded] = useState({ month: null, records: [] });
  const [failure, setFailure] = useState({ month: null, error: null });
  const monthRef = useRef(month);

  useLayoutEffect(() => {
    monthRef.current = month;
  }, [month]);

  const refetch = useCallback(async () => {
    // A retry after a failed FIRST load goes back to loading.
    setFailure((current) => (current.month === month ? { month: null, error: null } : current));

    try {
      const response = await getMyAttendance(month);
      if (monthRef.current !== month) return;
      setLoaded({ month, records: response.data.data });
      setFailure({ month: null, error: null });
    } catch (fetchError) {
      if (monthRef.current !== month) return;
      setFailure({ month, error: fetchError });
    }
  }, [month]);

  const hasRecords = loaded.month === month;
  const records = hasRecords ? loaded.records : EMPTY;
  const error = !hasRecords && failure.month === month ? failure.error : null;
  const isLoading = !hasRecords && !error;

  useEffect(() => {
    refetch();
  }, [refetch]);

  // Keeps every mounted instance consistent after a check-in/out performed
  // elsewhere (e.g. the header button while `/attendance` is open) — see
  // `utils/attendanceEvents.js` for why this isn't a shared store.
  useEffect(() => subscribeToAttendanceChanges(refetch), [refetch]);

  // An open shift needs a real CHECK-IN, not merely the absence of a
  // check-out (fixed 2026-08-09).
  //
  // This used to be `!record.checkOut?.time` alone. That held while every
  // record an employee had came from their own device, but §7.4g introduced
  // records with checkIn.time AND checkOut.time both null — manual roster
  // marks and leave-approval records. Those matched, so the header announced
  // "Checked In / Tracking active" and computed an elapsed time from a null
  // check-in, rendering NaN:NaN:NaN.
  //
  // The false "tracking active" was the worse half: a manual mark has no
  // check-in moment, nothing is being tracked, and the check-out and break
  // controls keyed off the same flag.
  const openRecord = records.find((record) => record.checkIn?.time && !record.checkOut?.time) || null;

  return { records, openRecord, isLoading, error, refetch };
}

export default useMyAttendance;
