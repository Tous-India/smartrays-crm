import { useCallback, useEffect, useRef, useState } from "react";
import useIsOnline from "../../../hooks/useIsOnline";
import { getMyAttendance } from "../api/attendanceApi";
import { findOpenRecord, findTodayRecord, monthKey } from "../attendance.utils";

/**
 * The caller's own records for the current month (`GET /attendance/me`),
 * and the two records the shift card is about: the open one, if any, and
 * today's latest. The same source the web header reads — the app derives
 * "am I checked in" from this record and nothing else (final-plan.md §7.71).
 *
 * A reload that fails keeps the records already read (2026-12-15): one
 * dropped request used to replace the shift, and its Check out button, with
 * an error. `error` is therefore only set until the first good answer, and
 * `hasLoaded` says whether there has been one — "no open record" means "not
 * on a shift" only then. Back online, it reads again by itself.
 */
function useMyAttendance() {
  const [records, setRecords] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hasLoaded, setHasLoaded] = useState(false);
  const hasLoadedRef = useRef(false);
  const isOnline = useIsOnline();
  const wasOnline = useRef(isOnline);

  const refetch = useCallback(async () => {
    try {
      const response = await getMyAttendance(monthKey());
      setRecords(response.data.data);
      setError(null);
      hasLoadedRef.current = true;
      setHasLoaded(true);
    } catch (fetchError) {
      if (!hasLoadedRef.current) {
        setError(fetchError);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refetch();
  }, [refetch]);

  useEffect(() => {
    if (isOnline && !wasOnline.current) {
      refetch();
    }
    wasOnline.current = isOnline;
  }, [isOnline, refetch]);

  return {
    records,
    openRecord: findOpenRecord(records),
    todayRecord: findTodayRecord(records),
    isLoading,
    hasLoaded,
    error,
    refetch,
  };
}

export default useMyAttendance;
