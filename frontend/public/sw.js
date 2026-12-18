/* eslint-env serviceworker */

/**
 * Smartrays service worker.
 *
 * 2026-08-07 (§6.7): Web Push — show a push, route its click.
 * 2026-12-18 (iPhone PWA, Step 1): app shell only.
 *   - Pages (navigations) always come from the network. When there is no
 *     network, the cached /offline.html "You are offline" screen is shown.
 *     HTML is never cached, so a deploy can never be hidden behind a stale
 *     page.
 *   - Built files under /assets/ have a content hash in their name, so they
 *     never change: cache-first, kept per build and dropped with the build.
 *   - NEVER cached: API calls (/api/ and any other origin, e.g. the backend
 *     domain), the APK files and /app/version.json, this file, anything that
 *     is not a GET.
 *   - A new build waits instead of taking over mid-task. The page shows
 *     "Update available — Reload"; Reload posts SKIP_WAITING.
 *
 * BUILD_ID is replaced at build time (vite.config.js swBuildId), so every
 * deploy is a byte-different sw.js and the browser sees the update.
 *
 * ROUTE TABLE — must stay identical to
 * `src/modules/notification/notificationRoutes.js`. A service worker is a
 * standalone script served from `public/` and cannot import from `src/`, so
 * this is a second copy by necessity. `notificationRoutes.test.js` parses
 * both files and fails if they diverge; without that guard a push and an
 * in-app click would silently drift to different destinations.
 */
// Must stay identical to src/modules/notification/notificationRoutes.js —
// notificationRoutes.test.js parses this file and fails on drift. `tickets`
// was dropped from both 2026-08-07 when Tickets was deferred from the UI; a
// ticket push now opens the app root rather than a dead /tickets/:id.
const MODULE_ROUTES = {
  leads: (id) => `/leads/${id}`,
  leave: () => "/attendance",
  attendance: () => "/attendance",
  complaints: (id) => `/complaints/${id}`,
  complaint_summary: () => "/complaints",
  // Expenses (2026-12-07): the list opens the claim itself.
  expenses: (id) => `/expenses?open=${id}`,
  projects: (id) => `/projects/${id}`,
  // AMC renewal and system warranty reminders (2026-12-11).
  amc: () => "/amc",
  customers: (id) => `/customers/${id}`,
  // A new service, or an AMC cleaning visit made into one (15 Dec audit).
  services: () => "/services",
};

function routeForNotification(payload) {
  const module = payload && payload.relatedEntity && payload.relatedEntity.module;
  const id = payload && payload.relatedEntity && payload.relatedEntity.id;
  const build = module ? MODULE_ROUTES[module] : null;

  if (!build) {
    return null;
  }

  const path = build(id);

  return path.endsWith("/undefined") || path.endsWith("/null") ? null : path;
}

const BUILD_ID = "__BUILD_ID__";
const CACHE_PREFIX = "smartrays-";
const SHELL_CACHE = `${CACHE_PREFIX}shell-${BUILD_ID}`;
const ASSET_CACHE = `${CACHE_PREFIX}assets-${BUILD_ID}`;
const OFFLINE_URL = "/offline.html";
// The offline screen and the icons it shows. Nothing else is pre-cached.
const SHELL_FILES = [OFFLINE_URL, "/app/icon.png"];
// Hashed build files are small, but a long-lived tab can pull many chunks.
const MAX_ASSETS = 150;

/** Which requests this worker may answer from a cache: "page" | "asset" | null. */
function cacheRole(request) {
  if (request.method !== "GET") return null;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return null; // backend domain, fonts, maps…
  const p = url.pathname;
  if (p.startsWith("/api/") || p === "/api") return null;
  if (p === "/sw.js" || p.endsWith(".apk") || p === "/app/version.json") return null;
  if (request.mode === "navigate") return "page";
  if (p.startsWith("/assets/")) return "asset";
  if (SHELL_FILES.includes(p)) return "shell"; // the offline screen's icon
  return null;
}

async function trimAssets(cache) {
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - MAX_ASSETS))) await cache.delete(key);
}

async function assetResponse(request) {
  const cache = await caches.open(ASSET_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response && response.ok && response.type === "basic") {
    await cache.put(request, response.clone());
    await trimAssets(cache);
  }
  return response;
}

async function pageResponse(request) {
  try {
    return await fetch(request);
  } catch {
    const offline = await caches.match(OFFLINE_URL);
    return offline || new Response("You are offline", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}

// Install: pre-cache the offline screen. No skipWaiting here — a new build
// waits until the person taps "Reload" (or every tab is closed). The first
// install has nothing to wait for and activates at once.
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_FILES)));
});

// Activate: drop every older build's caches, then control open pages.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith(CACHE_PREFIX) && n !== SHELL_CACHE && n !== ASSET_CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const role = cacheRole(event.request);
  if (role === "page") event.respondWith(pageResponse(event.request));
  else if (role === "asset") event.respondWith(assetResponse(event.request));
  else if (role === "shell") event.respondWith(caches.match(event.request).then((hit) => hit || fetch(event.request)));
  // Everything else is not touched: the browser fetches it as if there were no worker.
});

/**
 * `notification.service.js#createNotification` sends
 * `{ type, message, relatedEntity }`. There is no title field, so the type
 * supplies a human heading and the message is the body.
 */
const TYPE_TITLES = {
  lead_created: "New lead",
  lead_assigned: "Lead assigned to you",
  lead_follow_up_due: "Follow-up due",
  ticket_assigned: "Ticket assigned to you",
  leave_requested: "Leave request",
  leave_approved: "Leave approved",
  leave_declined: "Leave declined",
  leave_unapproved_absence: "Unapproved absence recorded",
  attendance_check_in: "Checked in",
  attendance_break_in: "Break started",
  attendance_break_out: "Break ended",
  attendance_check_out: "Checked out",
};

self.addEventListener("push", (event) => {
  let payload = {};

  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    // A malformed or non-JSON push must still surface something rather than
    // throwing inside the handler and showing nothing at all.
    payload = { message: event.data ? event.data.text() : "" };
  }

  const title = TYPE_TITLES[payload.type] || "Smartrays";
  const body = payload.message || "You have a new notification";

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/smart-favicon.webp",
      badge: "/smart-favicon.webp",
      // Same tag per type collapses a burst (four attendance events in a
      // minute) into one entry instead of stacking four.
      tag: payload.type || "smartrays",
      renotify: true,
      data: { url: routeForNotification(payload) },
    })
  );
});

/**
 * Focus an ALREADY-OPEN tab rather than opening a second one, navigating it
 * if the notification points somewhere specific. Opening a duplicate tab of
 * an app the user already has open is the most common service-worker
 * annoyance, and it loses their in-page state.
 */
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const target = event.notification.data && event.notification.data.url;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          // Same-origin tab already open: focus it, and navigate only when
          // there is somewhere specific to go.
          if (client.url.startsWith(self.location.origin) && "focus" in client) {
            const focused = client.focus();

            if (target && "navigate" in client) {
              return focused.then(() => client.navigate(target)).catch(() => focused);
            }

            return focused;
          }
        }

        return self.clients.openWindow(target || "/");
      })
  );
});
