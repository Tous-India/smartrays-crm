import { useEffect, useState } from "react";
import { fetchMyAssignedWork } from "../modules/user/api/selfApi";
import useSessionStore from "../store/sessionStore";
import { NOTIFICATIONS_CHANGED_EVENT } from "../modules/notification/notificationEvents";

/**
 * What is assigned to me, per kind of work (18 Dec 2026) — `GET
 * /users/me/assigned`. Whoever is given work can open it even without the
 * module's own permission (an accountant given a site visit), so the menu
 * and the page guards ask "may I, OR do I have work here?".
 *
 * One request per signed-in person, shared by every caller; asked again when
 * the tab comes back or notifications change (new work usually arrives with
 * a notification).
 */
const EMPTY = { services: 0, visits: 0, complaints: 0, projects: 0, amc: 0, leads: 0 };
let cache = { userId: null, counts: null, promise: null };
const listeners = new Set();

function load(userId, force = false) {
  if (!force && cache.userId === userId && (cache.counts || cache.promise)) return cache.promise;
  const promise = fetchMyAssignedWork()
    .then((response) => ({ ...EMPTY, ...response.data.data }))
    .catch(() => (cache.userId === userId && cache.counts) || EMPTY)
    .then((counts) => {
      if (cache.promise === promise) {
        cache = { userId, counts, promise: null };
        listeners.forEach((listener) => listener());
      }
      return counts;
    });
  cache = { userId, counts: cache.userId === userId ? cache.counts : null, promise };
  return promise;
}

/** For tests: forget what was fetched. */
export function resetAssignedWork() {
  cache = { userId: null, counts: null, promise: null };
}

export function useAssignedWork() {
  const userId = useSessionStore((state) => state.user?._id ?? null);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!userId) return undefined;
    const listener = () => setTick((tick) => tick + 1);
    listeners.add(listener);
    load(userId);
    const refresh = () => load(userId, true);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      listeners.delete(listener);
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [userId]);

  const known = Boolean(userId) && cache.userId === userId && Boolean(cache.counts);
  return { counts: known ? cache.counts : EMPTY, isLoading: Boolean(userId) && !known };
}

export default useAssignedWork;
