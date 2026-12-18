/**
 * The page half of public/sw.js (iPhone PWA, Step 1, 18 Dec 2026).
 *
 * Registers the worker on every browser that has service workers (Safari on
 * iPhone included, also before the CRM is added to the Home Screen), and
 * watches for a new build: when one is installed and waiting, the page shows
 * "Update available — Reload". Nothing reloads on its own, so nobody loses a
 * half-filled form.
 */

const SW_URL = "/sw.js";
// The browser re-checks sw.js on navigations, but this is a single-page app
// that can stay open all day, so ask again now and then and on return.
const UPDATE_CHECK_MS = 30 * 60 * 1000;

let waitingWorker = null;
let registration = null;
let reloading = false;
const listeners = new Set();

function setWaiting(worker) {
  waitingWorker = worker;
  for (const listener of listeners) listener();
}

/** For useSyncExternalStore: is a new build waiting? */
export function subscribeUpdate(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isUpdateWaiting() {
  return Boolean(waitingWorker);
}

function watch(reg) {
  const sw = navigator.serviceWorker;
  // A waiting worker only means "update" when an older one controls this
  // page. On the very first visit there is nothing to update from.
  if (reg.waiting && sw.controller) setWaiting(reg.waiting);

  reg.addEventListener?.("updatefound", () => {
    const worker = reg.installing;
    worker?.addEventListener?.("statechange", () => {
      if (worker.state === "installed" && sw.controller) setWaiting(reg.waiting || worker);
    });
  });

  sw.addEventListener?.("controllerchange", () => {
    if (reloading) window.location.reload();
  });

  const check = () => reg.update?.().catch(() => {});
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") check();
  });
  setInterval(check, UPDATE_CHECK_MS);
}

/** Registers /sw.js. Never throws: a failed registration must not break startup. */
export async function registerAppWorker() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  if (registration) return registration;
  try {
    registration = await navigator.serviceWorker.register(SW_URL);
    if (registration) watch(registration);
    return registration;
  } catch {
    return null;
  }
}

/** "Reload": let the waiting build take over, then reload into it. */
export function applyUpdate() {
  if (!waitingWorker) {
    window.location.reload();
    return;
  }
  reloading = true;
  waitingWorker.postMessage({ type: "SKIP_WAITING" });
  // If the new worker never takes over (e.g. it was replaced), still reload.
  setTimeout(() => window.location.reload(), 3000);
}

/** Tests only. */
export function __resetForTests() {
  waitingWorker = null;
  registration = null;
  reloading = false;
  listeners.clear();
}

export { SW_URL };
