# Deploy readiness — updated 2026-12-07 (DEPLOYED 2026-12-07)

> **Deployed 2026-12-07 at the owner's go: backend and web, both from commit `fe52e79`.** Rollback points,
> environment and cron checks, and the smoke results are in `_advisor/log.md`, section "DEPLOY 2026-12-07 — RESULTS".
> Still open: the travel-km check (step 1, needs a real check-in/out), Firebase, a real-phone full-day test.
> One live bug was found: the map in "Assign a site visit" draws grey. It is fixed on the backup branch and
> needs a new go to deploy. The rest of this report is the pre-deploy state, kept as written.


Branch: `backup/full-2026-12-03` (pushed; local = remote), well ahead of `main`. Nothing has been
deployed and no Vercel setting changed. The production database was **read once, read-only, on 2026-12-07**
for the travel-km check you asked for (counts only, no writes). Deploying is the owner's go.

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
   Built and tested; see "Working hours".
6. **Maps: free OpenStreetMap, no Google (owner's decision 2026-12-03, third message).** The Google Maps change
   (`a987813` app, `53a5a1c` web) was reverted. The web is back on Leaflet and the app on MapLibre, both with
   OpenStreetMap tiles from one constant per side (`frontend/src/constants/mapTiles.constants.js`,
   `app/src/constants/mapTiles.constants.js`) and the OpenStreetMap credit on every map. **No map keys, no billing,
   nothing to set before the deploy.** `dbb7c2f` was kept: it was a date/lint fix in the live-status panel, not a
   map change. Everything built after the switch was kept, including `cc1706b`.
7. **Overnight full test 2026-12-03 → 12-04 (web in real Chrome at 1280/390 for all three roles, app on the
   emulator from a signed release APK).** 7 bugs found and fixed, each with a test that failed first:
   - **W1** `/settings` typed → 404 (`c0d05d1`)
   - **W2** forgot-password revealed which emails have accounts when the email failed (`d0e3059`)
   - **W3** leave form re-opened with the previous request's dates (`bbd9a35`)
   - **W4** leave notices named the day *before* the one requested (UTC vs India) (`82d0f4f`)
   - **W5** 13 web forms threw an uncaught error when OK was pressed with a field missing (`977cbef`)
   - **A1** app "What the office sees" stuck on "Offline" after the locations had uploaded (`6000dc8`)
   - **A2** no OpenStreetMap credit visible on the phone map (`4472fd0`)

   Details, plus what was checked and found NOT to be a bug: `_advisor/log.md`.

8. **Owner's decisions 2026-12-07, built.** One commit per fix, each with a test that failed first:
   - **Attendance day = India day** (`2b26f44`). A check-in between 00:00 and 05:30 IST now counts on that India
     day on the UTC server. The stored date keeps its old form, so existing records still match. No other
     attendance or payroll rule changed.
   - **Overlapping leave refused** (`825cf7c`). A request covering a day already in the same person's pending or
     approved request gets a 409 that names the days. A declined request frees its days. A half day counts as
     covering its day. The web leave page had no catch on submit, so a refusal showed nothing; it now shows
     the message.
   - **Manager's Leave opens on Team** (`86eb50e`).
   - **The low items:**
     - Leave statuses read Pending / Approved / Declined, in the app and the web (`a26a054`).
     - `/leads` without access shows "Not authorized" (`6a28e81`).
     - The public form marks the missing field (`0f7cee0`).
     - Customer detail no longer prints the console warning (`70d00da`, `5536cb4`).
     - The Attendance tabs on a phone are visible buttons (`2b85af7`).
     - Date-and-time pickers fit a phone screen (`6fcae97`, `d3b4fd8`).
   - **Backend `GOOGLE_MAPS_API_KEY` kept as is.** Travel km has **never produced a record on the live server**.
     The database has 0 auto travel logs ever, no check-outs in the last 28 days, and the last check-out was
     19 Sep 2026. See risk 5.

## Verdict

**Ready to deploy once the owner says go.** The tests pass, the database changes only add things, and the cron
endpoints are already protected by the existing secrets. Order:

1. Deploy the backend, then smoke-test login and check-in/out against it. Check in and out at two different
   places, then look for a travel log with km (risk 5).
2. Deploy the web, then open the Live Map and an attendance location map. Tiles and the OpenStreetMap credit
   should show.
3. Hand out the production APK.
4. **Firebase can follow after the deploy.** Until then there's no push; the in-app notification list covers it.
5. **After the deploy is confirmed working:** open a pull request from `backup/full-2026-12-03` into `main`
   (owner's decision 2026-12-07; not before).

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

## Tests (final run, 2026-12-07 ~16:20, after every fix of the owner's 2026-12-07 list)

| Suite | Result |
|---|---|
| Backend (Vitest + in-memory Mongo) | **1291 / 1291** (+4 attendance-day tests run with the clock on UTC, +7 overlap tests) |
| Web (Vitest) | 1027 / 1034. The 7 failures are load timeouts under the full parallel run: 5 in `UserManagementPage` (known), 1 each in `PermissionManagementPage` and `CustomersListPage`. All three files pass alone, **63 / 63**. |
| App (Jest, `--runInBand`) | **219 / 219** |
| Real Chrome, 1280 / 390 (`D:\Tools\verify\round-2026-12-07.mjs`) | **8 / 8**: phone Attendance sections (admin + manager), manager Leave opens on Team, payment picker on screen at 390 and side by side at 1280, customer detail with no warning at either width, employee `/leads` "Not authorized" with no API call, public form marks the missing field |

## Tests (2026-12-03 ~20:30, after every overnight fix)

| Suite | Result |
|---|---|
| Backend (Vitest + in-memory Mongo) | **1280 / 1280** |
| Web (Vitest) | 1019 / 1024: the 5 failures are the known `UserManagementPage.test.jsx` timeouts under the full parallel run; the file passes alone **27 / 27** (re-run tonight) |
| App (Jest, `--runInBand`) | **218 / 218** |
| Web in real Chrome, 3 roles × 1280/390 | every page + every action in the brief; see `log.md` item 2 |
| Rebuilt test APK on the emulator | sign-in, shift, tracking (screen off / swiped away / reboot / offline→upload), maps, leave, services, visits, complaints, payslips; see `log.md` item 3 |

## Tests (2026-12-03, before the overnight test)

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
| Web in Chrome 1280 / 390 | Live Map, dashboard "Live staff", attendance summary — no console errors, no overflow (maps were Google then; re-tested on OpenStreetMap 2026-12-03, see the log) |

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

- Nothing new. Maps need no key (Leaflet + OpenStreetMap).
- The backend's `GOOGLE_MAPS_API_KEY` is NOT a map: it's the Distance Matrix key that measures travel kilometres
  for travel logs (and payroll's travel total). It is already required on the live server and was left untouched.
  Whether to keep it is a separate decision on the WAITING FOR OWNER list.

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
- **Rebuilt 2026-12-07 16:36 / 16:39 after every fix of the owner's 2026-12-07 list.** Both are signed with the
  upload key above (checked with apksigner) and contain the new leave wording (checked in the JS bundle):
  - `app/dist/smartrays-production-signed-1.0.apk` (105 MB) → `smartrays-crm-backend.vercel.app`, HTTPS only.
    Host verified inside the APK. It needs the backend deployed first; the live server doesn't have these
    endpoints yet.
  - `app/dist/smartrays-localtest-signed-1.0.apk` (105 MB) → `http://192.168.1.15:5000`. The laptop's Wi-Fi
    address changed from `.22` to `.15`. Host verified inside the APK. If the address changes again, the test APK
    must be rebuilt (`app/.env.localtest`).
  - Both include all four CPU types (arm64, armv7, x86, x86_64), hence 105 MB. Play Store bundles are split per
    phone, so the download is much smaller.
- Play Store: create the listing (Play Console account = owner), use Play App Signing, store icon `app/store/play-icon-512.png`, the location-tracking declaration + prominent
  disclosure (already in the app), privacy policy URL.

## Risks / watch after deploy

1. **Working hours and connectivity gaps:** FIXED 2026-12-03 (see "Working hours"). After the deploy, check one
   real shift with an offline stretch on the phone. Its hours should not drop where the phone kept recording.
2. **The month summary now counts DAYS, not records** (owner's decision), on web and app. Numbers fall wherever
   someone had several shifts in a day.
3. **Maps:** OpenStreetMap's public tile server is free but run by volunteers. Its policy asks for visible
   attribution (done) and light use, which an internal CRM is. If usage grows, change the one tile constant per side
   to a tile provider. https://operations.osmfoundation.org/policies/tiles/
4. **Push:** none until Firebase is configured (allowed to follow the deploy). The in-app notification list covers
   the gap, including the new "Hours changed after payroll" notice to admins.
5. **Travel km is unproven on the live server.** The key was kept as you said. But the live database has never
   held an auto travel log, and nobody has checked out there since 19 Sep 2026, so no record shows whether
   Google's Distance Matrix answers with this key. If Google refuses, the log is silently skipped and the
   check-out still works. After the deploy, do one check-in and check-out at two different places and look for a
   travel log with km. If none appears, the key (billing or API not enabled) is the first suspect. Calling Google
   to test it now would use the paid key, so it was not done.
6. ~~Attendance day on a UTC server~~: FIXED 2026-12-07 (`2b26f44`, owner's yes).
7. ~~The same leave day requested several times while pending~~: FIXED 2026-12-07 (`825cf7c`, owner's yes).
   Records made before the deploy are not changed. Any existing duplicate pending requests stay until someone
   approves or declines them.

## Rollback

Vercel → Deployments → promote the previous production deployment (instant), for backend and web separately.
The database changes only add things, so the old code runs on the new data.
