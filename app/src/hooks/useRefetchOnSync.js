import { useEffect, useRef } from "react";
import { AppState } from "react-native";

/**
 * Re-reads server data that depends on what the phone has uploaded — "What
 * the office sees" — at the two moments it can have changed without the
 * screen noticing (2026-12-03):
 *
 * - the upload queue drained (`queuedCount` went down): the office now has
 *   the locations, so its answer is no longer "Offline";
 * - the app came back to the foreground: screen focus doesn't fire for that,
 *   so without this the card shows whatever it read hours ago.
 */
function useRefetchOnSync(queuedCount, refetch) {
  const previousQueued = useRef(queuedCount);
  const latestRefetch = useRef(refetch);
  latestRefetch.current = refetch;

  useEffect(() => {
    if (queuedCount < previousQueued.current) {
      latestRefetch.current();
    }
    previousQueued.current = queuedCount;
  }, [queuedCount]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") {
        latestRefetch.current();
      }
    });

    return () => subscription.remove();
  }, []);
}

export default useRefetchOnSync;
