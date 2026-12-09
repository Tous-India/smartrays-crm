import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * One dashboard widget's fetch: loading → data or error, and a `reload` for
 * the card's "Try again" and after an action (approve, assign). Does nothing
 * while `enabled` is false, so a widget that self-gates never calls its API.
 *
 * `load` returns the value to keep (already unwrapped from the response); the
 * latest `load` is always the one called. `deps` re-run it when they change
 * (e.g. a scope). `reload({ quiet: true })` refreshes without the skeleton,
 * so a list does not flash after an approve.
 */
export function useWidgetData(enabled, load, deps = []) {
  const loadRef = useRef(load);
  const [state, setState] = useState({ data: null, error: null, isLoading: Boolean(enabled) });
  const [runKey, setRunKey] = useState(0);
  const depsKey = JSON.stringify(deps);

  useLayoutEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    if (!enabled) return undefined;

    let cancelled = false;
    Promise.resolve()
      .then(() => loadRef.current())
      .then(
        (data) => !cancelled && setState({ data, error: null, isLoading: false }),
        (error) => !cancelled && setState((previous) => ({ data: previous.data, error, isLoading: false }))
      );

    // Unmounting (or a newer run) makes any answer still in flight stale.
    return () => {
      cancelled = true;
    };
  }, [enabled, runKey, depsKey]);

  const reload = useCallback((options) => {
    if (!options?.quiet) setState((previous) => ({ ...previous, error: null, isLoading: true }));
    setRunKey((key) => key + 1);
  }, []);

  return { ...state, reload };
}

export default useWidgetData;
