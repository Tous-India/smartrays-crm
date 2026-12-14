import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";

/**
 * One request's lifecycle for a screen: load once, reload every time the
 * screen regains focus (a change made elsewhere shows up on return), and
 * reload on demand (pull-to-refresh, "Try again").
 *
 *   isLoading    — true only until the FIRST answer; the list-state spinner
 *   isRefreshing — a later reload in progress; the pull-to-refresh spinner
 *   error        — the last failure, cleared by the next successful load; a
 *                  failed QUIET reload with data on screen leaves it alone
 *   data         — whatever `load` resolved to; `initialData` until then
 *
 * `load` is called with nothing and must return the data (not the axios
 * response). It is captured in a ref, so callers may pass an inline
 * function; pass `deps` for the values that should trigger a fresh load
 * (a month key, a status filter).
 *
 * `pollMs` (optional): also reload quietly every so often while the screen is
 * focused — e.g. the office attendance screen, so a new check-in shows within
 * a minute (owner, 2026-12-11). Nothing runs while the screen is not in view.
 */
function useServerData(load, { initialData = null, deps = [], pollMs = 0 } = {}) {
  const [data, setData] = useState(initialData);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const loadRef = useRef(load);
  const hasLoadedRef = useRef(false);

  loadRef.current = load;

  const run = useCallback(async (mode) => {
    if (mode === "refresh") {
      setIsRefreshing(true);
    }

    try {
      const result = await loadRef.current();
      setData(result);
      setError(null);
    } catch (loadError) {
      // A QUIET reload (focus, poll) that fails keeps what is on screen
      // (client "screen shakes while refreshing", 2026-12-14): screens render
      // `error ? <ListState/> : list`, so one dropped request swapped the
      // whole list for an error box until the next good poll. The first load,
      // a pull and "Try again" still report it.
      if (mode !== "silent" || !hasLoadedRef.current) {
        setError(loadError);
      }
    } finally {
      hasLoadedRef.current = true;
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // A dependency change means the current data is for something else: show
  // the first-load spinner again rather than stale rows.
  useEffect(() => {
    hasLoadedRef.current = false;
    setIsLoading(true);
    run("load");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useFocusEffect(
    useCallback(() => {
      if (hasLoadedRef.current) {
        run("silent");
      }

      if (!pollMs) {
        return undefined;
      }

      const timer = setInterval(() => run("silent"), pollMs);
      return () => clearInterval(timer);
    }, [run, pollMs])
  );

  const refetch = useCallback(() => run("refresh"), [run]);
  // For a screen's own timer (Team > Live): no pull spinner, and a failure
  // keeps the rows on screen.
  const refetchQuietly = useCallback(() => run("silent"), [run]);

  return { data, isLoading, isRefreshing, error, refetch, refetchQuietly };
}

export default useServerData;
