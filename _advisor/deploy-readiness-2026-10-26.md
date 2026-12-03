# Deploy readiness — updated 2026-12-03 (NOT deployed)

Branch: `backup/full-2026-12-03` (pushed; local = remote) — 183 commits ahead of `main`. Nothing has been
deployed, no Vercel setting changed, the production database was never touched. Deploying is the owner's go.

## What changed since 2026-10-26

1. **Payroll gap rule — done (owner's yes, 2026-12-03).** See "Working hours" below. Commit `657e8a6`.
2. Leave approvals in the app: a refusal now shows inside the row that was decided, not off-screen at the
   top (`af5ba4a`).
3. A web test that typed the fixed date "25 Oct 2026" started failing on 26 Oct, because the picker rightly
   refuses past dates. The test now uses a date a week from today (`1265c43`). Test-only change.
4. Crons checked against Vercel's current limits: they fit every plan, so no merge is needed (see "Crons").
5. **Owner's decisions 2026-12-03 (second message):** (a) shifts closed before the deploy keep their old hours,
   with no recalculation; (b) late fixes may raise a shift's hours only until that month's payroll is APPROVED. After
   that the hours stay, and the difference is recorded and sent to the admin as a payroll adjustment to consider.
   Built and tested; see "Working hours". (c) The web Maps key is a hard blocker before the web deploy (below).

## ⛔ HARD BLOCKER — web Google Maps key BEFORE the web deploy

Set `VITE_GOOGLE_MAPS_API_KEY` in the **frontend** Vercel project (Production) **before** deploying the web.

- **Why:** the live site (`main`) draws its maps with Leaflet, which needs no key, and they work today. This branch
  replaces them with Google Maps. Deployed without the key, every map shows "Map not configured", including the
  Live Map the managers use.
- **Timing:** `VITE_` values are baked into the bundle when Vite builds it. Setting the key after the deploy changes
  nothing until there's a new build. Set it first, then deploy.
- **The key:** a browser key restricted to the CRM's domains (HTTP referrers), with only "Maps JavaScript API"
  enabled. The Google Cloud project and billing are the owner's.
- **Check after the web deploy:** open the Live Map and the attendance map in production. The map should draw, with
  no "Map not configured" and no Google error in the browser console.

## Verdict

**Ready to deploy once the owner says go AND the web Maps key is set.** The tests pass, the database changes only
add things, and the cron endpoints are already protected by the existing secrets. Order:

1. Set `VITE_GOOGLE_MAPS_API_KEY` in the frontend Vercel project (hard blocker, above).
2. Deploy the backend, then smoke-test login and check-in/out against it.
3. Deploy the web, then check the maps.
4. Hand out the production APK. The app's Android Maps key goes into `app/.env.production` before the APK is
   rebuilt; without it, maps in the app say "Map not configured", but nothing that works today stops working.
5. **Firebase can follow after the deploy.** Until then there's no push; the in-app notification list covers it.

## Working hours — the payroll gap rule (new 2026-12-03)

**Rule:** a silent window counts against working hours only where the phone recorded NO locations. Fixes captured
during the window prove the employee was tracked, so they cancel the deduction. That includes fixes queued offline
and uploaded later, judged by when they were captured (`capturedAt`). Signed-out / phone-off windows still deduct.

**How:** each gap is cut at its captured fixes. Only the stretches longer than 10 minutes
(`ATTENDANCE_GAP_THRESHOLD_MINUTES`, the same threshold that defines a gap) are deducted. The deducted stretches
are stored on the record as `untrackedGaps`. That list is needed because pings expire after 45 days, and an admin
correction reuses the stored list. If queued fixes arrive after checkout, the batch upload recalculates the hours.
The raw `connectivityGaps` are kept as they are.

**Same numbers everywhere:** the app shows the server's `workingHours`. The web's "Connected" / "Not Tracked" and
red bands now read `untrackedGaps`, so they agree with the server and with payroll.

| Case | Before | After |
|---|---|---|
| Deepak, 23 Oct 6:23–8:48 PM (local DB, real record), signed out 6:44–8:47, no fixes in that window | 0.37 h | **0.37 h** (unchanged — signed out still deducts) |
| Offline queue (test): 2h 25m shift, server hears nothing from 21 min in until checkout, phone captured a fix every 5 min, uploaded from the queue | 0.35 h | **2.42 h** |
| Partly covered (test): same shift, fixes for the first hour of the silence, then the phone died | 0.35 h | **1.42 h** |

All 30 closed shifts with gaps in the local DB give the same hours under both rules. None of them had fixes inside
a gap.

**Late fixes and approved payroll (owner's decision 2026-12-03):** if queued fixes arrive after checkout, the hours
may rise only while that month's payroll is draft or in review. Once it is **approved or paid**, the shift keeps the
hours the payslip showed. The fixes are still stored. The would-be difference is added to the shift's
`lateHoursCorrections` (payslip hours, tracked hours, difference, payroll month). Every admin also gets an in-app
notification ("Hours changed after payroll", also sent as a push once Firebase is on), for example:

> Field Employee's shift on 3 Dec 2026: late location fixes make it 2.42 h (payslip used 0.35 h, +2.07 h).
> December 2026 payroll is approved, so the shift was not changed — add a payroll adjustment if due.

A second batch that doesn't change the tracked hours doesn't notify again. The shift's month is the same calendar
month payroll counts it in. Tests: 7 new, 3 of them (approved, paid, no repeat notice) failing before the change;
the draft/review tests guard the behaviour that already worked.

Note: pay is calculated from DAY counts, not hours. `workingHours` is "reported only" on the payslip. So the hours
difference is information for the admin, and any money adjustment is the admin's judgement.

**Watch:**
- Shifts closed before the deploy are NOT recalculated and keep their old hours (owner's decision 2026-12-03).
- During an OPEN shift the web still shows every raw gap as "Not Tracked". The deduction is settled at checkout.
- An admin's own correction of an approved month's shift (PATCH) is not blocked by this rule. That's unchanged and
  deliberate: it's an explicit admin action.

## Tests (2026-12-03)

| Suite | Result |
|---|---|
| Backend (Vitest + in-memory Mongo) | **1277 / 1277** (12 gap-rule tests: 6 failed before the gap fix, 3 more before the approved-payroll cut-off) |
| Web (Vitest) | 1021 — the 3 known `UserManagementPage.test.jsx` timeouts under the full parallel run (passes alone 27/27); all else passes |
| App (Jest) | **213 / 213** run serially (`--runInBand`). In the parallel run 6 screen tests time out on this 7.7 GB laptop. |

Note for running the tests on this laptop: run them from `D:\…`, not `d:\…`. Vitest loads itself twice when the
drive letter's case differs, and every file then fails with "failed to find the runner".

## Tests (2026-10-26, emulator off)

| Suite | Result |
|---|---|
| Backend (Vitest + in-memory Mongo) | 1265 / 1265 |
| Web (Vitest) | 1016 tests — 4 fail in `UserManagementPage.test.jsx` only under the full parallel run (timeouts on this 7.7 GB laptop); the file passes alone 27/27. Known, pre-existing. |
| App (Jest) | 212 / 212 |
| Release APK on the emulator, Metro stopped | login, check-in/out, tracking, live status, notifications, calendar — see `log.md` item 9 |
| Web in Chrome 1280 / 390 | Live Map ("Map not configured"), dashboard "Live staff", attendance summary — no console errors, no overflow |

## Backend — Vercel environment

Nothing **new is required** to start. New OPTIONAL settings (defaults in brackets):

- Live status: `LIVE_MOVING_SPEED_KMH` [5], `LIVE_STATIONARY_RADIUS_METERS` [100], `LIVE_OFFLINE_AFTER_MINUTES` [6],
  `LIVE_DISCONNECTED_AFTER_MINUTES` [30], `LIVE_BATTERY_LOW_PERCENT` [15], `LIVE_ALERT_AFTER_MINUTES` [15],
  `LIVE_PLACE_RADIUS_METERS` [200]
- Mobile sessions: `MOBILE_ACCESS_TOKEN_TTL` [15m], `MOBILE_REFRESH_TOKEN_TTL_DAYS` [30]
- Shifts: `SHIFT_REMINDER_AFTER_HOURS` [10], `TRACKING_STOP_AFTER_HOURS` [12], `GEOFENCE_MAX_ACCURACY_METERS` [100],
  `ATTENDANCE_GAP_THRESHOLD_MINUTES` [10] (unchanged)
- Push: `FCM_ENABLED=true` **and then** `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`
  become required (the server refuses to start with FCM on and any of them missing — on purpose).
- `ALLOW_REMOTE_DB` is a LOCAL-only guard; production is never checked by it — do not set it on Vercel.

## Web — Vercel environment

- `VITE_GOOGLE_MAPS_API_KEY` — **REQUIRED before the web deploy (hard blocker, see top).** Browser key restricted
  to the CRM's domains, "Maps JavaScript API" only. Without it every map shows "Map not configured" and no Maps
  script loads. Today's live maps (Leaflet) would stop showing.

## Crons (`backend/vercel.json`) — 3 daily jobs

| Path | IST | Purpose |
|---|---|---|
| `/api/v1/attendance/cleanup` | 08:00 | existing |
| `/api/v1/attendance/open-shift-reminders` | 23:00 | NEW — "you forgot to check out" |
| `/api/v1/tickets/escalations/run` | 09:00 | NEW — complaint reminders + daily summary |

All use the existing `CRON_SECRET` / `ATTENDANCE_CLEANUP_TOKEN` (machineToken middleware). Each route accepts GET,
which is what Vercel Cron sends, and POST.

**Vercel limits (docs "Cron Jobs — usage and pricing", last updated 2026-07-15, checked 2026-12-03):**

| Plan | Cron jobs per project | Most often | Timing |
|---|---|---|---|
| Hobby | 100 | once per day | "per-hour (±59 min)" — `0 1 * * *` fires anywhere 1:00–1:59 |
| Pro / Enterprise | 100 | once per minute | per-minute |

Crons run as ordinary Vercel Functions, with the same usage and duration limits (Hobby: 300 s). **Our 3 jobs fit on
every plan:** 3 of 100, each once a day. **No merge needed.** On Hobby each can fire up to 59 min late. The worst
case is the "forgot to check out" reminder arriving by 23:59 instead of 23:00 IST, which is acceptable. The docs
also call Cron Jobs "a legacy feature [that] will be migrated to Schedules in the future". Nothing to do now. Live-status manager alerts don't use a cron. They run when there's activity
(pings, live-status reads), at most once every 3 minutes.

## Database (production MongoDB) — nothing destructive

- New collections, created on first write: services, complaint counters/digests, refresh tokens, device tokens,
  location consents, shift reminders, employee live status, location status events, site visits.
- New indexes are built by Mongoose on start. That includes a **45-day TTL** on location status events, which
  removes old events automatically.
- Existing collections: fields only ADDED (photos, reminders, status history on tickets; complaint link token on
  customers; speed/device on location pings; connectivity/geofence on attendance). Ticket statuses: the new list
  keeps every old value, so existing tickets stay valid.
- No migration script needs to run.

## Mobile

- Upload key created 2026-10-26: `D:\Tools\keys\smartrays-upload.jks` (password file to be moved by the owner).
  SHA-1 `6E:01:75:8E:04:92:A1:86:CF:DF:13:F5:C2:62:FA:73:3A:6D:45:4F`.
- `app/dist/smartrays-production-signed-1.0.apk` → the live backend, HTTPS only. It needs the backend deployed
  first. The live server doesn't have today's endpoints yet.
- Play Store: create the listing (Play Console account = owner), use Play App Signing, add its SHA-1 to the
  Maps Android key, store icon `app/store/play-icon-512.png`, the location-tracking declaration + prominent
  disclosure (already in the app), privacy policy URL.

## Risks / watch after deploy

1. **Working hours and connectivity gaps:** FIXED 2026-12-03 (see "Working hours"). After the deploy, check one
   real shift with an offline stretch on the phone. Its hours should not drop where the phone kept recording.
2. **The month summary now counts DAYS, not records** (owner's decision), on web and app. Numbers fall wherever
   someone had several shifts in a day.
3. **Maps:** the web key is a hard blocker before the web deploy (see top). In the app, maps say "Map not
   configured" until the Android key is in and the APK is rebuilt.
4. **Push:** none until Firebase is configured (allowed to follow the deploy). The in-app notification list covers
   the gap, including the new "Hours changed after payroll" notice to admins.

## Rollback

Vercel → Deployments → promote the previous production deployment (instant), for backend and web separately.
The database changes only add things, so the old code runs on the new data.
