# Log

One section per instruction number, append-only. Format and protocol: `_advisor/README.md`.

<!-- WHO-IS-OFF-21DEC-START -->
## 21 Dec 2026 — "Who's on leave" visible to all staff — LIVE (backend + web + app 2.9 on /app)

**Status: deployed 21 Dec ~17:25 IST with the new Vercel token.** Code: branch ui-redesign-2026-12, commits 4362c0a, 68d10f3 (+ ac0ee22 temporary 2.8 hold, then the 2.9 /app commit).
- Backend: dpl_GF6YPhBAf3EKdmJQafcvkzyVpRKU (smartrays-crm-backend-7ob2v153f). Rollback target: dpl_2y2opZwFKe9MD9A2bP6DwbVJbAVH (smartrays-crm-backend-563mh4ah0).
- Web (CRM card + /who-is-off, /app still 2.8): dpl_943WQ1K19njcZ8YMyg33DW3pQGuq (smartrays-mcra8k38z). Rollback target: dpl_6b2S5krvgkXKGasAbbLnj4fyiiF8 (smartrays-jrhku1m90).
- Web (app 2.9 on /app): dpl_FRLfpmCinFSFJ7EzQeG3PGFkh8sm (smartrays-88b6hm9kq) — CURRENT. Rollback target: smartrays-mcra8k38z (same web, /app on 2.8).
- App 2.9 (build 20), same signing key (SHA-256 59ce86e0…92152): Smartrays.apk (arm64) 49,057,193 bytes (46.8 MB), sha256 c9fe9197…; older phones Smartrays-armeabi-v7a.apk 38,144,597 bytes, sha256 ea66c25d…. Live downloads match these hashes.
- Live counts (read-only): before = after backend = after web = after 2.9: leads 7, customers 3, projects 17, payments 11, users 10, attendance 60, leave 14, complaints 0, AMC 5 — PASS every time (attendance 58→60 earlier today from normal use).
- Live view-only check (signed out, non-GET blocked: 0 blocked, 0 errors): /health OK; GET /leave/who-is-off → 401 signed out (route exists; unknown route → 404); /, /login, /who-is-off, /app, /app/version.json (2.9, build 20), manifest, sw.js all 200; service worker controls the page; /app shows "Version 2.9 (20) · 46.8 MB"; the live JS bundle contains the card and page (who-is-off-card, -see-all, -page). Screenshot: _advisor/screens/who-is-off/live/live-app-iphone-390.png.
- NOT yet done: signed-in live check of the endpoint/card — owner asked me not to sign in to live with saved details; needs the owner to sign the check window in.
- What it does: GET /api/v1/leave/who-is-off?from=&to= (any signed-in staff; customers 403; max 31 days). Approved paid/unpaid/comp-off/short leave only: name, photo, designation, department, from, to, kind (full/half/short). No reason, type, balance, pending or rejected. Admin-marked unapproved absence not shown. Internal (The Tous Support), inactive and deleted users excluded. Web: "On leave today" card on every role's dashboard + "This week", hidden when empty; "See all" → /who-is-off (30 days). Android 2.9: same card on Home and field Home. Attendance page: approved leave already shows "On leave" / "Half day" (unchanged). Permissions unchanged.
- Tests: backend 1886/1886; web 1720/1720 (one known flaky UserManagementPage test passes on rerun); app 652 + new WhoIsOffCard tests (4 suites failed only under heavy load, 22/22 alone).
- Screenshots (local): _advisor/screens/who-is-off/who-desktop-employee.png, who-desktop-admin.png, who-desktop-see-all.png, who-phone-home.png, who-phone-see-all.png, who-attendance-admin.png. Android emulator screenshot NOT taken: the laptop had <0.5 GB free RAM (other projects' servers running) and the emulator shut itself down; the Android card is covered by its jest tests.
<!-- WHO-IS-OFF-21DEC-END -->

<!-- IPHONE-PWA-18DEC-START -->
## 18 Dec 2026 — iPhone app (PWA): what the iPhone gets compared with Android 2.8

**Status: Step 4 (/app page) LIVE since 18 Dec 11:59 IST, web only, code 61aa60a.** Deploy: web dpl_AS3yT2JCf2Ek8tB4SqgEBhDG9dbu (smartrays-kc7rba3p1). Rollback: dpl_6UTU8e3DqYzFKVapHGUuiXz3EeBE (smartrays-dg403eqpa). Live counts before = after (baseline): leads 2, customers 3, projects 17, payments 11, users 10, attendance 44, leave 14, complaints 0, AMC 5. Live view-only check: the link under the QR on /app reads https://crm.smartrayssolutions.com/app (the QR is drawn from the same value); Download for Android → /app/Smartrays.apk (200, 49,049,857 bytes), Older phone → /app/Smartrays-armeabi-v7a.apk (200, 38,137,261 bytes); no errors, no write requests.

**/app button fix (web only, ce8727b) — LIVE.** "Download for Android" and "Install on iPhone": 40px tall, 15px text, 10px 20px padding, auto width and left-aligned from 640px up, full width on phones. Button sits 20px under the title block; 12px to the version line, 12px to "Older phone?". Card content aligned to the top, both cards the same height (live desktop: 291/291). Screens: _advisor/screens/pwa/app-buttons-{desktop-1440,android-390,iphone-safari-390}.png.
- Deploy dpl_GXw9jwpapcu7pNnXHVqcrLbR9Syj (smartrays-c8skcxyge). Rollback target: smartrays-kc7rba3p1 (dpl_AS3yT2JCf2Ek8tB4SqgEBhDG9dbu).
- Live counts before/after: leads 2, customers 3, projects 17, payments 11, users 10, attendance 44, leave 14, complaints 0, AMC 5 — PASS both.
- View-only check: /app 200, QR → https://crm.smartrayssolutions.com/app, APK 200 (49,049,857), older-phone link present, no errors, no blocked writes.

**21 Dec 2026 — iPhone PWA LIVE (web only, owner approved).** Commits 85ec3a5 → 284551f.
- Deploy: dpl_6b2S5krvgkXKGasAbbLnj4fyiiF8 (smartrays-jrhku1m90), 21 Dec 04:56 UTC. Rollback target: smartrays-c8skcxyge (dpl_GXw9jwpapcu7pNnXHVqcrLbR9Syj). Backend not deployed (not needed); live backend stays smartrays-crm-backend-563mh4ah0.
- Live counts before → after: leads 7 → 7, customers 3 → 3, projects 17 → 17, payments 11 → 11, users 10 → 10, attendance 58 → 58, leave 14 → 14, complaints 0 → 0, AMC 5 → 5. PASS. (Since the 18 Dec baseline, leads rose 2 → 7 and attendance 44 → 58 from normal use; nothing dropped.)
- VAPID check: VAPID_SUBJECT on the live backend starts with "mailto:" or "https://" = **true** (only true/false printed; the temporary env file was deleted at once). No change, no backend redeploy.
- Fixes before deploy (284551f): (1) My day on a phone has a full-width "Check in" button, and "Check out · in since 7:57 AM" once checked in, opening the same selfie + GPS flow; the header ▶ stays. (2) Admin on a phone: Work lists Leads, Customers, Services, Visits, AMC, Complaints, Projects, Payments, Claims, Payroll, Attendance, Reports, Audit log, Deleted items; Me lists Users, Teams, Permissions (same checks as the Settings page) and Password and security.
- Tests: web 1713/1713 (full run).
- View-only live check (iPhone profile, signed out, every non-GET blocked — none attempted): /site.webmanifest 200 (name "Smartrays Solutions CRM", short name "Smartrays CRM", standalone, 2 icons); service worker registered and controlling the page (scope /, build mxwsy06i); caches hold only offline.html, the icon and /assets files — no API responses; /app 200 with the iPhone card first and "Install on iPhone", Android download /app/Smartrays.apk 200 (49,049,857 bytes), older phone 200 (38,137,261), Version 2.8 (19). No page errors. Screenshot (local only): scratchpad live-21dec/live-app-iphone-390.png.
- Screens: _advisor/screens/pwa/pwa-myday-check-in-390.png, pwa-myday-check-out-390.png, pwa-admin-work-390.png, pwa-admin-work-bottom-390.png, pwa-admin-me-390.png, plus the 18 Dec set below.

**Owner's real-iPhone checklist (iOS 16.4 or newer):**
1. In Safari open crm.smartrayssolutions.com/app → "Install on iPhone" → Share → Add to Home Screen → Add; open Smartrays CRM from the Home Screen and sign in.
2. Bottom tabs Home · Work · Leave · Messages · Me show; Work and Me open your pages (admin: Reports, Audit log, Users, Teams…).
3. Home → My day → Check in: allow camera and location, take the selfie, Confirm; the button turns into "Check out · in since …".
4. Home → "Turn on notifications" → Turn on → Allow; then Settings → Users shows no "App notifications off" for you; a new assignment arrives as a phone notification with the app closed.
5. Turn on Airplane mode and open the app → "You are offline"; turn it off → the page comes back by itself.
6. After the next web deploy, open the app → "Update available — Reload" appears; tap Reload → the new version loads.

**Steps 1, 2, 3, 5 (18 Dec): built on branch ui-redesign-2026-12; deployed 21 Dec (above).** Commits 85ec3a5 (Step 1), 2342c32 (Step 2), 9506b1b (Step 3). Web only; no backend code change (one backend test added).

Step 1 — service worker (public/sw.js), app shell only:
- Pages always from the network; with no network the cached "You are offline" screen (public/offline.html, Try again, comes back by itself when online). HTML is never cached.
- Hashed /assets/ files cache-first, one cache per build; old builds' caches deleted when the new one takes over.
- NEVER cached or touched: /api/, any other origin (the backend domain), the APKs, /app/version.json, sw.js, anything not a GET. 17 behaviour tests run the real sw.js in a fake worker (src/modules/pwa/sw.test.js).
- New build = "Update available — Reload" bar (bottom, above the tabs). Nothing reloads by itself. sw.js is stamped with a build id at build time (swBuildId.js), so every deploy is seen as an update. Checked in headless Chrome: rebuild → bar → Reload → new build in control, old caches gone.
- The worker now registers in every browser with service workers (iPhone Safari too), not only where push exists.
- First visit after the deploy: phones running the old push-only worker get the bar once.

Step 2 — phone layout:
- Phone size (≤767px), or the installed app up to 1023px: the Android 2.8 bottom tabs Home · Work · Leave · Messages · Me instead of the sidebar. Computers unchanged (sidebar).
- New pages: /work (assigned to me with counts, then every screen I may open — same permission checks as the sidebar), /messages (notifications; tap opens the same page as the bell/push), /me (profile, attendance, leave, payslips, claims, edit profile, password, notifications setting, the app, Sign out). Leave tab: own /leave, or Attendance → Leave for admin/managers.
- Safe areas for the iPhone notch/home bar (viewport-fit=cover).
- Attendance: same selfie + GPS flow; camera now asks for the front camera. Checked locally (iPhone profile, LOCAL backend + LOCAL database): selfie + GPS + device id all sent with check-in. (The local server then refused the photo upload because the local Cloudinary key is fake; live is unaffected.)
- Device binding: iPhone/iPad keeps an id in IndexedDB (localStorage fallback) and sends it with check-in/out, so the existing rules apply (first check-in binds, another phone → "New device" flag, Reset phone on the user). Computers send nothing, so an office browser never binds. Caveat: deleting the Home Screen app or clearing Safari data makes a new id → one "New device" flag; Safari tab and Home Screen app have separate ids (staff should use the Home Screen app).

Step 3 — web push on iPhone (iOS 16.4+):
- Phone Home shows "Turn on notifications to get new tasks" when push is possible and not on; permission is asked ONLY from the Turn on tap; Not now hides it 3 days; blocked → not shown (Me explains).
- iPhone in a Safari tab: the notifications setting says to add the CRM to the Home Screen first (link to /app). Safari tabs on iPhone cannot get push.
- Same PushSubscription store and VAPID keys as before. New backend test: an active web push subscription clears "App notifications off"; unsubscribed → off again (assignedWork.test.js, 21/21).
- To confirm by the owner: VAPID_SUBJECT on the live backend must be a real mailto: or https: address (Apple's push service rejects others). Only the name was checked.

Step 5 — tests and screenshots:
- New tests: sw.test.js (17), serviceWorker.test.jsx (5), phoneShell.test.jsx (8), webDeviceId.test.js (3), PushPromptBanner.test.jsx (7), push toggle iPhone case; updated notificationRoutes.test.js ("caches nothing" → "app shell only"), pushSubscription.test.js.
- Screens (iPhone profile 390px, installed app): _advisor/screens/pwa/pwa-iphone-{home,work,leave,messages,me,check-in}-390.png, pwa-iphone-safari-me-390.png (Safari tab: Home Screen note), pwa-offline-iphone-390.png, pwa-update-bar-iphone-390.png, pwa-desktop-dashboard-1440.png (computer: unchanged).
- Local run note: backend/.env.local overrides shell settings, so a plain local start used .env.local's local database (smartrays_dev) and real SMTP for ~1 minute (12:41–12:42 IST, no job ran, nothing sent); restarted with VITEST=1 so only local-only settings apply (local database smartrays_night15, email to a dead local port). Its 5-minute follow-up reminder job ran once there, on demo data only (@demo.smartrays.test). No live data touched.

**Step 0 — feature table.** The iPhone "app" is the web CRM added to the Home Screen from Safari. Apple lets a Home Screen web app do less than an Android app; the right-hand column says how each feature works there.

| Feature (Android 2.8) | iPhone (Home Screen web app) |
|---|---|
| Install | Safari → Share → Add to Home Screen (the /app page shows the 3 steps). No App Store. |
| Sign in, stays signed in | Yes. The Home Screen app keeps its own sign-in, separate from Safari's (sign in once inside it). |
| Bottom tabs: Home, Work, Leave, Messages, Me | Yes, on a phone-size screen and when opened from the Home Screen. |
| Check in / out with selfie photo and GPS | Yes (camera and location asked for on first use). |
| One phone per person (device binding) | Yes: an id kept in the iPhone's app storage (IndexedDB) is sent with check-in. Deleting the Home Screen app clears it, and the next check-in is flagged "different phone", same as reinstalling on Android (admin: Reset phone). |
| Breaks | Yes. |
| Location tracking all day, screen off or app closed | **Not possible on iPhone.** Apple stops a web app as soon as it is closed or the screen locks. Location is sent only while the app is open on screen. Check-in/out location and site-visit arrival work. |
| My Work: complaints, services, site visits (photos, arrive/complete with GPS) | Yes (Work tab), while the app is open. |
| Leave: apply, balance, history | Yes. |
| Messages (notification list) | Yes. |
| Push notifications | Yes on iOS 16.4 or newer, only when opened from the Home Screen, after the person taps "Turn on notifications". Not in Safari tabs. Counts as "on" for the admin's "App notifications off" tag. |
| Notifications while the app is closed | Yes (iOS 16.4+, Home Screen app, notifications on). |
| Claims with receipt photo, payslips, leads, customers, money screens | Yes (same web pages). |
| Works with no network | No. A "You are offline" screen; nothing is saved offline and no data is cached on the phone. |
| "New version available" | Yes: "Update available — Reload" bar; no reinstall ever needed. |
| Battery / autostart settings | Not needed (nothing runs in the background). |
| Voice confirmation after actions | Not in this version. |
| Face count / fake-GPS check on the photo | Not available in a web app (Android only). |
<!-- IPHONE-PWA-18DEC-END -->

<!-- ASSIGNED-WORK-18DEC-START -->
## 18 Dec 2026 — work assigned to the accountant: not visible, no notification

**Status: LIVE since 18 Dec 11:39 IST (backend + web), app 2.8 (build 19) on /app. Code 9113d14 + 71a85ed (deleted customers), version.json 6be6437.**
**Deploy:** backend dpl_2y2opZwFKe9MD9A2bP6DwbVJbAVH (smartrays-crm-backend-563mh4ah0), web dpl_6UTU8e3DqYzFKVapHGUuiXz3EeBE (smartrays-dg403eqpa). **Rollback:** backend dpl_FetizGkmzHycLnkLu8QFBHo6PBt3 (smartrays-crm-backend-graifkdto), web dpl_94J1irN9rkzV6WYBsKd7r5bN3r9A (smartrays-hsbqogls4).
**Live counts before = after backend = after web (new baseline, customers 3):** leads 2, customers 3, projects 17, payments 11, users 10, attendance 44, leave 14, complaints 0, AMC 5. No drop.
**App 2.8 (build 19) on /app:** Smartrays.apk (arm64-v8a) 49,049,857 bytes; older phones Smartrays-armeabi-v7a.apk 38,137,261 bytes. Same signing certificate as 2.7 (SHA-256 59ce86e0…92152), so it installs over 2.7. /app/version.json says 2.8 / 19 / 2026-12-18; both files serve 200 with those sizes.
**Live check:** GETs only, signed out: health 200, /users/me/assigned exists (401 signed out), /login 200. Signed-in checks wait for the owner to sign the live check window in.

**Root cause (Task 1), per place an admin picks a person:**
- Services and site visits: the accountant can be picked and the bell notification was created and push attempted, but every read route needed services.view, so he got 403. The app's My Work did not even ask for services or visits without services.view. The web menu hid both.
- AMC (cleaning or service staff): he can be picked; no notification was created; the list needed amc.view.
- Projects (manager, sales person, team member): no notification for anyone. The accountant sees all projects (payments.view); other roles without projects.view got 403.
- Leads (owner): notified, but list and detail needed leads.view.
- Complaints: already worked (assignee can list and open, notified).
- Push: the phone app registers through DeviceToken (FCM), not pushSubscriptions (browser only), so "pushSubscriptions 0" does not show whether his phone can get a push. The app sent its token only at sign-in and on launch restore.

**What changed (Task 2).** Backend: services, visits, projects, AMC and leads give a person the records assigned to them even without the module's permission (their own only; no permission widened; export and edits keep their gates; AMC staff without money rights do not see the AMC price; project money stays hidden). New notifications project_assigned (on create, PM/sales change, team add) and amc_assigned (newly added staff only); never to the person making the change. GET /users/me/assigned counts the work per kind. Admin-only appNotificationsOff on GET /users and /users/:id (no phone that allows notifications and no browser subscription). Web: menu and page guards also open Services, Site visits, AMC, Projects and Leads when something there is assigned to the person; "App notifications off" tag on Users list and user page. App 2.8 (build 19): My Work always asks for services and visits; the token and notification state are sent again whenever the app comes back to the front; Home shows "Turn on notifications to get new tasks" with a Turn on button (asks, else opens the app's settings); project/AMC notifications open the project/AMC; Hindi texts.

**Tests.** New backend assignedWork.test.js 20/20 (each kind assigned to an accountant: he opens it, it is in his list, notification created, push attempted; someone else's is 404 and not listed; reassignment; counts; the flag). Backend full run 1856/1864; the 8 failures were old tests expecting the removed 403s (updated) and one file edited mid-run; those files re-run 108/108 plus the touched modules 590+ passing. Web full run 1653/1655; the 2 failures read the page before the count arrived (updated); re-run 165/165. App 648/648.

**Customers 19 → 3 (17 Dec):** Vinay Kumra soft-deleted 16 test customers on 17 Dec 13:19 IST (owner checked); all in Deleted items, not restored. New baseline customers = 3.

**Deleted-customer references (owner's check).** A backend test deletes a customer that has a project, a receipt, an AMC, a site visit (and its service), then opens projects (list, detail), payments customer-wise and list, AMC, site visits (list, detail), services and complaints: all 200, none broke. Every web and app screen reads the customer optionally, so nothing crashed, but the name came back empty. Fixed in the same deploy: the server now names it "<name> (Customer deleted)" on projects (list, detail), site visits and the payments list (new customerName, used by the web table), so the web and every installed app version show it without a change. Two things that hide, not break: an AMC of a deleted customer is not listed (by the 14 Dec rule), and the Payments customer-wise view leaves out a deleted customer's money. The app's Payments screen still shows "Customer" for such a payment (2.8 was already built). Tests: deletedCustomerRefs.test.js 13/13; backend full run 1877/1877; web payments/projects/visits 70/70.
<!-- ASSIGNED-WORK-18DEC-END -->

<!-- TEAM-PICK-17DEC-START -->
## 17 Dec 2026 — picking a team no longer changes the Reporting Manager

**Task 1: LIVE since 12:42 IST, web only, code bcfb242.** In New User and Edit User a manager already set is kept, with a "Team head: X" hint under Team; an empty manager is filled with the team's head (never with the person themselves). Clearing the team keeps the manager too.
**Deploy:** web dpl_94J1irN9rkzV6WYBsKd7r5bN3r9A (smartrays-hsbqogls4). **Rollback:** dpl_AjmgEAgCkDhqzFA7aXfM5WikjjeY (smartrays-r798eaw9y). Backend unchanged.
**Live counts before = after:** leads 2, customers 19, projects 17, payments 11, users 10, attendance 39, leave 14, complaints 0, AMC 5.
**Tests:** both cases on both forms; user, team and create-form tests pass (full web suite not repeated). Live, picking only, nothing saved: New User filled Vinay Kumra for Testing Team; Edit Vishal kept Monu and showed the hint.
**Not changed:** Add/Remove member on the Teams page still moves the manager when it is empty or the old team's head.

**Task 2: prepared, nothing created. WAITING FOR OWNER: heads.** `backend/src/scripts/createTeams.mjs` creates Project Team, Finance Team and Service Team; dry run unless --write; tested on the local database. It refuses a head who is not an active Manager/Admin, a name that exists, or a team that would not start empty. If Monu heads one, Vishal Kumar (reports to Monu, no team saved) would join it, so save Vishal's team first. Vinay or Abhinandan: no such case.

**Customer deleted 16 Dec 17:35 by the support account:** done by Sunny on purpose. Not to be restored.
<!-- TEAM-PICK-17DEC-END -->

<!-- USER-FIELDS-17DEC-START -->
## 17 Dec 2026 — user personal/salary fields and team not saved

**Status: LIVE (web + backend) since 17 Dec 12:08 IST, code d9a6bd0.**

**Root cause.** `POST /auth/register` (auth.controller.js) and `createUser` (user.service.js) name their fields by hand, and dateOfBirth, joiningDate, address, emergencyContactName, emergencyContactPhone and baseSalary were never on the list, so they were dropped with no error. The gap dates from 6dde4c2 (11 Aug), which added the fields to the form and the model but not to create; 763564a (14 Dec) extended the list for designation and missed them again. It is not a regression of the 15 Dec work.
**Edit was not dropping them.** The audit log has only "created" for Monu and no "updated"; the 10:43 UTC change was most likely the first sign-in setting a password (inferred). Himanshu's salary was saved by an edit on 15 Dec. Two smaller edit faults were found and fixed: a cleared dropdown was not sent, and a date typed before the full record arrived was overwritten.
**Team** was never stored; it was worked out from the reporting manager, so choosing a manager who does not head that team removed the person from it (Vishal).
**Role:** "Executive" is only the label of role `employee`; it now reads "Executive" everywhere.

**What changed.** One shared field list for create and edit; `User.teamId` stored, with one rule (backend `team/membership.js`) for user list, user page, Edit, Teams page, My Team, Attendance and Leave filters. Users with no stored team stay in their manager's team; nothing is written to them. Adding to / removing from a team changes the reporting manager only when it was empty or was that team's head. User page shows DOB, address, emergency contact, and basic salary (admin/accountant only; accountants have no access to other people's user pages by default). User list has a Team column.
**Main files.** backend: auth.controller/validation, user.model/service/controller/validation, team.service/controller/model, team/membership.js (new), email.service. frontend: UserFormModal, UserBasicInfoCard, UserTeamCard, UserManagementPage, UserDetailPage, TeamMembersModal, AdminAttendanceView, LeaveSection, team/utils/teamOf.js (new). app: role label only, ships with the next app build.

**Tests.** Backend full run 1843/1844; the one failure was a test fixture, corrected, that file then 30/30. Web full run 1644/1645; the one failure expected the old role text, corrected, that file re-run and passing (full runs not repeated). App 641/641. Local browser: user created with every field, shown on the user page and in Edit, edited, team moved; 1440 and 390.

**Deploy ids:** backend dpl_FetizGkmzHycLnkLu8QFBHo6PBt3 (smartrays-crm-backend-graifkdto), web dpl_AjmgEAgCkDhqzFA7aXfM5WikjjeY (smartrays-r798eaw9y). **Rollback targets:** web dpl_F7kxYDaSjVUkJJot7CeGNvPNDJAo (smartrays-h1oc4mg8d), backend dpl_CPezme9WoHrDyX23g5uJVku1twou (smartrays-crm-backend-5wwlcs3p7).
**Live counts before (17 Dec):** leads 2, customers 19, projects 17, payments 11, users 9, attendance 38, leave 14, complaints 0, AMC 5.
**After both deploys:** the same, except users 10 (Sagar Saini, added by Vinay at 11:26 IST, before the deploy) and attendance 39. No drop.
**Live check (GETs only): PASS.** Abhinandan Jain's fields still come back, on the user page and in Edit; team agrees on list, page, Edit and Teams page; dashboard, leads, payments, attendance, leave and teams open with no errors; APK 2.7 still served. Saving a new user was tested locally only, not on live.
**Customers 20 → 19 since 16 Dec, before any deploy:** customer 6b20d39aeeec0fd22cdcf078 was deleted in the app on 16 Dec 17:35 IST by the support account, from a Chrome 159 browser (the view-only window here is Chrome 158). It is a soft delete and can be restored from Deleted items. Not touched.

**Task 3 — team dry run (GETs only, nothing written).** No user has a stored team, so there is no stored value to disagree. Where the screens disagreed or showed none:
- Abhinandan Jain: listed in Testing Team (reports to Vinay) but the user page showed only Sale Team, which they head. The new page shows both.
- Vishal Kumar: no team; reports to Monu, who heads none. The manager was changed on 16 Dec 12:18 UTC. Needs a team picked by an admin.
- Prashant Kumar: no team and no manager. Needs a team picked by an admin.
- Jyoti (Sale Team), Himanshu, Monu, Sumit, Sagar (Testing Team): agree.

**Lost fields, to be typed again by the client:** Jyoti Gautam, Prashant Kumar, Monu Upadhyay, Sumit Singh, Vishal Kumar, Sagar Saini (all six fields).

**Task 4 — Project, Finance and Service Team: NOT created.** A head is required (model, server check and form). WAITING FOR OWNER: who heads each one (a Manager or Admin).
<!-- USER-FIELDS-17DEC-END -->

<!-- FORMS-OPEN-EMPTY-16DEC-START -->
## NEW LEAD SHOWED THE LAST LEAD (client bug), fixed and LIVE on the web 16 Dec 11:22 IST
**Steps (local, 1440 and 390, real saves):** Leads > New Lead > fill > Next > Add Lead > New Lead again. It opened on step 2 (Site Details) with
18 old values: name, phone, email, company, source, owner, budget, follow-up, notes and every site detail. Cancel then reopen was empty. Editing a
lead on its own page, then New Lead, was empty. The "New lead" option in Assign a site visit was empty.

**Cause:** the page keeps the form's component alive while it is closed, and the typed values live in that component (AntD `Form.useForm()`), not
in the modal's body, so `destroyOnHidden` does not clear them. Only Cancel called `resetFields()`; after a save the page closes the modal
itself, so nothing was cleared. No cached draft, store or server data was involved.

**Fix:** every one of these forms now starts clean each time it opens, however it was closed. Edit forms still load their record.

| Form | Had the bug? |
|---|---|
| New lead | Yes, after a save (also opened on step 2) |
| Customer | Yes, after a save (also opened on its last step) |
| User | Yes, after a save, and after editing someone: New User opened with that person's details |
| Team | Yes, after a save and after editing a team |
| Site survey | Yes, after a save, after Cancel and after editing a survey |
| Payment | Partly: the fields were empty, but the date and time were those of the last opening, not now |
| Service | Partly: the last service could show until the people list loaded, and typing before that was wiped |
| Contact | Same fault in the form; hidden only because the customer page reloads after a save. Fixed |
| Convert to customer | The last lead's contract amount could show for the next lead. Fixed |
| Complaint "Send back" | Kept the reason after Cancel. Fixed |
| Contract, project, claim, AMC, complaint, site visit (customer and new lead), leave, log call | No |

**App:** Add lead and the other add screens are separate screens, closed after saving, so they start empty. Three carry-overs found and fixed
for 2.7: the reason typed when declining one person's leave showed under the next person; the same when rejecting a claim; the Leave tab kept
the last leave type after sending.

**Tests:** new `frontend/src/modules/createForms.openEmpty.test.jsx` (31 tests, 15 forms). Web 1636/1636, app 641/641.

**Web deploy:** `dpl_5MAfrWzozjnBvkTEyH625SoGzc86` (`smartrays-et11vd1jh-smartrays.vercel.app`), code b86c950. Backend unchanged, not deployed.
**Rollback:** `npx vercel rollback smartrays-3kuyveb1p-smartrays.vercel.app --scope smartrays`
**Live check, view only (11:30 IST): PASS.** New Lead opened twice without saving: empty at 1440 and 390. Also the save itself: the browser
answered "saved" to the form without sending anything, and the next New Lead was empty. Customer, service, user, team, payment, project, AMC,
complaint and claim opened twice: empty.
**Live counts** before, after, and after the check: leads 2, customers 20, projects 17, payments 11, users 6, attendance 27, leave 13,
complaints 0, AMC 5 (attendance was 25 last night; 2 more came in before the deploy).
### SECOND DEPLOY: app 2.7 (build 18) on /app, LIVE 16 Dec 12:39 IST
- **In it:** the three carry-over fixes above, and one crash. After Android closed the app in the background, the next open crashed once. Cause:
  the release build renamed the screen classes that the app's restore code recognises by name; 2.6 is built the same way. One line in
  `app/android/app/proguard-rules.pro` keeps the names.
- **Emulator (x86 test build, local server):** Add lead is empty after a save, after Back without saving, and after editing a lead. The crash
  happened when the app was killed in the background and reopened; with the fix, 2 of 2 reopens were clean. The carry-over fixes are covered by
  automated tests only. 2.7 has not been on a real phone.
- **APK:** 49,044,605 bytes (46.8 MB); older phones 38,132,009 bytes (36.4 MB). Same signing key as 2.6. Live downloads match the build.
- **Web now live:** `dpl_F7kxYDaSjVUkJJot7CeGNvPNDJAo` (`smartrays-h1oc4mg8d-smartrays.vercel.app`), code f33973d. Backend unchanged.
- **Rollback:** 2.6 back on /app, form fixes kept: `npx vercel rollback smartrays-et11vd1jh-smartrays.vercel.app --scope smartrays`. Undo both
  of today's deploys: `npx vercel rollback smartrays-3kuyveb1p-smartrays.vercel.app --scope smartrays`.
- **Live counts** before and after: unchanged (2 / 20 / 17 / 11 / 6 / 27 / 13 / 0 / 5). The view-only form check passed again.
<!-- FORMS-OPEN-EMPTY-16DEC-END -->

<!-- MORNING-SUMMARY-16DEC-START -->
## MORNING SUMMARY, overnight 15 to 16 Dec 2026 (READ THIS FIRST) — includes LIVE NOW — 15 DEC
All six tasks are done and live. Nothing was rolled back. Live data was only read; the support account (16:46) is the one write.

### What is live
| | Deployment | Code | If something breaks, go back to |
|---|---|---|---|
| Web | `dpl_7yvJr3ykr5RRA1SYa5pJ22W2RUxb` (20:18 IST) | 7668660 | `smartrays-4us8tvags-smartrays.vercel.app` |
| Backend | `dpl_CPezme9WoHrDyX23g5uJVku1twou` (18:42 IST) | 7dfc88b | `smartrays-crm-backend-5a8n5tt0l-smartrays.vercel.app` |
| App | 2.6 (build 17) on /app | c626520 | going back on the web also puts 2.5 back on /app |

Roll back both, web first:
```
npx vercel rollback smartrays-4us8tvags-smartrays.vercel.app --scope smartrays
npx vercel rollback smartrays-crm-backend-5a8n5tt0l-smartrays.vercel.app --scope smartrays
```
To undo only the last web change (2.6 and the small web fixes): `npx vercel rollback smartrays-2bgxoj0oa-smartrays.vercel.app --scope smartrays`.

**APK 2.6:** 49,044,577 bytes (46.8 MB); older phones 38,131,981 bytes (36.4 MB). Same signing key as 2.5. Both files were downloaded
from the live site and match the build exactly.

**Live counts**
| | Leads | Customers | Projects | Payments | Users | Attendance | Leave | Complaints | AMC |
|---|---|---|---|---|---|---|---|---|---|
| Before tonight's first deploy (18:42) | 2 | 20 | 17 | 11 | 6 | 25 | 13 | 0 | 5 |
| After the last deploy (20:18) | 2 | 20 | 17 | 11 | 6 | 25 | 13 | 0 | 5 |

Leads went from 0 to 2 between 17:40 and 18:42, before the deploy, through normal use of the CRM.

### Team dropdown
- **Cause:** not proven. Between 17:11 and 17:17 the server answered every team request correctly, to an admin, with no refusals or errors,
  and both live teams were in the database. The logs cannot show what the client's screen displayed.
- **The real fault we found:** the form looked the same whether the list was loading, had failed or was empty, and it loaded only once,
  so one bad moment left it blank until the page was refreshed.
- **Fix:** Team, Reporting Manager, Department and Designation reload each time the form opens. They now say "Couldn't load teams" with Retry,
  or "No teams yet" with Create team. Team is also on Edit User now.
- **Checked on live (opened, not saved), 1440 and 390:** Team 2 choices, Reporting Manager 2, Department 5, Designation 10.
- Only an admin can create users today, so only an admin gets this list.

### First sign-in password
- **Who:** anyone an admin creates with a typed password, and anyone whose password an admin resets.
- **What they see:** after signing in on web or app, only "Please set your own password to continue." It needs 8 or more characters and must
  differ from the one they were given. After that the CRM opens and the shared password stops working.
- The link in the welcome email also counts as setting their own password.
- **Existing users:** nothing changed. To make someone set their own, use Reset password on them.
- **Someone still on app 2.5** is told to update the app or sign in on the website.
- **Tested** in a real browser (1440 and 390) and on the Android emulator, on a local test database only.

### Support admin
Created 15 Dec 16:46: "The Tous Support". Password file: `D:\Tools\keys\test-admin.txt`. Checked on live: it is missing from the staff pickers,
the user list, attendance, and the service, complaint and AMC pickers. Settings > Users shows it to admins, tagged "Not staff".

### Tests and live check
- Backend 1814, web 1605, app 639: all pass.
- Live, view only, signed in as the support admin: every page at 1440 and 390 passed, and every new form opened. No writes were attempted.
- Not checked: a site visit's own page (there are no visits on live).

### Owner walk-through (local, five roles, every page, tab and form)
| Module | Result |
|---|---|
| Leads | Fixed: on a manager's phone the title was hidden behind the buttons |
| Customers | Fixed: the accountant's page asked for AMC data it may not see |
| Payroll | Fixed: said "coming soon" to a sales associate, now "Not authorized" |
| Reports | Fixed: trend charts looked empty when the range had one month |
| Users | Fixed: a person's own page wrongly said "Not assigned to a team" |
| Settings, Profile | Fixed: blank Notifications card; an admin was told to ask their manager |
| All page headers on phones | Fixed: the description was squeezed beside the button |
| Dashboard, Services, Visits, AMC, Complaints, Projects, Payments, Claims, Attendance, Leave, Teams, Permissions, Audit log, Deleted items | Opened without errors |

Forms were opened and saved empty to check their messages. Complete records were not saved in every module.

### Phone test (about 10 minutes, real phone)
1. Open crm.smartrayssolutions.com/app, install 2.6 over the old app. Me should show version 2.6.
2. **First sign-in:** create a user with a typed password and sign in as them on the phone. Expect the set-password screen. Try the same password
   (refused), then a new one (the app opens). Sign out and in with the new one.
3. **Push:** sign in, close the app fully and lock the phone. On the web: Settings > Users > the person's three dots > Send test notification.
   It should arrive with sound; tapping it opens the app.
4. **Check-in:** with location on, Check In and take the photo. On the web, Attendance > Today should show the time, photo and place. Then check out.
5. Put the phone away for 15 minutes during the shift. The live map should keep updating.

### WAITING FOR OWNER
1. **Leads:** 3 leads were deleted in the app on 15 Dec, 13:00 to 14:00. Was that on purpose? They can be restored from Deleted items.
2. **Extra users:** two were added around 17:10 to 17:15 on 15 Dec, and one more by 17:40. Please confirm you know them.
3. **Shared password:** people added before 18:42 on 15 Dec can still use it. Use Reset password on each if you want them to change it.
4. **Backups:** Atlas has none on the current plan. I recommend moving to Flex (paid, your decision).
5. **Test data clean-up** is on hold. Most of Money In on live is test payments.
6. **Orphan "Student" project** with an ₹8,500 payment; its customer was permanently deleted. Keep or remove?
7. **Leads lost on 10 Dec:** the recovery list is in `_advisor/leads-recovery-10dec.csv` (on this laptop only).
8. **Claims:** an admin can approve their own claim. Should a second person be required?
9. **Support account** gets all admin notifications. Keep that?
10. **AMC:** confirm how many visits a year each plan includes.
11. **Map:** "862 F-Block, Omaxe City, Sonipat" is placed at Sonipat centre; it needs a pin or exact coordinates.

### Not done, known limits
- 2.6 has not been on a real phone. The emulator ran the same code in its own build, against a local server.
- Claim receipts between about 4.5 and 8 MB are accepted by the form but refused by the host.
- If someone else is already signed in on the web with a shared password, setting a new one does not sign them out there.
- No email confirms that a password was changed.

### Next things for the business (S, M, L = size)
- S: rupee format (₹1.5 Cr) on report charts; smaller limit on claim receipts; Download button on AMC, Complaints and Visits.
- M: phone cards for Customers and Users instead of wide tables; app warns before leaving a half-filled form or signing out during a shift;
  open payment proofs inside the app.
- L: automatic nightly backup with a tested restore; WhatsApp reminders for follow-ups and AMC renewals.
<!-- MORNING-SUMMARY-16DEC-END -->

<!-- INTERNAL-ADMIN-15DEC-START -->
## INTERNAL SUPPORT ADMIN ON LIVE, 15 Dec 16:46 IST (the one live write the owner approved)
- **Created:** "The Tous Support", smartrays.crm@gmail.com, Admin, designation "Support (The Tous)", active, no department, no reporting
  manager, `isInternal: true`. User id `6b21218179bf345582d132e0`. No welcome email.
- **How:** the app's own `createUser` through the redacting runner (`D:/Tools/verify/create-internal-admin.mjs`), rehearsed first on a local
  throwaway database. The password is only in `D:\Tools\keys\test-admin.txt`; the database holds the normal bcrypt hash.
- **Counts before and after:** users 3 -> 4. Same before and after: leads 0, customers 20, projects 17, payments 11, attendance 24, leave 13,
  complaints 0, AMC 5.
- **Not in the app's audit log:** the script did not add an audit entry, because users +1 was the only change allowed.
- **Leads were already 0 before this write** (3 at 11:20). All 3 are still stored, soft-deleted through the app between 13:00 and 14:00 today;
  an admin can restore them from Deleted items. Not caused by a script or a deploy.
- **Left out of staff lists (goes out with tonight's deploy; until then the account can show up):** people pickers including reporting manager and
  "Who goes", users and team lists, attendance, payroll run, review and monthly sheet (with its leave balances), live map, location consent.
  It keeps full admin access and still receives admin notifications.
- **To deactivate:** Settings > Users > "The Tous Support" (tagged "Not staff" after the deploy) > Deactivate. It can no longer sign in; Reactivate undoes it.
  To remove it, deactivate first, then Delete (restorable). Then delete `test-admin.txt`.
<!-- INTERNAL-ADMIN-15DEC-END -->

<!-- PUSH-CHECK-15DEC-START -->
## PUSH NOTIFICATIONS 15 Dec: read-only live check (nothing sent, nothing written)
- **Registered phones:** Himanshu Rajput, 1 phone, active (registered 12:12, last opened 12:27). Vinay Kumra and Abhinandan Jain: none.
  Two more registrations (1 active, 1 inactive) belong to users who no longer exist.
- **App version:** every phone is stored as "0.0.1", a bug: the app sent a fixed number instead of its release. Fixed in 2.6.
- **Server logs** (Vercel Hobby keeps about 1 hour; read 11:50-12:37): no FCM error, including at Himanshu's check-ins/outs
  (12:13-12:24), and the token was not rejected. Successful sends were not logged, and FCM_ENABLED is a sensitive variable whose value
  cannot be read, so this is a good sign, not proof. From this deploy successes are logged too.
- **Also seen:** the accountant's app was refused /services and /visits 304 times in 17 minutes of use: Home loaded everything twice
  per opening and asked for lists the role may not read. Fixed.
- **Built (goes out tonight):** Send test notification (web: Settings > Users > the three dots; app: Me), all channels high importance in 2.6,
  taps on attendance and claim pushes open the right screen for field staff and the accountant.
- **Test-data cleanup: ON HOLD** (owner's final go, 15 Dec: no live data changes). Script and rehearsal are ready; not run.
<!-- PUSH-CHECK-15DEC-END -->

<!-- TEST-RECORDS-15DEC-START -->
## TEST RECORDS ON LIVE, 15 Dec (read-only list for your cleanup approval; nothing deleted)
- Read-only through the redacting runner (`D:/Tools/verify/live-test-records.mjs`).
- Full JSON (local, outside git): `D:/Tools/backups/test-records-2026-12-15/list.json`.
- **19 of the 20 live customers look like test data.** The only one that does not is **Hare Krishna Cold Store**
  (`6b1a8016402d573fdf4a2e9b`, 10 Dec, the real Won lead).
- All test customers were created by Vinay's account.
- When you approve, the cleanup will use the new **soft delete** (reversible from Admin → Deleted items). Their projects,
  contracts, payments and AMCs are listed so nothing is left pointing at a deleted customer.

| # | Customer id | Name | Created | Projects | Payments | AMCs | Contracts |
|---|---|---|---|---|---|---|---|
| 1 | 6a61f2e94f439ab14cac3b41 | ABC Pvt ltd | 23 Jul | 0 | 0 | 0 | 0 |
| 2 | 6a61f42e4f439ab14cac3bb7 | ABC Pvt ltd | 23 Jul | 0 | 0 | 0 | 0 |
| 3 | 6a61f44a4f439ab14cac3c2d | ABC Pvt ltd | 23 Jul | 0 | 0 | 0 | 0 |
| 4 | 6a61f47e4f439ab14cac3ca1 | ABC Pvt ltd | 23 Jul | 1 (6a61f47e…3caa) | 0 | 0 | 1 |
| 5 | 6a61f4954f439ab14cac3d1f | ABC Pvt ltd | 23 Jul | 1 (6a61f495…3d28) | 0 | 0 | 1 |
| 6 | 6a61f58d4f439ab14cac3e20 | Won Flow Test | 23 Jul | 1 (6a61f58d…3e29) | 0 | 0 | 1 |
| 7 | 6a61f661ff4628896efb8d5f | Prod Convert Test | 23 Jul | 1 (6a61f663…8d68) | 1: ₹5,00,000 (6a673bad…6057) | 0 | 1 |
| 8 | 6a61f6c05439f6733da000ec | Prod Convert Test | 23 Jul | 1 (6a61f6c2…00f5) | 2: ₹9,87,456 + ₹5,000 (6a69e203…9d5b, 6a6adcc3…dfa2) | 0 | 1 |
| 9 | 6a62040178dcbb38b43e243f | Carryover Test | 23 Jul | 1 (6a620401…2448) | 0 | 0 | 2 |
| 10 | 6a66ef4f54f9068b6cbdf52f | Testing Company | 27 Jul | 1 (6a66ef4f…f538) | 3: ₹10,000 + ₹1,000 + ₹1,000 | 0 | 3 |
| 11 | 6a66ef6a54f9068b6cbdf5a8 | Testing Comapany Two | 27 Jul | 1 (6a66ef6a…f5b1) | 1: ₹5,000 (6a6724db…5e6f) | 0 | 1 |
| 12 | 6a6701bd54f9068b6cbe0685 | CDP Submit Test 1785130664674 | 27 Jul | 1 (6a6701bd…068e) | 0 | 0 | 2 |
| 13 | 6a6749df114750abad20aa54 | Fresh CDP Co | 27 Jul | 1 (6a6749df…aa5d) | 2: ₹8,52,096 + ₹9,60,000 | 0 | 1 |
| 14 | 6a69de75187d0fb277b19517 | Repro Test Co | 29 Jul | 0 | 0 | 0 | 0 |
| 15 | 6a69dea7187d0fb277b195e3 | Repro Wizard Co | 29 Jul | 1 (6a69df83…988c) | 0 | 0 | 1 |
| 16 | 6a69e07d187d0fb277b19b3d | Repro Wizard Co 2 | 29 Jul | 1 | 0 | 0 | 1 |
| 17 | 6a69e0a9187d0fb277b19c56 | Repro Wizard Co 2 | 29 Jul | 1 | 0 | 0 | 1 |
| 18 | 6a69e6a86d22d83780448d56 | New Co | 29 Jul | 1 | 1: ₹6,770 | **5** (all 5 live AMCs) | 2 |
| 19 | 6b20d39aeeec0fd22cdcf078 | test | **15 Dec** (today) | 1 | 0 | 0 | 1 |

- **Test leads:** `6b1fba3de34e679d76e08c4d` "sakshi / test Company" (contacted, 14 Dec) and `6b20d37ceeec0fd22cdcf06b` "test"
  (won 15 Dec, which made customer #19).
- **Money:** 10 of the 11 live payments (₹33,28,322 in total) belong to these test customers, so Money In on the dashboard
  and in reports is mostly test money until they are cleaned up.
- **Exact duplicates:** ABC Pvt ltd ×5, Prod Convert Test ×2, Repro Wizard Co 2 ×2.
- **No complaints** are linked to any of them.
- **Proposed cleanup (on your go only):**
  1. Soft delete the 19 customers, their projects (projects have no delete yet: they would be hidden with their customer, or
     we add a project soft delete first), their 10 payments, the 5 AMCs and the 2 test leads.
  2. Record counts before and after.
  3. Everything stays restorable.
<!-- TEST-RECORDS-15DEC-END -->

<!-- DEPLOY-15DEC-START -->
## DEPLOY 15 Dec (backend + web) — LIVE, counts unchanged
**Code:** `ui-redesign-2026-12` at **c7e186c** (pushed; main untouched). This includes the protection fix (soft delete + admin restore for
leads/customers/payments/users, bulk delete admin-only max 20 with typed number), the admin **Audit log** and **Deleted items**
pages, the sales/money, service/settings and team/HR audit fixes, managers' own payslips, the late-scale note, and the pastel lead cards.

**Before deploying (all on the merged code):**
- Backend full suite 1689/1689.
- Web full suite 1349/1370 under load. The 21 failures were all in 4 files that were being edited during the run (pastel cards, dashboard
  widget, phone leads) or `UserManagementPage` timing. Rerun: the 3 lead/dashboard files pass, and `UserManagementPage` passes 32/32 alone.
- App full suite 558/559. The 1 failure was missing Hindi for 3 new server messages; added, now 559/559.
- `vite build` OK.

**Deploys (rollback targets noted first):**
| What | New production | Rollback target | Rollback command |
|---|---|---|---|
| Backend | `smartrays-crm-backend-ef7gx19ww` | `smartrays-crm-backend-59h0xl01t` (has the new DB password) | `npx vercel rollback smartrays-crm-backend-59h0xl01t-smartrays.vercel.app --scope smartrays` |
| Web | `smartrays-rcwo2vn1y` (APK 2.5 still on /app) | `smartrays-o6uj5bj2l` | `npx vercel rollback smartrays-o6uj5bj2l-smartrays.vercel.app --scope smartrays` |

**Live counts (read-only, `live-db-counts.mjs` through the redacting runner; fails on any drop):**
| | leads | customers | projects | payments | users | attendance | leave | complaints | AMC |
|---|---|---|---|---|---|---|---|---|---|
| overnight start (14 Dec 17:29 IST) | 1 | 19 | 16 | 11 | 3 | 17 | 12 | 0 | 5 |
| before backend deploy (15 Dec 11:17 IST) | 3 | 20 | 17 | 11 | 3 | 17 | 12 | 0 | 5 |
| after backend deploy | 3 | 20 | 17 | 11 | 3 | 17 | 12 | 0 | 5 |
| after web deploy | 3 | 20 | 17 | 11 | 3 | 17 | 12 | 0 | 5 |
The rise since last night (2 leads, 1 customer, 1 project) is real use of the live CRM. Nothing dropped.

**Checked on live (view-only; every non-GET request blocked):**
- `/health` returns 200.
- The public complaint status link answers correctly.
- `/api/v1/audit-log` exists: it answers 401 when signed out instead of 404.
- The live bundle contains the new pages and the pastel cards.
- `/login`, `/complaint` and `/app` at 1440 and 390: they load, with no sideways scroll and no script errors; /app shows 2.5 (16).
  Screenshots are local only.
- **Not checked:** signed-in pages (Leads with real counts, Audit log, Deleted items). The admin session in the `live-chrome`
  profile has expired, so this needs one admin sign-in (WAITING FOR OWNER).

**Startup on live:** no permission-default changes, so no template or user backfill writes. The only new indexes are on the new
`auditlogs` collection. No migrations; existing records are not touched (`isDeleted` missing = not deleted).
<!-- DEPLOY-15DEC-END -->

<!-- OWNER-DECISIONS-15DEC-START -->
## OWNER DECISIONS 15 Dec
**1. Old leave records stored on the wrong day: CLOSED. Skipped by owner (historic, no payroll impact). Nothing was written; the backup is kept.**
- Read-only, through the redacting runner (`D:/Tools/verify/leave-day-dryrun.mjs`). Live has 12 leave records; **11 would change**
  (each was stored as Indian midnight, i.e. 18:30 UTC the day before). Each moves forward by one day.
- **Backup (outside git):** `D:/Tools/backups/leave-day-fix-2026-12-15/backup-full.json` (full JSON of the 11 leaves and the 2
  linked attendance rows) and `dryrun-list.json` (the list below).
- **Payroll:** none of the 11 has a payroll record for its month, so **no payslip changes**. Only one moves month:
  the pending request 6a7aaf6b… (its end day moves 31 Aug → 1 Sep).
- Employees shown by id no longer exist as users on live (removed before soft delete existed); only Vinay's record has a name.

| Leave id | Employee | Type / status | Stored day → India day | Pay month from → to |
|---|---|---|---|---|
| 6a69e5e38a195cbd91bc8852 | Vinay Kumra | unpaid, half day / rejected | 29 Jul → 30 Jul | 2026-07 → 2026-07 |
| 6a70371b755cad1bb470d456 | 6a6c4c86…4201 | unpaid / approved | 3–4 Aug → 4–5 Aug | 2026-08 → 2026-08 |
| 6a71aca47ce48914129098be | 6a7195787…90d4 | paid / rejected | 6–7 Aug → 7–8 Aug | 2026-08 → 2026-08 |
| 6a746b6cd55dc38118130cd5 | 6a7195787…90d4 | unpaid / rejected | 6–7 Aug → 7–8 Aug | 2026-08 → 2026-08 |
| 6a746d04d55dc38118130e01 | 6a7195787…90d4 | unpaid / rejected | 7–8 Aug → 8–9 Aug | 2026-08 → 2026-08 |
| 6a7564fef643b2aaaa94ab53 | 6a7195787…90d4 | unpaid / approved | 7–8 Aug → 8–9 Aug | 2026-08 → 2026-08 |
| 6a799a7841efd0b40a171130 | 6a6c4c86…4201 | unpaid / approved | 14–15 Aug → 15–16 Aug | 2026-08 → 2026-08 |
| 6a799aaf41efd0b40a1711a5 | 6a6c4c86…4201 | unapproved absence, half / approved | 11 Aug → 12 Aug | 2026-08 → 2026-08 |
| 6a7aa811658e1482fa52c87c | 6a6c4c86…4201 | unpaid, half / pending | 27 Aug → 28 Aug | 2026-08 → 2026-08 |
| 6a7aaf6b658e1482fa52d292 | 6a6c4c86…4201 | unpaid / pending | 30–31 Aug → 31 Aug–1 Sep | 2026-08 → 2026-08..09 |
| 6a7ab6b5658e1482fa52d619 | 6a6c4c86…4201 | unpaid / pending | 4 Sep → 5 Sep | 2026-09 → 2026-09 |

- **Attendance:** the approval of 6a799a78… wrote 2 "on leave" days on the WRONG days (14 and 15 Aug instead of 15 and 16 Aug):
  attendance 6a79b121616c77f221d447a3 and 6a79b121616c77f221d447a7. The other approved leaves have no linked "on leave" rows
  (they were approved before approval wrote attendance).
- **Proposed write (on your go):** set startDate/endDate of the 11 leaves to the India day, and move the 2 attendance rows
  forward one day. Nothing else. Counts must be the same before and after.
- **Opinion:** all 11 are July–September records, mostly of users who no longer exist, and no payroll is affected. The fix only
  corrects history; it is safe to do and equally safe to skip.

**2. Late deductions 5+: confirmed by Vinay on 11 Dec** (3 = ½, 4 = 1, 5 = 1½, 6 = 2, then +½ per late). The code already did
exactly this and its tests cover 3–9 lates; the "WAITING FOR OWNER" note in `attendanceRules.js` is removed (a0c8fb5).

**3. Managers see their OWN payslips by default** (a0c8fb5). It is a rule in code (server list + payslip PDF, web Payroll page
and menu, app Me screens), so existing managers get it without any data write. Anyone else's payslip still needs
`payroll.run`. Tests written first: payroll backend 64/64, web 34/34, app 54/54.

**Step 0 (DB password rotation): DONE on 14 Dec** (section below).
<!-- OWNER-DECISIONS-15DEC-END -->

<!-- DB-ROTATION-DONE-14DEC-START -->
## DB PASSWORD ROTATION 14 Dec: DONE (after Atlas "Update User" finished)
- Checked first: the new password connects (db smartrays, 19 customers) and the old one is now refused.
- **Rollback target noted before the deploy:** `smartrays-crm-backend-368nslxph` (the live one before this; same code).
  Rolling back to it would bring back the OLD database URI, which no longer works. Don't, unless the env var is fixed too.
- **Vercel** `smartrays-crm-backend` Production `MONGODB_URI`: only the password part was replaced (URL-encoded); it is
  now type **sensitive**. No other variables changed.
- **Local:** `backend/.env` updated the same way (1 line) and tested: it connects. It was the only local env file
  with the Atlas address (`.env.local` points at the local database and was untouched).
- **Backend redeployed with the same code** (`vercel redeploy` of 368nslxph): `smartrays-crm-backend-59h0xl01t`,
  aliased to smartrays-crm-backend.vercel.app. `/health` 200.
- **Database reachable from live:** public complaint-status lookup with an invalid token → 404 "This status link is
  not valid" in 0.9 s (a database read).
- **Counts match the baseline** (read-only, through `runDbScriptSafely.js`, deleted payments excluded like the API):
  leads 1, customers 19, projects 16, payments 11.
  `live-counts.mjs` itself could not run: the automation Chrome profile's admin session has expired (it redirects to
  /login). It needs a fresh admin sign-in in that profile before the next live check.
- `D:\Tools\keys\db-password.txt` **deleted**; confirmed gone. No secret was printed or written to any file.
<!-- DB-ROTATION-DONE-14DEC-END -->

<!-- DB-ROTATION-14DEC-START -->
## DB PASSWORD ROTATION 14 Dec: NOT APPLIED (the new password is rejected by Atlas), nothing changed

- Checked first, without changing anything (script prints only yes/no answers and counts):
  - Vercel `smartrays-crm-backend` has one `MONGODB_URI` (Production, type encrypted). Its value was readable, and it
    points at the same user, hosts and database as `backend/.env`.
  - **Old password: still connects** (db smartrays, 19 customers), also again after waiting a minute.
  - **New password (`D:\Tools\keys\db-password.txt`): Atlas refuses it** (authentication failed). The file itself is
    fine: plain text, one line, no stray spaces or quotes.
- Live CRM is **working** on the old password: live record counts 1 / 19 / 16 / 11 (leads / customers / projects /
  payments), the same as the baseline.
- So I **stopped**: Vercel, `backend/.env` and the backend deployment are unchanged; no redeploy. The password file is
  **kept** (not deleted), because it's still needed once Atlas accepts it.
- **Likely cause:** the password was changed for a different Atlas database user, or the change was never saved. Atlas →
  Database Access → the user the CRM connects with (its name starts with `smartrayscrm`) → Edit Password.
- The update is ready to run as soon as Atlas accepts the new password: `scratchpad/rotate-db.mjs apply`. It sets Vercel
  Production `MONGODB_URI` with only the password swapped (URL-encoded, type sensitive), updates `backend/.env`, checks
  both connect, and then redeploys the backend (rollback target noted first). After that the file is deleted.

## LEADS RECOVERY LIST (10 Dec loss): `_advisor/leads-recovery-10dec.csv` (nothing re-created)
- **40 rows:**
  - 29 have a lead id, from notifications. 28 of them were seen in the 8 or 10 Dec screenshots; 1 ("Manual Verify Lead")
    was probably deleted before 8 Dec.
  - 11 come from the 8/10 Dec screenshots only, with no id (duplicates such as "Solar Field Test" ×3,
    "Carryover Test" ×3, "Prod Convert Test" ×2, "CDP Submit Test", "Testing Leads 1").
  - On 8 Dec the phone list said 36 leads in total.
- **Confidence:** high = id from the database plus details seen on screen; medium = screenshot only; low = notification only.
- **Real or not:**
  - Only **1 row looks like a real enquiry: "Sandeep" (Hare Krishna Cold Store, Won)**, and it was already converted.
    The customer `6b1a8016402d573fdf4a2e9b` still exists with its project and contract.
  - 6 website leads share one phone number (8054002077), and one is a freelance-writer sales pitch: likely spam or
    form tests.
  - Everything else is test data ("Test", "QueryParam Test 2", "Your Name", the developer's own name …).
- Some phone numbers and an e-mail are in the CSV, so it is **not committed**. It's in the working folder for the owner's review.
<!-- DB-ROTATION-14DEC-END -->

<!-- URGENT-LEADS-14DEC-START -->
## URGENT LEADS 14 DEC — the leads were deleted from the database on 10 Dec, 17:05–17:19 IST (read-only investigation; nothing restored, nothing deployed)

**Answer:** this is not a bug in the Leads page or the leads query. The production database (Atlas, db `smartrays`)
holds **1 lead**, created today at 15:13 IST by the admin. Every older lead is gone from the collection:
deleted outright, not hidden by a filter. The live API returns exactly that 1 lead (view-only check 14 Dec, after
15:13: `GET /leads` → 200, count 1, status "contacted"; 0 non-GET calls). Before 15:13 IST the database had 0 leads,
which is why you saw 0.

### 1. Production database: what's in it (read-only queries)
- leads: **1** (status contacted; created 14 Dec 09:43 UTC, last updated 09:56 UTC). `deletedAt` 0, `isDeleted` 0,
  `archived` 0. The schema has no soft-delete flag: a deleted lead is removed outright.
- Same database as the live API: customers 19, projects 16 (the same numbers you see); payments 13 records.
- Other collections still point at deleted leads: 2 lead calls (July) and lead notifications naming **29 leads** that
  no longer exist (created between 23 Jul and 10 Dec).
- The `"13"` next to Leads in the sidebar was never the number of leads. It counts **unread lead notifications**
  (`MainLayout.jsx` badge), which is why it still said 13 when the list was empty.

### 2. When: 10 Dec, between 17:05 and 17:19 IST (11:35–11:49 UTC)
Evidence: the live smoke screenshots taken during the 10 Dec deploys, all signed in as admin and with writes blocked:
| Time (IST, 10 Dec) | Live /leads showed | Screenshot |
|---|---|---|
| 16:37 | "Needs Attention (7)" + full table (Won, Proposal Sent, New …) | `_advisor/screenshots/deploy-2026-12-10/smoke/admin_leads-1440.png` |
| 17:05 | same 7 cards + full table | `…/smoke-logo/admin_leads-1440.png` |
| **17:19** | **"No leads found"**, "All caught up" | `…/smoke-badge/admin_leads-1440.png` |
| 17:52, 19:52; 11 Dec 12:51; 12 Dec 10:37 (board 0 in every column, lead report Total 0) | empty | `smoke-leave/`, `web-welcome-leads/`, scratchpad `smoke-p1/`, `smoke-1212/` |
- The Atlas oplog only reaches back to 13 Dec 02:40 UTC, so it holds no delete record (it shows no lead deletes since then).
- **My miss:** the live walks on 11, 12 and 14 Dec reported /leads as PASS even though the page said "No leads found". They
  checked that the page loaded, not that it had data. From now on a live check must compare record counts with the previous run.

### 3. How: deleted through the app's own delete, by a signed-in user (most likely the web bulk "Delete")
- Nothing in the code removes leads except `DELETE /api/v1/leads/:id` (`lead.service.js#deleteLead`: one lead, hard
  delete, **no audit record**). No user delete, customer delete, cron, import or script touches leads.
  `seedDemoData.js` can drop the whole database, but customers/payments/projects are intact, so that's ruled out.
- The web Leads table has **bulk delete**: tick "select all", then Delete, then confirm "Delete N lead(s)?" (a Popconfirm),
  and it sends one DELETE per lead. The pop-up has to be confirmed, so this cannot fire by itself on page load.
- Roles allowed to delete leads: admin, manager, sales associate. Live users: admin (Vinay), a manager created 10 Dec
  16:57 IST and an accountant created 17:01 IST (cannot delete leads). No sales associates.
- Sessions in the window: only phone-app sessions are recorded (admin on an OPPO phone, signed in 17:08 IST; accountant on a
  OnePlus, 17:02–17:06). The app has no lead delete. **Web sessions are not recorded**, so the database can't say which web
  user pressed Delete. Many of the 10 Dec leads were test entries ("Test", "Same Email Twice", "Testing Leads 1",
  "CDP Submit Test …"), so this looks like a test-data clean-up that also took the real leads.
  **Please ask Vinay (admin login) and whoever had the new manager login whether they bulk-deleted leads around
  5:05–5:20 PM on 10 Dec.**
- Ruled out (checked):
  - Automated tests always use an in-memory database (`tests/helpers/testDb.js`).
  - Every script that touched a database was local only (127.0.0.1).
  - Both live smoke scripts of 10 Dec (`D:/Tools/verify/deploy-smoke-2026-12-10.mjs`, `-raw-`) block every non-GET request.
  - The web deploy in that window (149ad88, sidebar logo) changed only the logo.
  - Vercel request logs from 10 Dec are past retention.

### 4. Backups and recovery options (nothing restored)
- The cluster is **shared-tier Atlas** (namespaces carry a tenant prefix), so it is either M0 (free) or Flex.
  - **M0 has no backups.**
  - **Flex keeps daily snapshots for a limited number of days.** A snapshot from 10 Dec, before 17:05 IST, would
    still have all the leads, but it **expires soon: check today** in Atlas → the cluster → Backup.
    I can't see this from here: it needs the Atlas login.
- If a snapshot exists, the safe way back:
  1. Restore it to a NEW cluster, or download it. Never restore over production: that would wipe everything entered since.
  2. Export only `leads` (and `leadcalls`).
  3. Insert only the lead `_id`s that are missing now, without overwriting anything, after the owner approves the list.
- If there is no snapshot, only part of the data can be rebuilt:
  - lead names and dates from the 29 lead notifications;
  - the 10 Dec screenshots (the 7 cards + first table rows, with names, phones, status, owner);
  - "Hare Krishna Cold Store", which became a customer from a lead on 10 Dec and is still there;
  - Atlas → Project → Activity Feed: worth checking for any Data Explorer deletes on 10 Dec.
  - No lead export file was found on this PC, and the app keeps no offline copy of leads.

### 5. Proposed fix (not built; waiting for your go)
No code bug made leads disappear, so there is nothing to "fix" in the query. To stop this happening again:
1. **Soft delete for leads:** Delete sets `deletedAt`/`deletedBy` and hides the lead, with Restore for admin and a delete
   audit log (as `DeletedUserAuditLog` already does for users).
2. **Bulk delete for admin only,** capped (e.g. 20 at a time), and the confirmation asks you to type the number of leads.
3. **The live check compares record counts** (leads, customers, payments) with the last run and fails on a drop.
4. **Atlas backups:** move to a tier with daily snapshots, if it doesn't have them already.

### 6. Security note: database password exposed in this session
When my first read-only query script failed, Node's error message printed the full connection string, password
included, into this session's tool output. It was not written to any file or the repo, and I haven't repeated it.
**Rotate the Atlas database user's password**, then update `MONGODB_URI` on Vercel (`smartrays-crm-backend`) and in
`backend/.env`. Every later script cleaned its error messages before printing.

### 7. Test-looking customers (listed only, nothing touched): 18 of 19
| id | company | created (UTC) | status | linked records |
|---|---|---|---|---|
| 6a61f2e94f439ab14cac3b41 | ABC Pvt ltd | 23 Jul 10:54 | active | none |
| 6a61f42e4f439ab14cac3bb7 | ABC Pvt ltd | 23 Jul 10:59 | active | none |
| 6a61f44a4f439ab14cac3c2d | ABC Pvt ltd | 23 Jul 11:00 | active | none |
| 6a61f47e4f439ab14cac3ca1 | ABC Pvt ltd | 23 Jul 11:01 | active | 1 project, 1 contract |
| 6a61f4954f439ab14cac3d1f | ABC Pvt ltd | 23 Jul 11:01 | active | 1 project, 1 contract, 1 payment |
| 6a61f58d4f439ab14cac3e20 | Won Flow Test | 23 Jul 11:05 | active | 1 project, 1 contract |
| 6a61f661ff4628896efb8d5f | Prod Convert Test | 23 Jul 11:09 | active | 1 project, 1 contract, 1 payment |
| 6a61f6c05439f6733da000ec | Prod Convert Test | 23 Jul 11:10 | active | 1 project, 1 contract, 2 payments |
| 6a62040178dcbb38b43e243f | Carryover Test | 23 Jul 12:07 | inactive | 1 project, 2 contracts, 1 payment |
| 6a66ef4f54f9068b6cbdf52f | Testing Company | 27 Jul 05:40 | active | 1 project, 3 contracts, 3 payments |
| 6a66ef6a54f9068b6cbdf5a8 | Testing Comapany Two | 27 Jul 05:40 | active | 1 project, 1 contract, 1 payment |
| 6a6701bd54f9068b6cbe0685 | CDP Submit Test 1785130664674 | 27 Jul 06:59 | inactive | 1 project, 2 contracts |
| 6a6749df114750abad20aa54 | Fresh CDP Co | 27 Jul 12:06 | active | 1 project, 1 contract, 2 payments |
| 6a69de75187d0fb277b19517 | Repro Test Co | 29 Jul 11:05 | active | none |
| 6a69dea7187d0fb277b195e3 | Repro Wizard Co | 29 Jul 11:06 | active | 1 project, 1 contract |
| 6a69e07d187d0fb277b19b3d | Repro Wizard Co 2 | 29 Jul 11:14 | active | 1 project, 1 contract |
| 6a69e0a9187d0fb277b19c56 | Repro Wizard Co 2 | 29 Jul 11:14 | active | 1 project, 1 contract |
| 6a69e6a86d22d83780448d56 | New Co | 29 Jul 11:40 | active | 1 project, 2 contracts, 1 payment, 5 AMC visits |

The one real-looking customer is `6b1a8016402d573fdf4a2e9b` (created 10 Dec 10:33 UTC from a won lead). 12 of the 13
payment records belong to these test customers: a clean-up would remove customers, projects, contracts,
payments and AMC visits together, and needs your explicit approval of this list.

**Status:** investigation done; **stopped, waiting for your go.** The pastel lead-card task (request before this one)
is paused: only the local "before" screenshots were taken (`_advisor/screenshots/pastel-leads-14dec/`), no code changed.
<!-- URGENT-LEADS-14DEC-END -->


<!-- CLIENT-ISSUES-14DEC-START -->
## CLIENT ISSUES — STATUS (Vinay, 12 Dec evening) — LIVE 14 Dec 2026 (~13:00–13:40 IST)

**Live now:** backend `smartrays-crm-backend-368nslxph` (commit fcaeaeb; `backend/` unchanged since) and web `smartrays-o6uj5bj2l` (commit dc405bd) on crm.smartrayssolutions.com, with **APK 2.5 (build 16)** on /app. Both deployed from clean `git archive` exports of `ui-redesign-2026-12` (pushed; main untouched). This also put live everything that had been waiting since c1c5a13: the APK 2.4 fixes, the duplicate-user fix and the attendance layout.

**Rollback (targets noted before the deploy):**
- Web: `npx vercel rollback smartrays-hrre6lqz0-smartrays.vercel.app --scope smartrays` (back to APK 2.3)
- Backend: `npx vercel rollback smartrays-crm-backend-5emswz313-smartrays.vercel.app --scope smartrays`

| # | Issue | Status | How verified |
|---|---|---|---|
| 1 | New Lead follow-up date & time saved as "now" | **LIVE** | Cause: AntD hides its own OK when `needConfirm` is off, so "Now" was the only button and people pressed it. Every date-time picker now has a visible OK and no "Now" (New/Edit Lead, table reschedule, Log Call, Record/Edit Payment, leave time); in the app the date and time dialogs are chained. Tests written first. **Live:** New Lead picker shows OK, no Now. |
| 2 | New User "OK does nothing" | **LIVE** | Duplicate email/phone message with an "Open <name>" button; Reporting Manager on New User; every error shows under its field or at the top. Tests: new, active and inactive duplicates, missing role, weak password, server error. **Live:** the form has Reporting Manager; empty OK shows "Please fix the highlighted fields: Name, Email, Password, Role." plus a message under each field (nothing sent). |
| 3 | Screen shakes while refreshing | **LIVE** | 5 causes fixed: scrollbar coming and going, header check-in control vanishing on refetch, Live Map re-zooming every 45 s, a failed poll replacing the map/list, timer width changing. **Live:** `scrollbar-gutter: stable` in effect; all 23 pages load with no sideways overflow at 1440 and 390. |
| 4 | Designations | **LIVE** | 11 titles in order; admin can add; suggests a role. **Live:** Designation column on Users; dropdown starts "CEO / MD, Sr. Manager - Projects, …". Existing users untouched. |
| 5 | Departments / Teams | **LIVE** | Sales, Projects, Services, Finance, Accounts; admin can add more; the app always shows a department's label, including added ones (owner's answer 14 Dec), loaded from /org-options. **Live:** Teams shows all 5 with counts at 1440 and 390. |
| 6 | Splash + tagline | **LIVE** | App: native splash with the logo and "We Deliver, What we Commit" on white (seen on the emulator, release APK), the same line on the boot and sign-in screens. **Live:** the tagline sits under the logo on /login at 1440 and 390. |

**Live check (view only; every non-GET API call was failed in the browser before leaving it; 0 were sent):**
- Signed-in admin: 23 pages × 1440 and 390 = 46/46 PASS (dashboard, leads, board, customers, projects, attendance, attendance/team, payroll, complaints, AMC, payments, claims, services, visits, reports, lead report, leave, team, profile, account, users, teams, permissions), plus 8/8 fix checks.
- Signed out: /login (tab title "Smartrays CRM", tagline), /complaint and /app at 1440 and 390: 6/6 PASS. /app shows 2.5; the QR decodes to https://crm.smartrayssolutions.com/app; the files serve at the exact sizes below.
- Backend: the new `/api/v1/org-options` answers 401 (sign-in needed), not 404.
- Screenshots (local, not committed): `_advisor/screenshots/client-issues-14dec/live/`.

**APK 2.5 (build 16)** — rebuilt after the department-label fix; same signing key (59ce86e09cb15a27…); live API host.

| File | Size (bytes) |
|---|---|
| /app/Smartrays.apk (arm64-v8a) | 48,989,169 |
| /app/Smartrays-armeabi-v7a.apk | 38,076,573 |

**Tests:** backend 70 files / 1545 passed; web 173 files / 1307 passed, production build OK; app 89 suites / 557 passed (after the department-label fix).

**Token:** used only inside commands, never printed. **Kept** at `D:\Tools\keys\vercel-token.txt`, as the owner asked (7-day token).

**Owner's answers (14 Dec):** Sales Associate and Admin on the New User role list: OK. Executive → Employee and "Executive - Sales" → Sales Associate: OK. App shows department labels: done.

**On a real phone:** install 2.5 over 2.4/2.3; check the splash, sign-in, a New Lead follow-up time (pick date then time, save, reopen), and the department shown on People. The release APK can't run past the splash on this PC's x86_64 emulator (2.4 fails the same way; same native libraries), so only a real phone can check that.

**Still open from earlier:** the auto-close rule for forgotten check-outs, plus the other WAITING FOR OWNER items from 13 Dec below.
<!-- CLIENT-ISSUES-14DEC-END -->

<!-- MORNING-SUMMARY-13DEC-START -->
## MORNING SUMMARY — overnight 12→13 Dec 2026 — READ THIS FIRST

**NOT DEPLOYED: everything is built, tested and pushed, but the Vercel token never arrived.**
`D:\Tools\keys\vercel-token.txt` was absent at every check through the evening, up to the final check below. So tonight nothing went live and nothing changed on the live site or the live database.

**Still live (unchanged since 12 Dec morning):**
- backend `smartrays-crm-backend-5emswz313`
- web `smartrays-hrre6lqz0`, with APK 2.3 (14) on /app

**Ready to deploy:**
- Branch `ui-redesign-2026-12` at commit **c1c5a13**, pushed. main untouched. (8aed270 = app/web/backend tested and built; c1c5a13 adds the Part 4 web attendance layout fix.)
- Steps once a token file is there:
  1. Note the live ids above as rollback targets.
  2. Backend: `git archive` export of c1c5a13 `backend/`, then `vercel deploy --prod --scope smartrays` (the backend changed: Part 2).
  3. Web: export of c1c5a13 `frontend/`, which already contains APK 2.4 in `public/app/`. The APKs are gitignored, so copy `frontend/public/app/*.apk` into the export. Then deploy the same way.
  4. View-only live check (non-GET blocked), 1440 + 390: all pages, /complaint, /login, /app = 2.4 with the sizes below.
  5. Delete the token file.
- Rollback afterwards:
  - `npx vercel rollback smartrays-hrre6lqz0-smartrays.vercel.app --scope smartrays`
  - `npx vercel rollback smartrays-crm-backend-5emswz313-smartrays.vercel.app --scope smartrays`
- Say "deploy" with the token in place and I'll do exactly this.

### APK 2.4 (versionCode 15) — final build, 19:33 IST, from cf7b8cd + version.json
| File | Size (bytes) | SHA-256 |
|---|---|---|
| `app/dist/smartrays-production-signed-2.4-arm64-v8a.apk` → `/app/Smartrays.apk` | 48,847,833 | 3794254354d3cea393aac89eb7cca8b91d428e7191485ff04810dadf997e52bb |
| `app/dist/smartrays-production-signed-2.4-armeabi-v7a.apk` → `/app/Smartrays-armeabi-v7a.apk` | 37,935,237 | f1b61c283e652b3dae92463e3d8e6f96bff9e9c6951ea9367803cacc4a44dc80 |
- Signer certificate SHA-256 59ce86e0…, the same key as live 2.3, so it installs over 2.3. API host `smartrays-crm-backend.vercel.app`. Firebase included.
- These replace the 2.4 files built earlier on 12 Dec (48,847,585 / 37,934,989), which did not have the walk fixes.

### What is in it
**Part 1: App 2.4 review fixes, each test first**
- Items 1–6 (commit 3104d00):
  1. The accountant's Open work shows 0, not "Could not load".
  2. The pull spinner always ends.
  3. Admin → Team shows all staff; a manager sees their team.
  4. Forgotten shift: "No check-out" chip and "In {date}, {time} · no check-out". Display only.
  5. "Claims" everywhere.
  6. Work list: rows with a status chip and a chevron. "Mark done" is in the job screen, with a confirm step.
- English only in the app (99c60fd) and on the web (b252bfb).
- Item 7, walk of every screen of all 5 roles on the emulator, local DB only (cf7b8cd):
  - 179 screenshots across the 5 roles, including every Work-hub item, every Me row, and the job screen with its Mark-done confirm.
  - Every screen is in the CRM look: no big coloured tiles, no oversized or cut-off text, no errors.
  - Fixed, each test first:
    - Pull spinner: focus reloads no longer show it over a title or greeting. Only the user's own pull shows it.
    - Note: the circle in the review screenshots was mostly caused by my screenshot script. It swipes down to reach the top, which is a pull-to-refresh, and shot too early. The script now waits for the pull to finish.
    - Role chip on Me and person screens: "Employee", not "employee".
    - Accountant quick actions showed "Claims" twice. The camera claim is now "New claim"; the claims list stays "Claims".
    - Complaints list: a complaint with no phone started its line with " · ". Fixed.
  - AFTER screenshots:
    - All screens: `_advisor/screenshots/app-redesign-v2/final/<role>/` (`final-*`, `final2-*` for the Work-hub items).
    - The changed screens after the fixes: `final3-*`.

**Part 2: CRM, New/Edit User with an existing email or phone (a9e1617)**
- Cause: the form swallowed the server's 409, so OK did nothing. On Edit, a duplicate email was a 500.
- Now, under Email or Phone: "This email already belongs to <name> (inactive). Activate and edit that user instead.", with an "Open <name>" button to that user's page.
  - "… <name>. Open that user instead." when that user is active.
  - The same for phone, matched on the last 10 digits.
  - The same in Edit.
  - The server returns only that person's id, name and active flag.
- Edit checks only a changed email or phone, so users who already share a phone can still be saved. No data was changed and there is no migration.

**Part 4: owner walkthrough of the web CRM, run locally (localhost web → local backend → local DB, headless Chrome, view only: every non-GET call blocked except sign-in)**
- Admin: all 25 menu pages, /profile, /settings/account, /settings/teams, /attendance/team, and detail pages (lead, customer, complaint, project, site visit, payslip), each at 1440 and 390.
  - All pass: no API errors, no page errors, no sideways scroll, no Hindi.
- Manager, employee, sales and accountant: 20 pages each at 1440 and 390.
  - Manager, employee and sales: 40/40 each.
  - Accountant: pages fine on screen, but Customers and Reports make one call each that the server refuses (403: expiring-AMC list, payroll-cost trend). Nothing visible to the accountant. Left as is and noted below.
- **Fixed** (c1c5a13, test first): Attendance → Today at 1440 squeezed the late/early note to one word per line next to many buttons.
  - The note now has its own full-width line under the row, and the row wraps instead of overflowing at 1024.
  - Checked at 1440, 1280, 1024 and 390. Attendance tests 280/280.
- Part 2 checked end to end in the browser: New User with an existing email → 409 from the local server, nothing created, message under Email with the "Open <name>" button.
- Screenshots: `final/admin/web-*.png`.

### Tests and builds (all on the final code)
- Backend: 69 files / **1520 tests passed**.
- Web: 165 files / **1254 tests passed**. Production build OK.
- App: 84 suites / 534 tests.
  - 520 passed in the full run.
  - 2 suites (sales, TwoFactor) failed to start under load; rerun alone they passed 14/14.
  - Lint clean on the changed files.

### What the owner must test on a real phone (cannot be done on the emulator)
1. Push with the app **closed**: assign a complaint to a test employee. It should ring and show on the lock screen. With the app open it now also plays the sound and vibrates.
2. Tracking after **swipe-away**: check in, swipe the app away, walk 5 min. The live map should keep moving. Then **reboot** the phone while checked in. Tracking should resume (or ask you to open the app) and show on the map.
3. Face check: check in with the face covered or the camera pointed away. The office should see the "No face in photo" flag in Attendance.
4. Install 2.4 over 2.3 from /app. It should update in place without uninstalling, and stay signed in.

### WAITING FOR OWNER
- **Vercel token.** Nothing deployed tonight; see above.
- **Forgotten check-out:** there is NO auto-close rule. The server sends one "shift open" reminder push (§7.74) and leaves the shift open. As briefed, I did not invent one. The app now shows "No check-out" and the check-in date instead of "94 h 26 m". Do you want an auto-close (e.g. at midnight, flagged for HR)? That would be a payroll/attendance rule change, so it needs your yes.
- Duplicate check, self-edit: an employee changing their own email or phone to someone else's sees that person's name. The name is already visible in the app. Hide it for non-admins?
- Duplicate check: "My profile" phone change (`PATCH /users/me`) has no duplicate check yet. Add it?
- Web, accountant: Customers asks for the expiring-AMC list and Reports asks for the payroll-cost trend. Both are refused (403) and nothing shows on screen. Should the page skip those calls for roles without that permission, or should the accountant see them?
- Attendance (admin): a shift with both photos faceless shows "No face in photo" twice (check-in and check-out). Label them "No face (in)" / "No face (out)"?

### Housekeeping
- Emulator, local backend, proxy, Metro, web dev server and test Chrome stopped. Local MongoDB left running.
- The old worktree `D:\Projects\srcrm-rd` was removed (its node_modules link first; the real node_modules is untouched).
- Live: 0 requests of any kind tonight. Local DB: demo users only.

**Token:** `D:\Tools\keys\vercel-token.txt` did not exist at the final check (20:14 IST, 12 Dec), so it was never read, used or deleted, and nothing was deployed. When you put a token there and say "deploy", I'll delete it after the last deploy and confirm it's gone.
<!-- MORNING-SUMMARY-13DEC-END -->

<!-- LIVE-NOW-START -->
## LIVE NOW — 12 Dec 2026 (deployed ~10:15–10:55 IST) — READ THIS FIRST

**Live:** backend `smartrays-crm-backend-5emswz313` (commit 0c7a7a3) · web `smartrays-hrre6lqz0` (commit d189c58) on crm.smartrayssolutions.com, with **APK 2.3 (build 14)** on /app.
Both deployed from clean `git archive` exports of `ui-redesign-2026-12` (pushed). main untouched.

**What went live**
- Everything in the MORNING SUMMARY below (app parity B1–B7, web fixes, accountant claims, tracking-off alerts, face-check flags).
- 3 pre-deploy fixes, each test first:
  1. "Smartrays CMS" → "Smartrays CRM" on the login page, the browser tab title, the installed-app name and the reset email. The welcome email now says "Accountant / अकाउंटेंट" for that role.
  2. Changing a user's role resets their permissions to the new role's current defaults. The admin can still customise afterwards. Same role or no role change: permissions untouched. Existing users keep theirs until their role changes. The edit form says this under Role.
  3. Money In = project receipts + older non-project payments. Payments → Money In vs Out has a "Money In by source" card (Project receipts / Other payments), and the download has the same rows. Read-only totals: 0 writes to payments. Money Out is unchanged (approved project expenses).
- Owner's message during the deploy: the phone section buttons (Attendance, Claims) touched each other. Fixed: 8 px between buttons and between rows, 16 px below the row. The cause: AntD's styles beat Tailwind's `gap`. Measured on the live site at 390 px: 8 px / 8 px.

**SMTP (Resend):** the 5 Production env vars on the backend were updated with `vercel env update`. HOST smtp.resend.com, PORT 587 (STARTTLS), USER resend, FROM "Smartrays Solutions <noreply@smartrayssolutions.com>", PASSWORD = the Resend key (now stored as a Secret). This was before the backend deploy. `smtp-key.txt` was deleted and confirmed gone.

**Live checks**
- Backend /health OK.
- Crons: Vercel lists the 3 (attendance cleanup 02:30 UTC, open-shift reminders 17:30 UTC, tickets/escalations 03:30 UTC, which also runs the project/AMC reminders). Each answers 401 without the secret.
- Smoke check, view only: signed-in admin; every non-GET API call is failed in the browser before it leaves. 51 checks:
  - 23 admin pages at 1440 and 390: Dashboard, Leads, Board, Customers, Complaints, Projects, AMC, Payments, Claims, Money In vs Out, Reports, Lead report, Site visits / survey, Services, Attendance (Today, Lates, Monthly sheet, Live Map), Leave, Payroll, Users, Permissions, Team.
  - public /complaint at 390 and 1440 (nothing sent);
  - /login at 390 and 1440: tab title "Smartrays CRM", no "CMS";
  - /app at 390: QR = /app, download Smartrays.apk 48,042,853 bytes, shows 2.3 (14), 45.8 MB; older-phone file 37,130,257 bytes.
  - Result: 50 PASS. 1 FAIL: Leads at 1440 was measured while still loading. A recheck with a longer wait passed, and the screenshot was fine.
  - 0 non-GET requests were sent.
- Email test (ONE): "Forgot password" for smartrays.crm@gmail.com only, at 10:37 IST. The server answered 200. **Owner to check:** did it arrive in that inbox from noreply@smartrayssolutions.com (not spam), and does the link open the reset form? My Gmail connector is a different inbox, so I could not see it. I did not set a new password with the link, to leave that account's password unchanged. A reset email only goes out if a user with that exact address exists. If nothing arrived, tell me and I'll check whether such a user exists.

**Data safety:** 0 writes to existing leads, customers, payments, expenses. No migrations. The only live writes were the one forgot-password request (a reset token on that one user) and the 5 env vars.

**Rollback** (the Vercel token is deleted, so a new token is needed first):
- Web: `npx vercel rollback smartrays-bfyc5mc2c-smartrays.vercel.app --scope smartrays` (back to APK 2.1). Intermediate web today: `smartrays-aeymz1bud` (before the button-spacing fix).
- Backend: `npx vercel rollback smartrays-crm-backend-dj45qcsx6-smartrays.vercel.app --scope smartrays`.
- Roll both back together.
- The SMTP env vars stay set either way; the old backend reads the same names.

**Tests before deploy:**
- backend: 69 files, 1512 tests;
- web: 161 files, 1241 tests (+ the spacing test);
- app: 84 suites, 523 tests;
- all pass.
- Known noise, not new: 3 "unhandled errors" from AdminAttendanceView.test mocks. They also appear without today's changes.

**Vercel token:** `D:\Tools\keys\vercel-token.txt` was deleted after the last deploy and confirmed gone.

**Still to check on a real phone:** push with the app killed, tracking after a swipe-away or reboot, and the face check. See the MORNING SUMMARY.
<!-- LIVE-NOW-END -->

<!-- MORNING-SUMMARY-START -->
## MORNING SUMMARY — overnight 11→12 Dec 2026 (READ THIS FIRST)

**Nothing was deployed. Nothing changed on Vercel. No real emails were sent. Nothing was written to the live database. Nothing was pushed to main.**
Everything is on branch `ui-redesign-2026-12` (pushed), at `547530f` or later.

### 1. Built and tested, per phase
- **Tests on the final code (all green):**
  - Backend: 66 files, 1502 tests.
  - Web: 159 files, 1235 tests.
  - App: 84 suites, 523 tests.
  - Web production build: OK, and it includes the 2.3 APKs under /app.
- **Email (Resend):** needs **only env vars, no code change**. The whole flow was tested locally with a mail catcher that behaves like Resend (STARTTLS, user "resend"): welcome email → set password → login, resend welcome, forgot → reset → login. All pass. Details are under "Email (Resend SMTP)".
- **Web fixes:**
  - Leave link for sales associates and accountants; accountant dashboard (money tiles, chart, claims, payroll, own leave and claims).
  - Claims: the accountant can now approve/reject anyone's claim, never their own. Before, the server refused them.
  - Owner's end-to-end pass in Chrome (leads → survey → customer → project → payments → complaint → AMC → attendance → leave → payroll, at desktop and phone width): **13 bugs fixed, each test-first.** They are listed below.
- **App 2.3 (B0–B7).** Full notes are in "APP PARITY B1–B6".
  - **B1:** a single CRM look; tabs per role; Home KPI cards; the bell with a count on every tab. Admin has no Check In and gets Open Live Map.
  - **B2:** leads — add/edit with every field, "Not eligible" (label only), assign, follow-ups, notes, timeline, convert to customer, assign site visits.
  - **B3:** customers for every role that can see them; system and warranty card (panel warranty hidden); edit and contacts; full complaint and service screens for field staff; AMC list, detail and renew. Push taps open AMC and warranty items.
  - **B4:** record receipt and add expense on a project; payments by project and by customer; claims; payroll (read only) for the accountant.
  - **B5:** admin attendance day view with Confirm/Ignore late, early, genuine/fake, comp-off and mark attendance; a person's month; People with department/work type, resend welcome, reset phone, deactivate; Add person; My team.
  - **B6:**
    - The employee now gets a "Tracking is off" push, and admins are told as well as the manager.
    - Face check at check-in/out (free on-device ML Kit): flag only, never blocks.
    - Push when the app is closed was already built: every CRM notification goes out as an FCM notification.
  - **B7:** version 2.3 (build 14), signed with the same key; Firebase and the live API host are inside.
  - **Emulator walk:** all 5 roles (admin, manager, employee, sales associate, accountant), from a fresh install through login and setup to Home, the notification list and every tab. Screenshots are in `_advisor/screenshots/app-parity/<role>/`.
  - **Found and fixed on the emulator:** the app **crashed** for the accountant (react-native-screens) when the Money tab appeared after sign-in and Me was then tapped. The tab bar is now drawn once, after the permissions arrive. Rechecked: 5 roles, 0 crashes.

### 2. Deploy order for today (with rollback targets)
Before each step, confirm "0 writes to existing leads, customers, payments, expenses". Verified tonight: no migration, backfill or bulk code, and the diffs touch only new optional fields and user-triggered actions.
1. **Backend** (`smartrays-crm-backend`): deploy `ui-redesign-2026-12`.
   - Vercel crons stay at 3; the project and AMC reminders run inside the 09:00 IST daily job.
   - **Rollback:** `npx vercel rollback smartrays-crm-backend-dj45qcsx6-smartrays.vercel.app --scope smartrays`
2. **SMTP env vars** on the backend project (Production):
   - `SMTP_HOST=smtp.resend.com`
   - `SMTP_PORT=587`
   - `SMTP_USER=resend`
   - `SMTP_PASSWORD=<key from D:\Tools\keys\smtp-key.txt>`
   - `SMTP_FROM=Smartrays Solutions <noreply@smartrayssolutions.com>`
   - Then **redeploy the backend once**, because env changes apply only to a new deployment. Setting the vars before step 1 saves a deploy.
   - Then send one test (e.g. Forgot password for smartrays.crm@gmail.com) and delete `smtp-key.txt`.
   - **Rollback:** remove the 5 vars and redeploy; the old behaviour is "Email could not be sent", with users still created.
3. **Web** with the APK: deploy `ui-redesign-2026-12` frontend. The 2.3 APKs are already in `frontend/public/app` (Smartrays.apk = arm64, Smartrays-armeabi-v7a.apk), and `version.json` says 2.3 / 14.
   - **Rollback:** `npx vercel rollback smartrays-bfyc5mc2c-smartrays.vercel.app --scope smartrays`
4. After the last deploy, delete the Vercel token file and confirm it is gone.

### 3. Check on a real phone (the emulator can't)
1. **Push with the app killed:**
   - Swipe the app away, create e.g. a leave request from the web, and check the notification shows.
   - Tap it and check it opens Leave requests. Repeat for a lead, a complaint and a payment-due notification.
   - Why on a phone: the Firebase library only accepts a message it really received, so this can't be faked on the emulator, and the local backend has no Firebase keys.
2. **Tracking survival:**
   - Check in, then swipe the app away; the tracking notification must stay.
   - Restart the phone; tracking should come back on its own.
   - Turn on battery saver.
   - Turn location off: the employee should get "Tracking is off" and the admin/manager "not tracked", after the alert delay.
   - Why on a phone: check-in needs a real photo upload; local keys are dummies. The native code for this is unchanged.
3. **Face check:** check in with your face, then with the camera covered (expect "No face in the selfie" in Suspicious on the web), then with two faces. Check-in must never be blocked or take more than about 3 s longer.
4. **Install 2.3 over 2.2**, both arm64 and an older armv7 phone. Then: sign in, first-time setup, tabs per role, Hindi/English.
5. **Accountant on a phone:** Money → Projects → Record receipt (small amount on a TEST project only), Claims approve, Payroll view.

### 4. NOT done, and why
- **Real push delivery and the background-tracking checks:** need a real phone and the live server (see 3).
- **Things that stay in the CRM**, each with an "Open in CRM" button in the app because they don't fit a phone:
  - leads: board, Excel import/export, bulk assign, delete;
  - customers: the add-customer wizard, contracts, activity, billing;
  - AMC add/edit and the auto-cleaning switch;
  - projects: create/edit; payroll: run/approve/pay;
  - edit/delete payments and expenses;
  - downloads and the office location;
  - users: delete, salary, permissions, teams.
- **Face check identifies nobody:** free on-device ML Kit only finds faces; it can't tell WHO it is. It flags only "no face" and "more than one face".
- **Web items the end-to-end pass listed but did not change** (bigger, or business rules):
  - Dashboard "Money In" counts project receipts only, so older payments are not in it.
  - Lead → customer doesn't carry the survey status, the contract amount into the project total, or the sales person.
  - Some date pickers still show YYYY-MM-DD.
  - The New User form says "Executive", other screens "Employee".
  - Changing a user's role keeps the old permissions until "Reset to Role Default".
  - A pending short leave already counts toward the monthly limit.
  - The complaints badge counts notifications, not open complaints.

  Tell me which you want.
- The password-reset email says "Smartrays **CMS**" (same as the login page). Unchanged; say if it should be CRM.

### 5. APK
- `app/dist/smartrays-production-signed-2.3-arm64-v8a.apk`: **48,042,853 bytes**, sha256 b61343d4…6684 (served as /app/Smartrays.apk).
- `app/dist/smartrays-production-signed-2.3-armeabi-v7a.apk`: **37,130,257 bytes**, sha256 85b1eecd…2f95 (/app/Smartrays-armeabi-v7a.apk).
- Version 2.3 (build 14); signer SHA-1 6e01758e…; Firebase google_app_id present; API host smartrays-crm-backend.vercel.app inside.
- About 13 MB larger than 2.2, because of the bundled ML Kit face model.

### Web bugs fixed in the end-to-end pass (each with a failing test first)
1. Date+time pickers lost the picked value without OK.
2. Log Call starts at the current time.
3. Customer log said "Contract added: onetime"; it now says "One-time" (new entries only).
4. Site/Billing cards packed 3 columns.
5. Warranty dates showed as YYYY-MM-DD.
6. Auto-created project name "— onetime" is now "— One-time" (new projects only).
7. The Add expense form opened pre-filled with the last receipt.
8. Payments: amounts now always use ₹1,00,000 grouping, and the made-up "5:30 AM" time is gone.
9. Complaint Call falls back to the customer's phone.
10. New User can create an Accountant.
11. The admin could not approve pending leave on the Attendance page.
12. A short leave showed "Full Day" and "Unpaid"; it now shows the hours.
13. The Payments/Projects pages scrolled sideways at phone width.

Local test data was written only to the LOCAL database `smartrays_dev`.

### Live DB / real data
0 writes to existing leads, customers, payments, expenses. How it was checked: per-merge diff review of write paths; tests run on mongodb-memory-server or the local DB only; no live host contacted tonight.

<!-- MORNING-SUMMARY-END -->

## MORNING SUMMARY (previous) — overnight 10→11 Dec 2026

**Live now**
- Web `crm.smartrayssolutions.com`: `smartrays-jhhdimylq` (branch `ui-redesign-2026-12` at 579c577; 2.0 APKs on /app; welcome email UI; smoke 19/19).
- Backend `smartrays-crm-backend.vercel.app`: `smartrays-crm-backend-5u7vhjxnd` (30d9617: every notification type now has its own phone pop-up title; before that welcome email + leave rule + idempotency + Firebase settings).
- APK on /app: **2.0 (build 11)** with Firebase — leave without Paid/Unpaid, check-in location indoors (1.3), admin app without check-in/tracking + Open Live Map tile (1.4), redesign phase A: CRM colours, live staff with search and a bottom sheet, location history by day (1.5), phase B: Leads (search, filters in a bottom sheet, call/WhatsApp, change stage, hot, call log, quick add) and Customers (contacts, payments received — read only) from new CRM tiles on Home (1.6), phase C: Site visits by day for the office (problems first, proof with distances, time on site, photos), complaints with count tiles, search and Call, services search (1.7), phase D: Payments (read only), office Expenses (Waiting / Owed back / Approved / Rejected) and Money In vs Out; Approve and the new Mark paid back now confirm first with the amount (1.8), phase E: Attendance by day, Leave requests (Approve confirms and says whether the day will be paid), Payroll by month and person (read only), Reports (1.9), phase F: every CRM notification pops up on the phone with its own title and tapping it opens the right screen (leave approvals, lead, expenses, attendance, my work); Notifications screen with All/Unread and Today/Earlier; Me → Phone pop-ups (2.0). Also in `app/dist/Smartrays-2.0.apk`.

**Rollback commands** (from `D:\Projects\smart-rays-crm`, Smartrays account; each undoes one step)
- Web, last deploy (back to APK 1.9): `npx vercel rollback smartrays-5mbhqjyo8-smartrays.vercel.app --scope smartrays`
- Web, back to APK 1.8: `npx vercel rollback smartrays-k4napvoqe-smartrays.vercel.app --scope smartrays`
- Web, back to APK 1.7: `npx vercel rollback smartrays-et9et19qx-smartrays.vercel.app --scope smartrays`
- Web, back to APK 1.6: `npx vercel rollback smartrays-ofseh2yvk-smartrays.vercel.app --scope smartrays`
- Web, back to APK 1.5: `npx vercel rollback smartrays-r99slfrux-smartrays.vercel.app --scope smartrays`
- Web, back to APK 1.4 (keep welcome-email UI): `npx vercel rollback smartrays-r11ib1zh2-smartrays.vercel.app --scope smartrays`
- Web, one more back (undo welcome-email UI, keep 1.4): `npx vercel rollback smartrays-bkf961fiu-smartrays.vercel.app --scope smartrays`
- Web, back to 1.3 on /app: `npx vercel rollback smartrays-6g3ohrg14-smartrays.vercel.app --scope smartrays`
- Web, back to 1.2 on /app: `npx vercel rollback smartrays-m1edhi2ph-smartrays.vercel.app --scope smartrays`
- Web, back to 1.1 on /app: `npx vercel rollback smartrays-py044nnpf-smartrays.vercel.app --scope smartrays`
- Web, back to before 10 Dec: `npx vercel rollback smartrays-31zjhyy0r-smartrays.vercel.app --scope smartrays`
- Backend, last deploy (undo the new pop-up titles only): `npx vercel rollback smartrays-crm-backend-ay3rv66zn-smartrays.vercel.app --scope smartrays`
- Backend, undo welcome email too: `npx vercel rollback smartrays-crm-backend-bw7awu0jl-smartrays.vercel.app --scope smartrays`
- Backend, undo leave change too (keep Firebase): `npx vercel rollback smartrays-crm-backend-cthvxxf5z-smartrays.vercel.app --scope smartrays`
- Backend, back to before Firebase: `npx vercel rollback smartrays-crm-backend-n8jhkdc3b-smartrays.vercel.app --scope smartrays`

**Push working:** NOT YET PROVEN (settings live, APK has Firebase; the one push test needs the admin's app sign-in).

**Overnight items:** 1 Firebase — done except the push test · 2 Sidebar logo — LIVE · 3 Leave — LIVE (web + backend + APK 1.2) ·
4 Check-in location — LIVE in APK 1.3 · 5 Admin app — LIVE in APK 1.4 · Welcome email — LIVE (sends once SMTP is set, see below) · 6 App redesign: A LIVE in APK 1.5, B LIVE in APK 1.6, C LIVE in APK 1.7, D LIVE in APK 1.8, E LIVE in APK 1.9, F LIVE in APK 2.0 (backend 5u7vhjxnd + web jhhdimylq) · 7 Final — DONE (below)

**Rollbacks tonight:** none.

**Final checks (7)**
- Tests: backend 1362/1362 (57 files), app 333/333 (65 suites), web 1150 — every file passes; a full parallel run while an APK was building had timeouts, and each of those files passed when rerun alone.
- Live site walk as admin at 1440 and 390 (dashboard, leads, customers, complaints, attendance + live map, payroll, and the rest of the smoke list), plus /complaint and /app: 19/19 PASS on web jhhdimylq. Manager and employee: no live logins available, so not walked. Screenshots are kept locally in D:\Tools\verify\out-2.0b (not committed).
- APK from live /app: downloaded, sha256 matches version.json (7b3efc3b…), 2.0 (11), signer 6e01758e…. It installs on the emulator but cannot start there: the emulator is x86_64 and the ARM app libraries are not unpacked for it ("libreactnative.so" not found). Real ARM phones are not affected (same as noted at 1.3). The same 2.0 code, built locally for x86_64 (test only, never published), opens to the login screen in Hindi and English with no crashes. Login not tried (no live login).
- `app/dist/Smartrays-1.0.apk` is now the final 2.0 APK (35,217,914 bytes, same sha256 as /app). The old `smartrays-production-signed-1.0.apk` is left as it was.
- Vercel token `D:\Tools\keys\vercel-token.txt` DELETED after the last deploy (web jhhdimylq).
- Stays on the web only (read only in the app): recording payments, payroll approve/pay, attendance corrections.
- The emulator closed after the checks; the 2.0 test build is still installed on it. For the push test, start it (AVD smartrays_api35) and sign in as the admin.

**Noticed:** after every web deploy, /leads at 1440 is still loading after the smoke test's first wait (passes on a second look). Not broken, but the first load of Leads is slow; worth a look later.

**WAITING FOR OWNER**
- Push test: sign in to the app as the admin on the emulator (or give the password), then I run the one test.
- Welcome email: built and tested locally (local mail catcher). On live it is NOT sent until real SMTP settings exist — creating a user still works and the admin sees "Email could not be sent". To turn it on, set these on the Vercel **backend** project (Production), then redeploy the backend:
  `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` (e.g. `Smartrays <no-reply@smartrayssolutions.com>`).
  Options: (a) **Gmail App Password**: host `smtp.gmail.com`, port `587`, user = the Gmail address, password = a 16-letter App Password (needs 2-Step Verification on that Google account); free, about 500 emails/day, "from" must be that Gmail address. (b) **Brevo** (free 300/day) or **Resend** (free 3,000/month, 100/day): verify the smartrayssolutions.com domain (DNS records), then use their SMTP host/port/user/key; better delivery and a proper no-reply address.
<!-- previous summary end -->
## APP PARITY B1–B6 — BUILT (11–12 Dec night, branch ui-redesign-2026-12, NOT deployed)

All merged into ui-redesign-2026-12 and pushed. The full app suite after all merges: **84 suites, 520 tests pass** (`cd app && npx jest --maxWorkers=2`). Emulator walkthrough and APK: see the next section.

- **B1 Design + navigation (merge bc04cc1):**
  - One design system: Button, ListItem, KpiCard, EmptyState, ErrorState with a big "Try again", Tag, AppHeader; 48dp tap targets, 64dp tab bar, navy, colour logo.
  - Tabs per role, from server permissions: Admin Home · Sales · Service · Money · Team (Me from the header); Manager by permission; Employee Home · Leave · Me; Sales associate Home · Leads · My Work · Me; Accountant Home · Money · Me.
  - Home KPI cards as on the web: Money In/Out, New leads, Open complaints, Staff checked in.
  - The bell with the unread count is on every tab.
  - Admin: no Check In, "Open Live Map" plus "Open in CRM".
- **B2 Sales (merge, branch app-b2-sales):**
  - Lead add/edit with every field of the web form.
  - "Not eligible" label (stored value stays `lost`; display only), reason required.
  - Assign owner (not for sales associates), follow-up sheet, notes, activity timeline, call/WhatsApp/log call reachable for sales associates.
  - Convert lead → customer, with a one-time contract, in the web's order; it never retries the convert (so no duplicate customer).
  - Assign a site visit for a lead or a customer.
  - Lead create is now a single attempt: the server has no duplicate guard, so the old auto-retry could create duplicates.
- **B3 Customers & service (merge, branch app-b3-customers-service):**
  - Customer list for everyone with customers.view (incl. sales associate, accountant).
  - Customer detail: an "Installed system" card (system, kW, commissioning, system warranty + end date); **panel warranty never shown**.
  - AMC section on customer detail; customer edit and contacts.
  - Field staff: complaint detail (steps, photos, send back, assign for assigners), service detail with subtasks, new complaint and share link where the web allows.
  - AMC list/detail/renew.
  - Push: amc_renewal_due → AMC, warranty_ending → customer, field complaint/service push → that item.
- **B4 Money (merge, branch app-b4-money):**
  - Project detail: Record receipt and Add expense (each only with the web's permission, confirm sheet, single attempt).
  - Payments: All / By project / By customer.
  - Claims screen; the accountant's payroll (read only) in the field app.
  - Create/edit project and run payroll → Open in CRM.
  - **Bug found and fixed:** the accountant could not approve/reject claims (server allowed only the claimant's own manager). Now whoever holds expenses.view_all (by default only the accountant) decides any claim except their own; managers unchanged. Test first.
- **B5 Team & HR (merge, branch app-b5-team-hr):**
  - Admin attendance day view with the web's count tabs and decisions: confirm/ignore late, half day/ignore early, genuine/fake, comp-off approve, mark attendance.
  - Each decision has a confirm sheet saying what it does to pay; managers see it read only.
  - A person's month (list); People (search, details, department/work type, resend welcome, reset phone, deactivate/reactivate); Add person (server sends the welcome email); My team.
  - Leave approvals already showed Paid/Unpaid/short leave — no change.
- **B6 Tracking + push + face check:**
  - Push when the app is closed: already built — every CRM notification also goes out as an FCM notification message (Android shows it with the app killed); a tap opens the screen via getInitialNotification.
  - Tracking off: the **employee** now gets their own "Tracking is off" push (Hindi too), and the admins are told as well as the manager, once each per episode.
  - Tracking survival: the foreground service is `stopWithTask=false` + START_STICKY, with a BootReceiver on boot/update — checked on the emulator, see next section.
  - Face check: `@react-native-ml-kit/face-detection` 2.0.1 (free, on-device, model bundled). It counts faces on the check-in/out selfie, with a 3 s cap, and never blocks.
  - The server stores `faceCheck` (optional) and flags "No face in the selfie" / "More than one face in the selfie" in the existing Suspicious list. **It cannot tell WHO is in the photo** (ML Kit only detects faces).
- **Things left to the CRM** (each has an "Open in CRM" button): lead board, Excel import/export, bulk assign, delete lead; the add-customer wizard, contracts, activity, billing, owner/PM reassignment; AMC add/edit and the auto-cleaning switch; create/edit project; run/approve payroll; edit/delete payments and expenses; downloads, office location; delete user, salary, permissions, teams/templates.
- **Web gaps from B0 fixed:** Leave link for sales associate + accountant; accountant dashboard.
- 0 writes to existing leads, customers, payments, expenses: the app only calls existing endpoints, through the same user actions as the web. No migration or bulk code was added; the backend changes (claims decide rule, faceCheck field, tracking alert) touch expenses decisions made by a user, attendance and notifications only.

## APP PARITY B0 — INVENTORY (11 Dec night, read from code at c686295)

# B0 INVENTORY — CRM (web) vs Android app, per role

Branch `ui-redesign-2026-12` @ c686295. Read from code, not docs.
Roles: **A** admin, **M** manager, **S** sales_associate, **E** employee, **Acc** accountant.
App navigators: **MGR** = `app/src/navigation/ManagerNavigator.jsx` + `MainTabs.jsx` (A, M; tabs Home / Services / Team / Leave / Me); **FLD** = `EmployeeNavigator.jsx` (S, E, Acc; tap-only home: Check in/out, My Work, Leave, Me).
Web role grants = `INITIAL_TEMPLATE_DEFAULTS` (DB template can differ later); admin bypasses all. App uses the server's `GET /users/me/permissions` (admin = everything, `app/src/hooks/useMyPermissions.js`).
Paths below: web under `frontend/src/`, app under `app/src/modules/`.

Gap: **none** / **partial** / **missing**. Phase: B1 nav+home, B2 sales, B3 customers & service, B4 money, B5 team & HR, B6 tracking/push/face. Fit: **full** (do it on the phone) / **RO+CRM** (read-only + "Open in CRM").

| Area | Screen / action | Web: who can | App today: who + file | Gap | Phase | Fit |
|---|---|---|---|---|---|---|
| Home | Dashboard KPI cards (web `modules/dashboard/dashboardConfig.js`) | A: money, new leads, open complaints, checked-in, money chart, live staff, leave pending, visits, claims, pipeline, follow-ups, team services. M: same minus leave widget (money self-gated off, no payments.view). S: new leads, pipeline, follow-ups, hot, customers, my services/day/leave/claims. E: my day, services, leave, claims. **Acc: no widgets at all** | A/M: `home/screens/HomeScreen.jsx` (shift card, live glance, CRM shortcut tiles `home/components/WorkShortcuts.jsx`, services due, complaints card) — no money/lead KPIs. S/E/Acc: `field/screens/FieldHomeScreen.jsx` 4 big tiles, no numbers | partial (A/M), missing (S/Acc) | B1 | full (cards) |
| Home | Role-correct entry points (tiles to each module the role has) | sidebar by `can()` (`layouts/MainLayout.jsx`) | MGR: WorkShortcuts by permission. FLD: only Check in, My Work, Leave, Me; money tiles for Acc inside Me (`field/screens/FieldMeScreen.jsx`). **S has no Leads/Customers tile** | partial | B1 | full |
| Notifications | List, mark read, bell badge | all | all: `notifications/screens/NotificationsScreen.jsx` (MGR bell, FLD "Messages" tile) | none | — | full |
| Notifications | Phone push + tap-to-open | n/a | all: `push/usePushMessages`, `push/pushNavigation.js` (leads, complaints, leave…) | none (extend per new screen) | B6 | full |
| Leads | List + search + filters (status, follow-up, type) | A M S | A M: `sales/screens/LeadsScreen.jsx` (tile). S: same screen registered in FLD but **reachable only from a lead push** | partial (S) | B1/B2 | full |
| Leads | Board (kanban) view | A M S | none | missing | — | RO+CRM (list is enough) |
| Leads | Add lead | A M S | A M (S via push only): `sales/screens/AddLeadScreen.jsx` — name, phone, type, company, note only | partial | B2 | full |
| Leads | Edit lead (budget, solar, follow-up date/note, site-survey status) / delete | A M S (edit/delete) | none | missing | B2 | full (edit), delete RO+CRM |
| Leads | Change status incl. "Not eligible" (stored `lost`, reason required) | A M S | A M (S via push): `sales/screens/LeadDetailScreen.jsx` — works, but label still "Lost" (`sales/sales.utils.js`), web says "Not eligible" | partial | B2 | full |
| Leads | Assign / bulk-assign owner | A M (not S: `LeadFormModal` canAssignOwner) | none | missing | B2 | full (single); bulk RO+CRM |
| Leads | Call / WhatsApp | A M S | A M (S via push): `sales/components/ContactButtons.jsx` | none (S reach) | B2 | full |
| Leads | Log call (outcome + notes) / hot flag | A M S | A M (S via push): LeadDetailScreen | none (S reach) | B2 | full |
| Leads | Follow-ups (see due, set next date/note) | A M S | see + filter only (LeadsScreen, LeadDetailScreen); cannot set | partial | B2 | full |
| Leads | Notes / activity timeline | A M S (`LeadDetailContent` timeline) | notes read-only + call list only | partial | B2 | full |
| Leads | Convert to customer | A M S | none | missing | B2 | full |
| Leads | Import / export Excel | A M S | none | missing | — | RO+CRM |
| Site visits | Visits list for a day, proof status, map (lead or customer) | A M (S E see own; nav = services.view) | A M: `visits/screens/SiteVisitsScreen.jsx`, `SiteVisitDetailScreen.jsx` | none (A/M) | — | full |
| Site visits | Assign a visit (customer or new lead) | A M (services.create, `visit/components/AssignVisitModal.jsx`) | none (no create in `visits/api/visitApi.js`) | missing | B3 | full |
| Site visits | Do the visit: arrive, photo, complete | assignee (web read) | S E Acc: `field/screens/MyWorkScreen.jsx` + `JobPhotoScreen.jsx`; A M: `visits/screens/VisitPhotoScreen.jsx` | none | — | full |
| Site survey | Fill / edit survey (lead or customer, roof photo) | whoever sees the lead/customer (`siteSurvey/components/SiteSurveysSection`) | all: `survey/screens/SiteSurveyScreen.jsx` from MyWork, visit detail, lead & customer detail (`SurveyList`) | none | — | full |
| Customers | List + search | A M S Acc(view) | A M: `sales/screens/CustomersScreen.jsx`. S Acc: **no list** (detail only via payment/visit link) | partial | B3 | full |
| Customers | Detail (site, system, warranty, commissioning, AMC, contacts, contracts, payments, activity) | A M S Acc | A M (Acc via payment): `sales/screens/CustomerDetailScreen.jsx` read-only; no system/warranty/commissioning, AMC, contracts, activity | partial | B3 | RO+CRM for contracts/activity |
| Customers | Add (wizard) / edit incl. system/warranty/commissioning, contacts, active toggle | A M S | none | missing | B3 | edit full; full wizard RO+CRM |
| Services | My services list + detail + subtasks + status | all assignees (services.view) | A M: `services/screens/ServicesScreen.jsx`, `ServiceDetailScreen.jsx`. S E Acc: MyWork card, Done only (no subtasks/detail) | partial (FLD) | B3 | full |
| Services | Create / edit / reassign service | A M | A M: `team/screens/ServiceFormScreen.jsx` (Team tab) | none | — | full |
| Complaints | List (all for assigner, "My complaints" for others) | all staff; all-view = A (+ grant) | A M: `complaints/screens/ComplaintsScreen.jsx` (Services tab). S E Acc: assigned ones as MyWork cards only | partial (FLD) | B3 | full |
| Complaints | New complaint with source | A + Service dept (`canCreateComplaint`) | same rule: `complaints/screens/NewComplaintScreen.jsx` (MGR list button, FLD Me tile) | none | — | full |
| Complaints | Assign with priority + visit date | complaints.assign (A by default) | same: `complaints/screens/AssignComplaintScreen.jsx` (MGR only — an assigner in FLD can't) | partial (FLD assigner) | B3 | full |
| Complaints | Technician steps On the way / Working / Resolved, send back | assignee | A M: `ComplaintDetailScreen.jsx`; S E Acc: MyWork (no send-back, no detail) | partial (FLD) | B3 | full |
| Complaints | Photos | assignee | A M: `ComplaintPhotoScreen.jsx`; FLD: JobPhotoScreen on Done | none | — | full |
| Complaints | Share public complaint link | complaints.assign | A M: `complaints/components/ShareComplaintLink.jsx` in ComplaintsScreen | none | — | full |
| AMC | AMC list, add/edit/renew, expiring, auto-cleaning setting (A) | A M S (amc.view/edit) | none (no AMC code in app) | missing | B3 | list full; add/renew RO+CRM |
| AMC | Cleaning visits (generated services) | assignee | appear as services in MyWork / Services | none | — | full |
| Projects | List + detail: GST, received, pending, expenses, profit | A M Acc (projects.view && (create or payments.view)) | A M: `money/screens/ProjectsScreen.jsx`, `ProjectDetailScreen.jsx`; Acc via Me tile — read-only | partial | B4 | RO+CRM |
| Projects | Create/edit project, record receipt, record expense | A M Acc (edit); receipt A Acc; expense A Acc | none | missing | B4 | receipt/expense full; create RO+CRM |
| Payments | Payments list (project / customer-wise) | A Acc | A: `money/screens/PaymentsScreen.jsx` (tile); Acc: Me tile — read-only, period list | partial | B4 | RO+CRM |
| Payments | Record / edit / delete payment | A Acc | none | missing | B4 | record full; edit/delete RO+CRM |
| Claims | Submit claim with receipt, my claims, withdraw | M S E Acc (not A) | M: `expenses/screens/ClaimExpenseScreen.jsx`, `MyExpensesScreen.jsx` (Me tab); S E Acc: `field/screens/QuickClaimScreen.jsx` + MyExpenses | none | — | full |
| Claims | Approve / reject claims | M (team) Acc (all) A | A M: `team/components/TeamClaimsSection.jsx` (Team tab, view_team). **Acc: `money/screens/ExpensesOfficeScreen.jsx` read-only** | partial (Acc) | B4 | full |
| Claims | Mark paid back / company expense | A Acc (record) | none | missing | B4 | full |
| Money | Money In vs Out | A Acc (expenses.view_all + payments.view) | A Acc: `money/screens/MoneyScreen.jsx` | none | — | full (read) |
| Attendance | Check-in / check-out (selfie + GPS) | M S E Acc (header control, not A) | M: `attendance/screens/CaptureScreen.jsx`; S E Acc: `field/screens/FieldCaptureScreen.jsx` | none | — | full |
| Attendance | My attendance / hours history | M S E Acc | all: `me/screens/AttendanceHistoryScreen.jsx` | none | — | full |
| Attendance | Today view with count tabs (Present/Late/Orange/Absent/Leave/Suspicious/Not in) | A only (`attendance/components/DailyAttendanceView.jsx`); M gets Team Attendance table | A M: `office/screens/AttendanceOfficeScreen.jsx` (4 statuses only, read-only) + Team "Today" `team/components/TeamTodaySection.jsx` | partial | B5 | full |
| Attendance | Lates & early: confirm / ignore | A | none | missing | B5 | full |
| Attendance | Monthly sheet (per person calendar) | A | none | missing | B5 | RO+CRM |
| Attendance | Mark / correct attendance | A | none | missing | B5 | full |
| Attendance | Suspicious: genuine / fake | A | none | missing | B5 | full |
| Attendance | Sunday comp-off approval | A | none | missing | B5 | full |
| Attendance | Reset registered phone | A (`user/components/UserActionButtons.jsx`) | none | missing | B5 | full |
| Attendance | Monthly leave+attendance report | A (payroll.run) | none | missing | — | RO+CRM |
| Leave | Apply: paid / unpaid / comp-off / short leave, balance | E via /leave nav; M via Attendance Leave tab. **S Acc: no nav link on web** (route exists) | M: `leave/screens/ApplyLeaveScreen.jsx`, `LeaveScreen.jsx`; S E Acc: `field/screens/FieldLeaveScreen.jsx` (all 4 types) | none | — | full |
| Leave | Approve / decline (team / all) | M (team) A (all) | A M: `office/screens/LeaveApprovalsScreen.jsx` + Team tab `team/components/TeamLeaveSection.jsx` | none | — | full |
| Payroll | Run / review / approve / pay | A Acc (payroll.run) | A only: `office/screens/PayrollScreen.jsx`, `PayrollMonthScreen.jsx` read-only. **Acc: nothing** | partial (A), missing (Acc) | B4 | RO+CRM |
| Payroll | My payslips | E Acc (payroll.view); M S none by default | E Acc: `me/screens/PayslipsScreen.jsx` (FLD Me); M via MeScreen if granted | none | — | full |
| Users | List users (team / all), user detail | A (all), M (team) | none (M sees own team only via Team tab) | missing | B5 | RO+CRM |
| Users | Add/edit with department + work type, resend welcome email, deactivate, reset password, delete | A | none | missing | B5 | add/edit/resend/deactivate full; delete RO+CRM |
| Users | Teams, permissions templates | A (M view team) | none | missing | — | RO+CRM |
| Live map | Live staff map, status counts | A M (location.view_team/all) | A M: `live/components/TeamLiveSection.jsx` (Team tab "Live"), Home glance + admin LiveMapTile | none | — | full |
| Live map | Location history (person's day) | A M | A M: `live/screens/PersonDayScreen.jsx`, `team/screens/TeamMemberDayScreen.jsx` | none | — | full |
| Tracking | Background tracking + disclosure + battery | M S E Acc | `tracking/screens/*`, `tracking/tracking.service.js` | none | B6 | full |
| Tracking | Face match on check-in | not built on web either (photo only) | none (selfie only, `attendance/photo.utils.js`) | missing (both) | B6 | full |
| Reports | Charts (pipeline, conversion, attendance, payroll cost…) | all (sections by permission) | A M: `office/screens/ReportsScreen.jsx` (tile needs leads.view or attendance team) | partial (S/Acc) | B1 | RO+CRM |
| Reports | Excel exports, lead detail report | by permission (`reports/components/ExportForm.jsx`) | none | missing | — | RO+CRM |
| Settings | Language Hindi/English, voice | n/a (web English only) | all: `setup/screens/LanguageScreen.jsx`, `i18n/hi` | none | — | full |
| Settings | Profile view / edit, change password, 2FA setup | all (Settings > Account; E Profile page) | view only: `me/screens/MeScreen.jsx` (M), FieldMe name+role; 2FA only at login (`auth/screens/TwoFactorScreen.jsx`) | partial | B1 | view full; password/2FA RO+CRM |
| Settings | My team (who is on my team) | E (`/team`), M | M: MeScreen team line; FLD none | partial | B5 | full |

## Notes
- **Admin is routed to MGR but has no check-in on web or app (by design); admin's Home is the live-map tile.** Admin gets every WorkShortcuts tile because the app treats admin as "everything".
- **The S role is badly served in the app:** Leads/LeadDetail/AddLead are registered in `EmployeeNavigator` but nothing in the field UI opens them — only a lead push notification does (`push/pushNavigation.js`). No customers list either.
- **Acc is served by Me tiles only** (Projects, Payments, Office expenses, Money In vs Out — all read-only). No payroll, no claim approval, no payment entry in the app.
- **FLD complaint handling is card-only** (MyWork: On the way / Working / Done + photo). No complaint detail, no send-back, no assign — a Service-department assigner on the field app cannot assign.
- **Web inconsistencies found (not app gaps):** accountant has an empty web dashboard (`dashboardConfig.js` has no `accountant` key); S and Acc have no Leave link on web (`MainLayout.jsx` shows Leave only for `employee`; they can still open `/leave` by URL).
- The app's "Lost" label differs from the web's "Not eligible" (web `lead/constants/lead.constants.js` line 25 vs app `sales/sales.utils.js`).
- Admin attendance tools (Today count tabs, lates/early, mark, suspicious, comp-off, reset phone) are all admin-only web features with no app equivalent; the app's AttendanceOfficeScreen is a read-only day list with 4 statuses.

## Biggest gaps per role
- **Admin:** attendance admin actions (lates confirm/ignore, mark, suspicious, comp-off, reset phone); users (add/edit/department/work type/resend/deactivate); AMC; payment/receipt entry; lead assign/edit/convert; KPI cards (money, new leads, open complaints) on Home.
- **Manager:** lead edit/assign/follow-up date/convert; customer add/edit; assign site visits; AMC; project edit; KPI cards on Home; team user list.
- **Sales associate:** no way into Leads from the app's home (push only); no customers list; no lead edit/follow-up/convert; no add/edit customer; no AMC; no KPI home (new leads, follow-ups due, hot leads).
- **Employee:** service detail/subtasks; complaint detail + send-back; "my team" view; otherwise mostly covered (check-in, My Work, visits, survey, leave, claims, payslips).
- **Accountant:** claim approve/reject + mark paid back; record payments/receipts/project expenses; payroll (run/review, even read-only); customers list; a Home with money KPIs (web has none either).


## UPDATE 11 Dec, after the evening summary (READ THIS FIRST)
- Owner answers: late table CONFIRMED (no longer waiting); "Claims" instead of removing Expenses accepted for now (owner checks with Vinay); crons: if Vercel refuses 5 jobs, merge the two new 09:30 reminders into one existing daily job (never drop a reminder).
- **Deploy (STEP 1) and Resend SMTP (STEP 2) still BLOCKED:** only `smtp-key.txt` arrived in D:\Tools\keys; `vercel-token.txt` is not there (also searched Downloads, Desktop, Documents, D:\Tools by name). The SMTP key is kept untouched until it can be set on Vercel, then deleted.
- STEP 3 (app B0–B7) started meanwhile.


**Live right now: still Part 1 only** (backend `dj45qcsx6`, web `bfyc5mc2c`, APK 2.1).
**Nothing from tonight could be deployed:** the Vercel token file `D:\Tools\keys\vercel-token.txt` was never there (checked several times; only the two private files are in that folder). Everything below is finished, tested, committed and pushed to `ui-redesign-2026-12` (head after this entry). It goes live in one deploy as soon as the token file is back.

### Done (ready, NOT live)
- **A:** everyone chooses Paid/Unpaid leave again (server, web, app). The admin sees a new check-in within ~1 min: the web Today view and app office attendance refresh every 60 s while open.
- **P2 Leave rules:** short leave (2 a month, max 2 h, approval); comp-off for a worked Sunday (admin approves on Today view); comp-offs lapse on 31 March; more than 5 days needs a written reason. Payroll and payslip lines added.
- **P3:**
  - Projects tab with GST (one rate, or split 70% @5% + 30% @18%, editable), money received, pending + due reminder, project expenses, profit.
  - Payments by project and by customer (earlier payments kept as they are).
  - Money In vs Out on project money.
  - Expenses tab is now "Claims" (staff claims only).
  - Accountant role.
- **P4:**
  - AMC tab: renewal reminder 30 days before; optional auto cleaning visits, OFF by default.
  - Customer System / System warranty / Commissioning date, with a warranty reminder; Panel warranty hidden (value kept).
  - Complaint Source + New complaint.
- **P5:** "Lost" shown as "Not eligible" (display only); lead detailed report (Excel/PDF); visits for a lead or a customer; site survey form (web).
- **B, app 2.2 (build 13):** everything above in the app.
  - Leave types in both the field and office app.
  - The accountant gets the field app plus money tiles.
  - Read-only Projects.
  - Site survey after a visit (Hindi + English, big buttons, roof photo).
  - Lead visits, complaint source + New complaint.
  - Signed (6e01758e…) and checked: arm64 35,316,498 bytes sha256 f1c651b4…; armv7 27,549,628 bytes sha256 50531ca7…. Copied into `frontend/public/app/` with version.json 2.2/13, so the next web deploy puts it on /app.

**Tests:** backend 66 files / 1487 tests; web every folder green (~1210 tests); app 72 suites / 388 tests; web build OK.
**Data:** 0 writes to existing leads, customers, payments, expenses. Checked per part by reviewing the changed write paths; tests compare old records before and after; no migration scripts were run.

### NOT done
- **Deploy + live view-only check:** blocked on the missing token.
- **App redesign phases "B0–B7":** your "last message" with them (and the exact leave-revert wording) never reached this session. B was built from Part 6 of the 11 Dec brief. Please resend if B0–B7 ask for more.
- **Face check (free ML Kit, flag only):** not started.
- ~~Late table~~ CONFIRMED by Vinay (3 = ½, 4 = 1, 5 = 1½, 6 = 2, then +½ each) — the code already does exactly this (`lateDeductionDays`). Removed from WAITING FOR OWNER.
- **Two notes:**
  - The Vercel project now has 5 daily crons (projects due 09:30 IST, AMC/warranty 09:30 IST, plus the 3 old ones). If Vercel refuses the deploy over the cron count, drop one of the two new ones.
  - Please delete the stray folder `D:\c` if it is still there.

### Next session: exact steps (in this order)
1. Check `D:\Tools\keys\vercel-token.txt` exists, by name only. Rollback targets: web `smartrays-bfyc5mc2c`, backend `smartrays-crm-backend-dj45qcsx6`. Roll both back together.
2. Export:
   - `git archive HEAD backend | tar -x -C /d/Tools/deploy-export-backend` (after `rm -rf` of the old copy), and the same for `frontend` → `/d/Tools/deploy-export-web`;
   - copy the two gitignored APKs from `frontend/public/app/` into the web export and check their sha256 against version.json.
3. Deploy:
   - backend first: `bash v.sh deploy --prod --scope smartrays --yes`;
   - then the web.
4. Run the live view-only smoke check (`D:/Tools/verify/deploy-smoke-part1-2026-12-11.mjs`). Add `/projects`, `/payments`, `/expenses` (now Claims), `/amc` and `/reports/leads` to its page list. Check that /app shows 2.2.
5. Log the new deployment ids, then delete the token file and confirm it is gone.

### Email (Resend SMTP) — RESOLVED, tested locally (11 Dec, night)
- The owner confirmed the domain smartrayssolutions.com is **Verified** in Resend, so the earlier DNS question is closed.
- **No code change is needed.** `email.service.js` reads only SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASSWORD / SMTP_FROM. With port 587 it connects without TLS and then upgrades with STARTTLS automatically; 465 would use TLS from the start.
- **Values to set on the backend Vercel project tomorrow:**
  - SMTP_HOST = `smtp.resend.com`
  - SMTP_PORT = `587`
  - SMTP_USER = `resend`
  - SMTP_PASSWORD = the key in smtp-key.txt (read inside the command only)
  - SMTP_FROM = `Smartrays Solutions <noreply@smartrayssolutions.com>`
  - Then redeploy the backend, because env changes only apply to a new deployment.
- **Local test, with no real email sent:**
  - Setup: a mail catcher on 127.0.0.1:2587 that behaves like Resend (STARTTLS required, AUTH only as user "resend"). The backend ran on the LOCAL database with throwaway keys and without loading any project .env file.
  - All checks passed:
    - The admin creates a user and the welcome email goes out over STARTTLS with AUTH user "resend". The sender is "Smartrays Solutions <noreply@smartrayssolutions.com>". The subject is "Your Smartrays account is ready / आपका Smartrays अकाउंट तैयार है".
    - The welcome link (welcome=1) sets the password, and the user can log in. The same link can't be used twice (400).
    - "Resend welcome email" sends a new link.
    - Forgot password sends the email "Reset your Smartrays CMS password". The link resets the password; the old password gets 401 and the new one logs in.
    - Forgot password for an unknown email answers 200 and sends nothing, so it doesn't reveal which emails have accounts.
  - Scripts are in the session scratchpad (catcher.cjs, run-backend.cjs, flow.cjs). The only data written was one test user, in the LOCAL database.
- Small wording note: the reset email says "Smartrays **CMS**", the same name as on the login page. Left unchanged; tell me if it should say CRM.

### What the owner should check on a phone (after the deploy)
- **Install app 2.2 from /app** (it should offer the update over 2.1).
- **Push with the app CLOSED:** approve a leave or a Sunday comp-off from the web, and the phone should show the notification with the app shut.
- **Check-in:** check in on the phone; the admin's Today view on the web shows it within about a minute without reloading.
- **Leave:** on a field phone, pick Paid, then Short leave (time + hours), then Comp-off. A 6-day request asks for a reason.
- **Site survey:** assign a visit for a lead, mark Arrived, then tap "Fill site survey". Fill it in (try Hybrid and "same as billing"), take the roof photo, save, and open the lead on the web to see it.
- **Accountant:** make a test user with role Accountant. They see Projects / Payments / Payroll on the web and the money tiles in the app, and no Leads or Live map.

## NEW PLAN 11 Dec 15:00 — PROGRESS (A, P2, P3…) — kept current (READ THIS FIRST)

**Deploy status: NOT deployed yet — the Vercel token file is not in D:\Tools\keys (only the two private files are there).** Everything below is committed, tested and pushed to `ui-redesign-2026-12`; it goes live as soon as the token is back. Live is still Part 1: backend `dj45qcsx6`, web `bfyc5mc2c`, APK 2.1. Rollback targets for the next deploy = those two.

Missing from this session: your "last message" (exact leave-revert text and app phases B0–B7) never arrived here, and there is no `wip/part2-leave` branch locally or on GitHub. I did not wait: A = everyone chooses Paid/Unpaid again (10 Dec rule undone); B will be built from Part 6 of the 11 Dec brief. Please resend B0–B7 if they differ.

### A — commit 86ea140 (ready)
- Everyone chooses Paid/Unpaid again (server, web, app). The approval preview stays.
- Himanshu delay: the admin Today view (web) and the app office attendance screen now refresh quietly every 60 s while open, and on return to the tab. Assumption: the check-in itself reached the server; the admin simply was not re-loading. If it happens again, note the time on his phone vs the time shown.

### P2 — Leave rules — commit def4594 (ready)
- Short leave: 2 a month, up to 2 h each, needs approval; no day off written, never deducted; the Today view shows "Short leave from HH:MM for N h".
- Comp-off: a Sunday with a check-in (or marked present) shows **Approve comp-off** on the Today view (admin). Approving adds 1 comp-off and tells the employee. Employees request type "Comp-off"; approval spends the oldest one; deleting the request gives it back.
- 31 March lapse: comp-offs count only inside their April–March year, so they lapse on 31 March without any job or deletion. The balance card says "lapses on 31 Mar YYYY". (The existing 1-paid-day-per-month quota is per month and is unchanged.)
- More than 5 days at one time: the form asks for a written reason (Hindi + English); the admin approves as usual. The reason shows in the lists.
- Payroll table and payslip PDF: late days, early half days, comp-off days and short leaves (only when present, so old payslips look the same).
- App: the app keeps Paid/Unpaid; short leave and comp-off in the app come in B.
- Tests: backend leave/attendance/payroll/services/report 17 files 484 pass; web 11 files 115 pass.
- 0 writes to existing leads, customers, payments, expenses: verified by reading the diff (only leave, comp-off, attendance and payroll code changed; no migration scripts run).

### P3 — Projects, GST, payments, Accountant — commits 44b979f, 040b547 (ready)
- **Projects tab** (web, admin / managers / accountant): cards for ongoing or completed projects, with filters by sales person and project manager. A customer can have many projects. Projects are only made new from here; existing customers and payments are untouched.
- **What a project holds:**
  - customer, name, site, system size, sales person, project manager, status, contract type "One-time";
  - base amount before GST;
  - GST, either one rate (5 / 12 / 18 / 28 or another) or a SPLIT, which defaults to 70% at 5% + 30% at 18% with every number editable, shown with a live breakup;
  - the date the pending money is due.
- **Project page:**
  - total with GST, received, pending (marked Overdue on or after the due date), expenses, and profit = received − expenses;
  - "Add money received" (date, amount, mode) saves a NEW payment linked to the project, so it also shows on the customer;
  - "Add project expense" (date, amount, mode, category, paid to) saves a NEW company expense linked to the project.
- **Payment-due reminder:** a daily cron (`/api/v1/projects/due-reminders/run`, 09:30 IST) notifies the admins, the accountants and the project manager (in-app + push), once per due date.
- **Payments page tabs:**
  - Project-wise cards;
  - Customer-wise cards for ALL customers, where payments made before projects show as "Earlier payments" exactly as before;
  - All payments (the old list);
  - Money In vs Out, moved here from Expenses. It now counts PROJECT money only (payments and expenses linked to a project). Older money is not counted there but is not changed.
- **Expenses tab is now "Claims":** staff expense claims only. Company spending goes inside a project, and the "Record company expense" button is gone. Old company expenses with no project are hidden by a view filter, and no record was changed. Claims stayed because employees use them for fuel and travel money; removing them would have broken that.
- **Accountant role** (new; pick it in Settings → Users):
  - has: Payments, Projects (view / add / edit), project expenses, claims (all, approve), Payroll (view / run), all customers read-only;
  - does not have: leads, location tracking, or user admin.
- **Tests:** backend 66 files, 1487 tests, all pass (full suite after merging P4 and P5). Web project tests 6/6; expense, payment, notification and layout tests pass.

### P4 — AMC, customer system / warranty, complaint source — merged 773f48e (ready)
- **AMC tab:** a list with start and end dates, amount, cleanings per year and cleaning staff; Add / Edit / Renew.
  - Renewal reminder to the admins 30 days before the end (in-app + push, daily cron `/api/v1/amc/reminders/run`).
  - Admin switch "Schedule cleaning visits automatically", OFF by default. When on, cleaning jobs are spread across the year and each cleaner gets a Service a week before, with a push.
- **Customer:** "Panel warranty" is hidden in the form and card; the stored value is untouched and the form never sends it.
  - New optional fields: System (description) and System warranty (years). Commissioning date already existed.
  - The warranty end date is worked out and shown, never stored.
  - The admin is reminded 30 days before it ends.
- **Complaints:** a Source field (Online / Manual / Customer call / Customer filled / Self observed) shows in the list and works as a filter.
  - Public-form complaints get "Customer filled".
  - "New complaint" button for Admin and the Service department.
  - Old complaints show "—" and are not backfilled.

### P5 — Not eligible, lead detailed report, visits, site survey — merged a01d15b (ready)
- "Lost" is SHOWN as "Not eligible" everywhere (filters, board, lists, exports, reports). The stored value stays "lost" and no record is rewritten.
- **Lead detailed report** (Reports → Leads detailed, `/reports/leads`):
  - counts by status and by salesperson;
  - date range, source, status and owner filters;
  - each lead's timeline (created, calls, visits, surveys, notes, follow-ups);
  - Excel (4 sheets) and PDF.
- **Site visits:** can be for an existing customer OR a new lead (switch in Assign visit).
- **Site survey form** (web now; app in B): every field from the brief, in Hindi + English labels, with the Hybrid-only questions, "same as billing", Discom Others and a roof photo. It is saved in its own collection linked to the lead or customer (nothing written into the lead or customer) and can be edited from the lead and customer pages.

**0 writes to existing leads, customers, payments, expenses (P3–P5).** Verified by reviewing the changed write paths in each part's diff:
- P3 only creates NEW payments and expenses tied to a new project; the summary only reads.
- P4's reminders only read customers. The customer edit form only sets fields that are sent and no longer sends panel warranty.
- P5 writes only to the new survey collection and visits.
- Tests compare old records before and after and find them identical. No migration scripts were run.

### B — App 2.2 (build 13) — merges bbb1398, d9ec8a8, version 145f176 (built, not on /app yet)
- **Leave (office and field app):** the type is chosen again: Paid / Unpaid / Comp-off / Short leave, as big tap pictures in Hindi + English.
  - Short leave: one day, a start time, and hours (½, 1, 1½, 2).
  - Comp-off: full days only.
  - More than 5 days asks for a written reason (at least 10 letters) and says the admin must approve.
  - The balance shows comp-offs (+ waiting), "Lapses on 31 Mar", and short leaves X of 2.
  - Managers see the long reason, and the approval sheet names comp-off / short leave correctly.
- **Accountant role:** opens the field app (check-in, leave, Me / payslips). Me has Projects, Payments, Office expenses and Money In vs Out tiles, each shown by permission. Before this an accountant would have got "role not supported".
- **Projects (read-only)** for admin / managers / accountant: project cards and a project page with the GST lines, received, pending (red when overdue), expenses and profit. Entering money stays on the web. A "Payment due" push opens the project.
- **SITE SURVEY in the app:** every field from the brief, labels in English AND Hindi, big choice buttons, the Hybrid-only questions, "same as billing", Discom Others, and a roof photo with the in-app camera. Required fields are checked before sending, and the form is safe to retry (Idempotency-Key).
  - Field staff: after "Arrived" the visit card has "Fill site survey", and finished visits from the last 3 days stay listed with the button.
  - Office: site visit detail, service visit panel, and lead / customer detail (list + open / edit; "New site survey" for admin / managers).
- **Visits for a lead:** the lead's name shows with a "New lead / नया लीड" tag. "Open the lead" never opens a customer page.
- **Complaints:** a source tag on the list and detail. "New complaint" (source required, customer search or a typed name) for admin and the Service department; the field app gets a "New complaint" tile for service staff.
- **Hindi:** all new texts and all new server messages and notifications have Hindi.
- **Tests:** full app suite 72 suites, 388 tests, all pass. The version test had been failing because the in-app version was still 2.0/11 for 2.1; now 2.2/13 everywhere.
- **NOT DONE in B:** the visual redesign phases "B0–B7" from your last message never reached this session, so B was built from Part 6 of the 11 Dec brief (parity + the P2–P5 features + survey). Face check (ML Kit) is not done.


## PART 1 — ATTENDANCE (owner's brief, 11 Dec 2026) — LIVE — REPORT (READ THIS FIRST) — STOPPED, waiting for "next"

**Status:** built and tested; commits 61cad67 (backend), 0a354a9 (web + app), 75a38b5 (APK 2.1, phone-reset fix) on `ui-redesign-2026-12`. main untouched.
**Deploy (11 Dec, ~12:45–13:00 IST, from clean `git archive` exports of 75a38b5):** backend `smartrays-crm-backend-dj45qcsx6` · web `smartrays-bfyc5mc2c` (crm.smartrayssolutions.com) with **APK 2.1 (build 12)** on /app: arm64 35,227,358 bytes sha256 745c2ed0…, armeabi-v7a 27,460,488 bytes; signer 6e01758e…, Firebase id inside, API host smartrays-crm-backend.vercel.app. Copy: `app/dist/Smartrays-2.1.apk`.
**Vercel token:** used only inside commands (masked in output), file DELETED after the web deploy and confirmed gone (the file had arrived as `vercel-token.txt.docx`; it was plain text).

**Data safety:** 0 writes to existing leads, customers, payments, expenses. How verified: `git diff de46854..HEAD` touches no lead, customer, payment or expense file; no added line calls create/update/save/delete on those models; no migration or seed script was added or run. The only live reads were GETs (view-only checks; every non-GET is failed in the browser before it leaves). No live data migration was needed for Part 1: every new field is optional with a safe default, so old records work as they are.

**1. Check-in not showing in the CRM (bug)**
- What the live records show (read only): the only December check-in was "Testing User 2" on 10 Dec, 16:36 IST. It was saved correctly (photo + location). That account was then deactivated and deleted while still checked in, so its shift stayed open forever and the Live Map counted 1 person at work who no longer exists.
- Himanshu Rajput gave location consent in the app on 10 Dec (17:02 IST) but no check-in request from him ever reached the server.
- Fixed: deactivating someone who is checked in now closes their shift (at their last sign of life), and the Live Map / "at work" count ignores removed or inactive people. Tests added for both.
- Not proven: if a real employee saw "checked in" on the phone but nothing reached the server, I need the name and the time to look further (request logs need a Vercel token).

**2. Department and work type**
- Each user now has Department (Projects / Sales / Service / Accounts) and Work type (Office / Field, default Field), set on the user form (new and edit). No users were created or changed.
- WAITING FOR OWNER: set Jyoti → Sales + Office, Himanshu → Accounts + Office, and everyone else's department, in Users → Edit. (I do not write live data.)

**3. Timing**
- Server time only. On time up to 10:00; 10:01–10:05 Orange (reason asked); from 10:06 Red (reason required; admins get a "Late check-in" notification with the reason).
- Web and app (APK 2.1) ask for the reason on the check-in screen after 10:00 and will not check in without it.
- OFFICE staff outside the office circle: flagged, not blocked. FIELD staff: anywhere, photo + location as before.
- WAITING FOR OWNER: set the office location once (Attendance → Today → Office location: latitude, longitude, allowed distance). Until then no "outside office" flag can be raised.

**4. Late deduction (only lates the admin confirms)**
- Attendance → "Lates & early": each late with Confirm / Ignore; per month 0–2 nothing, 3 = ½ day, 4 = 1, 5 = 1½, 6 = 2, each more +½. Payroll uses only confirmed lates and shows the late deduction on its own.
- Confirmed by Vinay (11 Dec): 3 = ½, 4 = 1, 5 = 1½, 6 = 2, +½ each further.

**5. Early check-out**
- Under 8½ worked hours (breaks excluded): the check-out screen asks why; the admin chooses Ignore or Half day. Only "Half day" changes pay.

**6. Automatic 2-day deduction REMOVED**
- A new unapproved absence is now one unpaid day, nothing more. Old marks keep their old flag and still show "2x, old rule" (nothing old rewritten).
- The admin can mark any person/day Present / Half day / Absent / Leave with a note (required); it shows as "Marked by admin" on the day view, the monthly sheet and the downloads, and the employee is told.

**7. Fake check-in detection (flag only, never deducts)** — the "Suspicious" tab with the evidence per flag; the admin marks Genuine or Fake (Fake needs a note):
- Fake GPS: Android's own mock-location mark, sent by APK 2.1.
- Phone clock changed: phone time more than 5 min off the server's; the server's time is always the one kept.
- No movement: FIELD staff staying within 300 m for 60+ minutes after check-in.
- Slow first visit: much longer to the first site than the distance needs (25 km/h + 30 min allowance); the longest stop is shown.
- Location gaps (20+ min with no location), Location switched off, app killed (both show as gaps or switched-off events).
- Impossible jump: over 150 km/h between two points at least 2 km apart.
- Poor location: accuracy worse than 500 m.
- Different phone: one phone per employee (the first one used is kept); a different one is flagged with "possible reinstall" in the text (reinstalling the app gives a new phone id). The admin's "Reset phone" on the user registers the next phone AND clears that person's open "Different phone" flags (kept stored as evidence, no longer shown or counted as Suspicious).
- Shared phone: the same phone checked in someone else in the last 30 days.
- Same photo again: an exact copy of an earlier check-in photo (file fingerprint). A re-taken photo of a photo is not caught.
- Outside office: OFFICE staff only, once the office location is set.
- No late reason / No early reason.
- NOT done: "no face in the photo". Agreed for Part 6: free on-device Google ML Kit face detection; it only flags, never blocks. The server already accepts the count.

**8. Attendance page**
- Admin tabs: Today | Lates & early | Monthly sheet | Leave Requests | Live Map | Location History | Report.
- Today: date and department pickers; count tabs (Everyone, Present, Late, Orange, Absent, On leave, Suspicious, Not checked in); one row per person (in, out, hours, colour, reason, flags) with the admin buttons; on a phone each row is a card.
- Monthly sheet: a calendar per employee, coloured by day, ✎ marked by admin, ⚠ flagged.
- Downloads (Excel and PDF): day, whole month, one employee's month; any of them by department.

**Tests:** backend 1407/1407 (59 files, rerun after the phone-reset fix). App 342/342 (66 suites). Web: every file passes; 145 files, 1163 tests. In one full parallel run 18 files timed out under load, and each passed when rerun alone. That is the same pattern as before.
**Live check (view only, signed-in admin Chrome; every non-GET call failed before leaving the browser):** 27/27 PASS — dashboard, leads, customers, complaints, expenses, live map, payroll, attendance Today, Lates & early, Monthly sheet and User Management (/settings/users) at 1440 and 390; public /complaint at 390 and 1440 (nothing sent); /app at 390: QR decodes to /app, downloads Smartrays.apk 35,227,358 bytes, shows 2.1 (12). (My first run used the wrong address /users for User Management — a 404 in the test itself; rechecked at /settings/users: PASS.) Backend: the new /attendance/settings answers 401 (sign-in needed) instead of 404.
**Rollback (each undoes only this part):**
- Web (back to APK 2.0 and the old attendance page): `npx vercel rollback smartrays-jhhdimylq-smartrays.vercel.app --scope smartrays`
- Backend: `npx vercel rollback smartrays-crm-backend-5u7vhjxnd-smartrays.vercel.app --scope smartrays`
- Roll back BOTH together: the new web page needs the new backend routes. The new attendance fields are optional, so the old backend ignores them; nothing to undo in the data.

**WAITING FOR OWNER (Part 1)**
- Set department + work type for each person (Jyoti and Himanshu Office) — the owner will do this in the live CRM.
- Set the office location (Attendance → Today → Office location) — the owner will do this.
- Late table: CONFIRMED by Vinay on 11 Dec (3 = ½, 4 = 1, 5 = 1½, 6 = 2, +½ each) — matches what is deployed. Done.
- The check-in that did not show: the owner is finding out which employee and when (not blocking).
- Still open from before: the push test, SMTP for the welcome email.
- Next: Part 2 (leave rules) after "next". Part 6 adds the face check.

## UI REDESIGN — OWNER'S DECISIONS 2026-12-10 — RESULTS (branch `ui-redesign-2026-12`, NOT deployed) (READ THIS FIRST)

**Nothing is live.** Commits a6db044, 93b93e0, c190547 are pushed to `ui-redesign-2026-12`. main is untouched (5f6359e).
Nothing was deployed and no live data was touched. All checks ran against the local backend and local database.
**Waiting for the owner's go to merge and deploy (web only, no backend change).**

Approved by owner: 1 (navy sidebar + white top bar), 2 (status colour changes). Built:

- **3 Admin dashboard**, in the owner's order:
  - KPI row;
  - Money In vs Out + Live staff;
  - Complaints + Pending leave;
  - Today's site visits + Expense claims;
  - Leads pipeline + Follow-ups;
  - Services + "Coming up".

  Removed: Payments This Month, Present Today, Hot Leads, Customers Overview, Recently Added Customers.
  - **"Coming up"** is one small card: AMC renewals due in 30 days, and this month's payroll (run, and how many employees).
    Each row keeps its old card's permission and fetch.
  - **Services** shows the five most urgent open items, each with who has it and an overdue tag, with "All services" in the header.
  - **Manager:** same removals. The cards are paired from what a default manager actually sees (no money chart, no complaints card):
    - visits + live staff;
    - claims (wide, so names and dates are not cut off) + Coming up (AMC row only, no payroll per §5);
    - pipeline + follow-ups;
    - services.
  - **Other dashboards:**
    - **Sales associate:** keeps Hot leads, Customers and Recently added customers, restyled to the new card.
    - **Employee:** the "My services" card is restyled.

  Titles are now in sentence case (Pending leave, Leads pipeline, Follow-ups due). No old-style card is left on any dashboard.
  The four old card files are kept but unused (AmcRenewalsDue, AttendancePresentToday, PaymentsThisMonth, PayrollStatus).
- **4 Leave request cards** (admin/manager approval cards on Attendance and Leave Requests): white, with a 4 px orange left edge.
- **5 Phone top bar:** no page title below 640 px, for every role. The page heading just below still shows it.
- **Employee phone pages:**
  - **Leave:** "Request Leave" is the first control, full width. Own requests are cards (dates, status tag, Paid/Unpaid, Half Day,
    reason, decline reason). Download Report is below the list. Team scope and desktop keep the table.
  - **Attendance (My Attendance):** a card per day (date, status, timeline bar, geofence chip, details button). Team and admin views keep the table.
  - **Expenses and Payroll:** already fitted at 390 (Expenses was already cards; Payroll is a list), so they are unchanged.
  - **Services:** each subtask tick is now level with its row's text (measured in the browser). An open subtask list now uses the full card width.
- **Contrast fix found by the check:** the secondary grey ink-500 changed from #667085 to #5b6478. 12 px captions were painting at
  4.25–4.32:1 on phones.

**Checks** (real Chrome, local build, vite preview restarted on the final build):
- **215 pages** (admin/manager/employee × 1440/1280/1024/768/390): 0 sideways scroll, 0 console errors. The employee runs had a
  location granted, as a phone would; without it the only error was the headless "Location ping failed".
- **Contrast** (painted pixels): 1440 has 804 samples with 2 readings under 4.5; 390 has 282 on-screen samples with 3. All are
  measurement limits: single digits ("8", "3") and the two-letter word "by", whose colour is 5.9:1.
  The checker now skips the closed phone drawer, which it used to sample as blank white.
- **Tables that scroll inside their card** (unchanged from before the redesign):
  - Leads at 1440/1280;
  - Customers at 1280;
  - Payments, 10 px over (an empty-table quirk);
  - manager Expenses, 2 px over;
  - employee Leave at 1280 (desktop table).
- **Tests:** full frontend suite, 1123 of 1125 pass in the full run. The 2 that fail are the long Add Customer wizard tests in
  CustomersListPage.test.jsx: they hit the 15 s limit under load (as last session). The file passes alone, 12/12.
  PayrollYearView.test.jsx no longer trips over Ant's animation (`pointer-events: none`) under load.
  Dashboard: 4 new tests for Coming up, 5 for Services, and the dashboard page tests are updated to the new card set.
- **Screenshots** are in `screenshots/ui-redesign/after/` (220). The compare page `ui-redesign-compare.html` was rebuilt and every image is present.

## MORNING SUMMARY — UI REDESIGN OVERNIGHT 2026-12-09 (branch `ui-redesign-2026-12`, NOT deployed) (READ THIS FIRST)

**Nothing is live.** The live site is unchanged. The work is on the branch `ui-redesign-2026-12` (from `backup/full-2026-12-03`),
pushed as a backup branch. main was not pushed, nothing was deployed, no Vercel setting changed, no live data was touched,
and no paid font or library was added. Inter is the free OFL font, self-hosted (one woff2 file, no CDN).

**See it:** open `_advisor/ui-redesign-compare.html`. It shows before | after for every page, all 3 roles, at 1440 / 1280 / 390.
After-only shots are at 1024 and 768 (the brief's before set was 1440/1280/390).
Screenshots: `_advisor/screenshots/ui-redesign/before/` and `after/`.

Commits: 4295bb2 (design system + shell) → 7517fc0 (dashboards, Leads, Customers, Payments, Expenses) → 243ad17 (Attendance,
Live Map, Leave, Payroll, Reports, Settings, Complaints, Services, Visits, Team, Profile) → 6bc2bdf (check fixes) → final commit
(phone top bar, screenshots, compare page, this summary).

### What changed, page by page
- **Everywhere (design system).**
  - One token set: navy (#163b78 = navy-700), the logo green, neutral greys, success/warning/danger/info, spacing, radius,
    shadows and a type scale. It's applied through Ant's ConfigProvider theme plus the Tailwind `@theme`, so Ant components
    inherit it.
  - One status-colour file, `frontend/src/theme/status.js`, covers lead stages, attendance, live staff, complaints, priority,
    leave, expenses, visits, payroll, customers, AMC, follow-ups and contract types.
  - Body font is Inter; page titles keep Montserrat, like the login page.
  - Documented in `.context/design-system.md`.
- **App shell.**
  - Dark navy sidebar grouped as Sales / Customers / Money / Team / Admin (employees get "More"). Clear active bar, icons,
    badges kept. Collapses to icons on desktop, and the choice is remembered.
  - White top bar: section + page title, clock, notifications, settings, profile, sign out.
  - On phones: a proper slide-in drawer with a backdrop.
  - Every page has the same header: title, one-line description, main action on the right.
- **Owner dashboard (admin).**
  - KPI row: Money In this month, Money Out this month (both with % vs last month), New leads this week, Open complaints
    (unassigned called out in red), Staff checked in now / total.
  - Money In vs Out chart for the last 6 months.
  - Live staff counts by status, with a small map → Open live map.
  - Customer complaints: unassigned + visit-date-passed, with one-click **Assign**.
  - Pending leave with one-click **Approve**.
  - Today's site visits with Verified / Not at site.
  - Expense claims to approve, with one-click **Approve**.
  - Leads pipeline bars; follow-ups due (overdue / today).
  - Every card has a loading skeleton, an empty state and an error state with "Try again".
- **Manager dashboard:** the same style, scoped by the server to their team, with team expense claims.
- **Employee dashboard:** My day (checked in since…), My services, My leave (balance + recent requests), My claims.
- **Leads:** header, needs-attention cards, filter bar, table/board in the new style, board cards, detail page header.
- **Customers:** list header and table (status tags from the mapping), the detail page's cards, contacts, contracts, AMC,
  payments and activity.
- **Payments / Expenses:** header with the main action, period filters in one toolbar, totals panel, tables.
  Long "Paid to" and "Customer / project" texts are cut with "…" (full text on hover) so the table fits at 1440 and 1280.
- **Complaints:** list and detail headers; unassigned shown in the danger tone; new loading/empty/error states.
- **Attendance + Live Map:** headers per role; stat tiles; roster/timeline/connectivity colours from the mapping; one filter
  toolbar. Live map and status panel colours come from the mapping (Moving is now the info blue #2e90fa, not the server's
  #1971c2).
- **Leave:** header, stat tiles, approval cards, table.
- **Payroll / Payslip:** headers, pay-run stat tiles (Total net in ₹ lakh format), status from the mapping.
  "Generated" and "Approved / Paid" now show date over time on two lines so the table fits at 1280.
- **Reports:** header, section labels, chart cards; the export button sits bottom-right.
- **Settings:** header with tabs; Users / Teams / Permissions each have a short description and a toolbar;
  user detail page header.
- **Lighter touch:** Services (count pills), Site visits, My team, My profile (two-column form), employee Settings.
- **Fixed on the way:** Payments This Month showed "₹ 608,484" (Western grouping). It is now ₹6,08,484.

### Checks (real Chrome, local server, local demo data)
- **215 pages** (3 roles × 5 widths): sideways page scroll **0**.
  - The only console error: "Location ping failed: GeolocationPositionError". That's headless Chrome having no GPS, the same
    in the before set.
- **Text contrast, measured from painted pixels:** 806 samples, 3 below 4.5:1. All three are single-character cells, where
  the method can't isolate the glyph (payroll "8" in ink-900, service count pills).
  - Fixed along the way: tag text weight 500→600 (12 px tags painted 4.3:1); darker role caption and eyebrow; no faded
    "View" links.
- **Tables:** none scrolls sideways inside its card at 1440 except Leads, which already scrolled before (it is a wide table,
  now about 90 px wider).
  - At 1280, Customers and employee Leave scroll inside the card, as they did before. Actions stay pinned on the right.
- **Tests:** frontend 136 files / 1116 tests pass (final run, 4 workers). Vitest also reports 2 unhandled errors: "message.error is not a function" from AdminAttendanceView.test (already on bda54a5, checked) and a /users/dropdown "Network Error" from a test that reaches for the real server (also in the earlier run; not traced to its test file yet). Lint: no new errors; the setState-in-effect rule hits were there before.
  - Test selectors changed only where markup changed: AttendanceSummaryStats, AttendanceTimeline, AttendanceTimelineBar
    tooltip, ConnectivityGapBar (colour classes), LiveStatusPanel (Moving colour), LeadBoard (card test id),
    CustomerAmcSection (warning instead of amber), PaymentsThisMonth (₹1,500), MainLayout (profile scope), AuthLayout
    (2 font faces).

### No business logic changed — confirmation
- **No backend file changed.** No API call, endpoint, permission check, route guard, store or calculation in an existing
  feature changed. I checked the diff against bda54a5: no `api/`, `hooks/`, store or backend files.
  The domain `constants` files changed only their colour values, which now come from `status.js`.
- **The new dashboard widgets read existing endpoints only.** They add display sums and "% vs last period" in the browser
  (leads, payments, expenses, live-status, leave, visits, complaints).
- **Their one-click Approve / Assign** use the same API calls and the same permission gates as the pages they came from.

### Decisions for you
1. **Colours.** Dark navy sidebar + white top bar (before: navy sidebar under a white logo block + navy top bar). Navy #163b78 is the main colour,
   with the logo green used for "good" states and the sidebar's active bar.
2. **Status colours that changed meaning:**
   - "On leave" is purple everywhere.
   - AMC "expired" is red (was grey).
   - Contract type "Yearly" is teal (was gold; gold now always means "waiting / warning").
   - Live map "Moving" is the design blue (#2e90fa), not the server's colour.
3. **Dashboard contents.** "My day" shows to anyone with `location.view`. Managers get a team expense-claims card. The admin
   dashboard is long (about 17 cards below the KPI row): tell me which to drop or move.
4. **Leave request cards** keep their orange "pending" tint. With 6 waiting it looks heavy on a phone (Attendance, 390 px).
   I can switch them to white cards with an orange left edge.
5. **On phones, staff (not admin) don't see the page title in the top bar.** The attendance pill needs the room, and the
   page header right below repeats it.

### Not finished / known gaps
- Two primary actions stay inside their sections instead of the page header, because their state lives there:
  "Run payroll" and "Request Leave".
- Sticky table headers are on Users, Teams, pay-run and monthly report tables. They are off on the attendance timeline and
  leave table: Ant draws a second `<table>` for them, which breaks the tests' table lookups.
- `components/ui` has no list-safe skeleton yet. Ant's skeleton lines are `<li>`, so list pages use plain grey blocks
  while loading.
- Not checked on a real phone (only Chrome at 390 px). Not checked as a sales associate. Not checked at 1024 px
  side by side with before, because there are no before shots at that width.
- The /users/dropdown unhandled "Network Error" in the test run is not traced to its file yet.
- Already there before the redesign, not fixed: AdminAttendanceView's test logs "message.error is not a function" (the same
  on bda54a5).

### WAITING FOR OWNER
- Your go to merge `ui-redesign-2026-12` and deploy (the web app only; no backend change is needed).
- The decisions above.
- From the tap-only work (section below): the tick still isn't seen after the camera screens; expense / Me screens /
  check-out were not walked on a device; the tap-only backend changes still need your deploy go.

## TAP-ONLY APP FIXES 2026-12-08/09 — RESULTS (NOT deployed)

Code: `8c5e963` on `backup/full-2026-12-03`. App tests 272/272, lint clean. Backend: the new idempotency tests failed
first (15 of 20 before the middleware existed) and now pass 20/20. Full backend run 1343/1344: one twoFactor test
timed out under load and passes alone (35/35).

| # | Item | Result |
|---|---|---|
| 1 | Leave type | The app sends **unpaid**. Checked on the LOCAL server with the web's approve endpoint: the 1-day request (3 Feb 2027, sent unpaid) became **paid** on approval (the free monthly day); the 3-day request (9–11 Feb, sent unpaid) stayed **unpaid**. The server rule is unchanged. The managers' Apply Leave screen also defaults to Unpaid now. |
| 2 | Safe automatic retry | The app sends an `Idempotency-Key` on every expense claim, leave request, check-in/out, job photo, job status and visit arrive/complete. It retries itself after 1.5 s and 4 s (3 tries) on a network error, a 5xx, or "still being processed", then shows "Try again". **Real-server test** (local): a test proxy let the first 3-day leave reach the server (201 Created) and threw the answer away. The retry with the same key got 201 with `Idempotent-Replayed: true`, the **same record id**, and **1 record** in the DB. On the emulator walk every send made exactly one idempotency record. |
| 3 | Green tick after screens that close themselves | **Leave: fixed, seen** (`burst/leave-sent-03.png`). **Check-in, complaint photo, visit photo: still not seen.** The frames right after the server answered show Home / My Work with no tick (`burst/check-in-06…14`, `complaint-done-06…20`, `visit-done-08…24`). Expense and check-out were not walked (see below). Sound, vibration and the spoken line still play. → WAITING FOR OWNER. |
| 4 | Calendars start on Monday | Done for the field Leave calendar (`25-leave-calendar-monday-first.png`) and the managers' calendar; tested. |
| 5 | Expense payment mode | **Cash** is pre-selected; the "paid by" chip on the amount step changes it. Tested in Jest. The expense is now 8 taps (Me → Expense → shutter → category → 3 digits → tick), down from 9, counted from the code. **Not walked on the device.** |
| 6 | Site visit phone | The visit card shows **Phone** (tap to call) when the customer has a number (`21-visit-card-with-call.png`). The server now sends `customer.phone` with a visit. |

**Tap counts** (emulator, 360 dp, font 1.3, Hindi; `_advisor/screenshots/2026-12-08-tap-only-v2/`): setup 15 (unchanged),
check-in 2, complaint with photo 5, site visit with photo 3, leave 5 (1 day: date → Full → reason → tick from the Leave
tile; February needs 2 extra "next month" taps), 3-day leave 5.
Not walked: expense, the Me screens and check-out. The previous session ended mid-walk. On restart, the C: drive was
full (111 MB free), so the emulator crawled and then shut down twice. I freed 3 GB by clearing the npm download
cache (re-downloadable). The emulator still would not stay up.

**Found during the walk:** the leave Send button is disabled while the phone is offline, by design. So a network cut
before the tap cannot cause a lost answer. The retry covers the real case: the phone thinks it is online and the
answer never arrives.

**BACKEND CHANGES THAT NEED A DEPLOY before the new APK's retry is safe (all additive):**
1. New `backend/src/middlewares/idempotency.middleware.js` and `backend/src/modules/idempotency/idempotencyRecord.model.js`.
   New collection `idempotencyrecords`, unique on (user, key), deleted automatically after 7 days.
2. The middleware is added to 9 routes: attendance check-in and check-out, `POST /leave/request`, `POST /expenses/claims`,
   complaint status and photos, visit arrive, photos and complete. Without the `Idempotency-Key` header they behave
   exactly as before.
3. `visit.service.js` `present()` also returns `customer.phone`.
With the OLD server the new APK still works. The header is ignored, so a retry after a lost answer could make a
duplicate, the same risk as today's manual Retry. The phone button stays hidden.

**APKs** (built from `8c5e963`; `Smartrays-1.0.apk` NOT replaced):
| File | Bytes | SHA-256 | API |
|---|---|---|---|
| `app/dist/smartrays-localtest-signed-1.0.apk` | 109775594 | `14d1619a70471ffc4289cb69be2b54ffd683d9c6ef1628b7863a22a494df2395` | 192.168.1.11 (the PC's LAN address changed from .15) |
| `app/dist/smartrays-production-signed-1.0.apk` | 109775622 | `ab538b68fa137a61f3f4a06b56deedabc0f0d28a0b9686ff8b5a868c9c7ffba1` | smartrays-crm-backend.vercel.app |

**Not covered:** the My Work "On the way" and "Working" taps carry no key (not in the brief's list); a repeat of
those only re-sets the same status.

### WAITING FOR OWNER (tap-only)
- The green tick still does not show after the **camera** screens (check-in/out, job photos). The fix (timer started
  when the tick is drawn, camera paused while sending) works on leave but not after the camera closes. Needs a real
  phone, or an emulator on a machine with free C: space, to look into.
- Walk the expense (Cash default), the Me screens and check-out on a phone.
- Your go to deploy the backend changes above, then hand out the production APK.

Nothing deployed, `main` not pushed, live data untouched. All checks ran against the LOCAL server and database only.

## TAP-ONLY APP 2026-12-08 — RESULTS (NOT deployed)

**Tested** on the emulator at 360 px width with the LARGE font, in Hindi, against the LOCAL backend. Every flow
was completed **without the keyboard** (the number pad for the expense amount is the only exception; login is typed
once and is not an employee action). Taps counted from Home (`_advisor/screenshots/2026-12-08-tap-only/taps.json`):
| Flow | Taps |
|---|---|
| First-time setup (language → camera → location all the time → notifications → battery → Start) | 15 |
| Check in (tile → round shutter) | 2 |
| Check out | 2 |
| Leave (date → Full → reason → tick, from the Leave tile) | 5 |
| Finish a customer job with photo (On the way → Working → Done → shutter, from My Work) | 5 |
| Finish a site visit with photo (Working → Done → shutter) | 3 |
| Claim an expense (bill photo → category → payment → 3 digits → tick) | 9 (6 + 3 digits) |

Server checked after the walk: complaint resolved with 1 staff photo, visit verified (arrival 22 m), leave pending,
expense ₹350 pending, check-out recorded. Screenshots of every screen: `_advisor/screenshots/2026-12-08-tap-only/01–44`.

**Fixed during the walk:** "Location all the time" was never shown as done (`1f90fd5`). The setup text was clipped at
large font. The battery step opened a list of every app; it is now Android's one-tap prompt (`90a8081`). The tick was
drawn under the screens; it is now a Modal (`da390dc`). Leave and Expense now scroll to the next picture by
themselves (`7061005`). My Work lists customer jobs first (`ffea586`). The Setup check battery label is shorter
(`aee3644`). The payment grid had a gap (`1374743`). App tests 258/258, lint clean.

**Known gaps:**
- After a screen that closes itself (check-in/out, leave, expense, job photo), the green tick is **not seen**. The
  sound, vibration and spoken line do play. The tick shows normally on screens that stay open.
- Voice notes would need audio storage on the server. Plain office tasks have Done only. Visits have no phone number.
- The expense needs a payment-mode tap because the server requires it. Leave is sent as "paid".
- The phone brand's auto-start setting is confirmed by hand. Android's own dialogs follow the phone's language.
- On the emulator, two uploads failed once with "server not reachable". The one Retry button worked; there is no
  automatic retry, to avoid duplicate claims.

**APKs** (built at `1374743`; `Smartrays-1.0.apk` NOT replaced):
| File | Bytes | SHA-256 | API |
|---|---|---|---|
| `app/dist/smartrays-localtest-signed-1.0.apk` | 109768986 | `854dca9e9db7ab5540c7bc03610e34aae26d2e7a12b814c1dcb7e6fb71d25ade` | 192.168.1.15 |
| `app/dist/smartrays-production-signed-1.0.apk` | 109769014 | `38bab6522caf828ae882d01eb354d27b12717df8512ececda83f0086a0747f69` | smartrays-crm-backend.vercel.app |

Nothing deployed, `main` not pushed, live data untouched.

## DEPLOY 2026-12-08 — RESULTS (your "GO DEPLOY") (READ THIS FIRST)

**Live now (deployed 2026-12-08 ~09:45 IST with the Vercel CLI from a clean `git archive` of `backup/full-2026-12-03`
at `6054292`; `main` not pushed, no Vercel setting changed, no environment variable added or changed):**
| | New deployment | Roll back to (what was live before) |
|---|---|---|
| Backend `smartrays-crm-backend` | `smartrays-crm-backend-n8jhkdc3b` (`dpl_8uLCQLN69tXhvR3WscCBfGCrZWQR`) | `smartrays-crm-backend-g6d7vm0vj-smartrays.vercel.app` (`fe52e79`) |
| Web `smartrays-crm` | `smartrays-31zjhyy0r` (`dpl_51HqbovGjRG4rYzpJTnrf8uJkJTB`) | `smartrays-gq3p1sgdy-smartrays.vercel.app` (`fe52e79`, bundle `index-DgX0HAC0.js`) |

`crm.smartrayssolutions.com` serves the new bundle `index-CuZRX8Li.js`. Nothing was rolled back; nothing broke.
One backend attempt (`nfijpgw8s`) failed at build because it was started from `backend/` while the project's Root
Directory is `backend`. A failed build is never promoted, and live was unchanged (checked). It was redeployed from the
export root, as with the web.

**Checked before deploying:**
- **Receipt photos are private.** They are uploaded to Cloudinary as `type: "authenticated"` in
  `<root>/expenses` through the same `uploadPrivatePhoto` path as complaint and site-visit photos. Attendance photos
  use the same delivery type. Only the public ID is stored, never a URL. Viewers get a signed `private_download_url`
  that expires after 5 minutes (`signedExpenseReceiptUrl`). No public link exists.
- **Expense permissions for existing users.** At start-up, `reconcileRoleTemplate` adds the missing template keys and
  `reconcileUserPermissions` (§7.12c) copies the `expenses` module only to users who have no `expenses` key at all.
  Nothing present is overwritten. Defaults by role:
  | Role | Expense actions |
  |---|---|
  | Admin | everything (admin bypasses permissions) |
  | Manager | view (own), create (claim), view_team, approve (their reports' claims) |
  | Sales associate | view (own), create |
  | Employee | view (own), create |
  | Customer | none |
  Company expenses (`record`), everyone's (`view_all`) and Money In vs Out stay admin-only.

**Backend checks after deploy:** `/health` 200. All three crons still answer "configured" (401 "Invalid or missing
token" without the secret, not 503). No authorised cron call was sent. `/api/v1/expenses/claims` exists (401 without
a session; before the deploy it was 404).

**Smoke tests on `crm.smartrayssolutions.com`:** your signed-in admin window, view only. A script blocked every
non-GET call; none was attempted.
| Check | Result |
|---|---|
| Every admin page (21) at 1280 and 390, 42 loads | PASS: no errors, no failed API calls, no sideways scroll, no "coming soon" |
| Dashboard 1280 / 390 | PASS |
| Leads toolbar at 1024 | PASS: New Lead right edge 969/1024, Import/Export 846 |
| Leads toolbar at 1280 | PASS: New Lead right edge 1225/1280, Import/Export 1102 |
| Lead detail at 390 | PASS: one item per row, no narrow value cells, no word broken mid-letter |
| "Assign a site visit" map 1280 / 390 | PASS: 100% of the map covered by loaded tiles (was one tile + grey), then Cancel |
| `/expenses` 1280 / 390 | PASS: opens, no sideways scroll |
| Money In vs Out 1280 / 390 | PASS: Money In ₹33,30,052, Money Out ₹0 (no expenses on live yet), no clipped cards |
| Employee's Payroll page | NOT RUN LIVE: no live employee login. The live bundle contains the new "My payslips" page; the employee flow passed locally overnight |

Screenshots: `_advisor/screenshots/deploy-2026-12-08/` (`walk/` and `smoke/`).
Script: `D:\Tools\verify\deploy-smoke-2026-12-08.mjs`.

**APK:** no `app/` change between the overnight production build (`967dc48`) and the deployed commit, so no rebuild.
- Live API host inside it (BuildConfig in the dex): `https://smartrays-crm-backend.vercel.app/api/v1`.
- Same signing key as the APK already handed out: SHA-1 `6e01758e0492a186cfdf13f5c262fa733a6d454f`. It installs as an update.
- `app/dist/Smartrays-1.0.apk` was replaced with it.
  - Size: 109,557,614 bytes (104.5 MB).
  - SHA-256: `b8c202b5bf5ab817b341e783209a32850fc8c8c188bdbb0afeb89b2d7b1fe68b`.
  - Previous file: `d842b547…`.

**PR #1** (`backup/full-2026-12-03` → `main`) picks up the new commits with this push. It is not merged.

**Still waiting for you:** the live walkthrough as manager and employee (2FA code, employee login), the travel-km check,
Firebase and a real-phone test, and merging PR #1.

## MORNING SUMMARY — OVERNIGHT 2026-12-07 → 12-08

Everything below is on the backup branch `backup/full-2026-12-03` (pushed after each item). **Nothing new was deployed,
`main` was not pushed, and no record on the live database was created or changed.** The live check was view only:
a script blocked every write call.

### 1. Built: Expenses (needs your "go deploy" to reach live)
- **Staff claim from the app.** Me → My expenses → Claim an expense. They enter amount, what for (Material,
  Fuel/Travel, Labour, Salary advance, Office, Tools, Other), how they paid, who they paid, the date, and optionally the
  customer and notes. The receipt photo is taken with the in-app camera and is required. They can also claim on the web.
- **Approval.** The person's manager (Team → Claims in the app, or Expenses on the web) or an admin approves, or rejects
  with a reason. A manager can't approve their own claim. The admin marks approved claims "paid back". Everyone involved
  gets a notification at each step.
- **The owner's records.** The admin records company expenses (paid directly, no claim). The employee record shows that
  person's approved claims. **Payroll is unchanged.**
- **Money In vs Out** (Expenses → Money In vs Out): payments recorded against approved expenses, by month, by category,
  by customer and by project.
- **Exports.** PDF and Excel through the existing report service, from the Expenses page and the Reports page.
- **Permissions.** Expenses uses the existing permission system: view / team / all / create / approve / record / delete.
  Managers get team + approve by default; staff get view + create.
- **Verified:**
  - backend tests 1323/1323, app tests 230/230, web expense tests;
  - local Chrome at 1280 and 390: employee claims with a receipt → manager approves → admin pays back → Money In vs
    Out → export → employee record: 6/6 PASS;
  - test APK on the emulator: claim with a receipt photo from the in-app camera → manager approves in Team → Claims →
    employee sees "Approved": PASS.
- Commits: backend `258e218`, web `fd2c2e2`, app `f248ae3`, demo seed `a235044`, Reports page `9fabf4c`.

### 2. Bugs found and fixed tonight (each its own commit, each with a test that failed first)
| # | Bug | Where | Commit |
|---|---|---|---|
| 1 | "Assign a site visit" map: one tile, rest grey (**also on live**) | web, 1280 + 390 | `1a7152e` |
| 2 | Money In vs Out showed "₹-5,72,477"; at 390 the Net column was cut off | web (new) | in `fd2c2e2` |
| 3 | Leads: New Lead and Import/Export pushed off-screen at 1024 and 1280 (**also on live**) | web | `ec58bcc` |
| 4 | Lead detail on a phone broke words mid-letter ("Res-ide-nti-al", phone number) (**also on live**) | web 390 | `bf03f62` |
| 5 | Reports page had no Expenses or Money In vs Out | web | `9fabf4c` |
| 6 | Top bar on a phone, when checked in: date wrapped onto 3 lines and was cut off (**also on live**) | web 390 | `e9ca2cd` |
| 7 | Staff opening Payroll saw "This page is coming soon"; payslip links too (**also on live**). Now "My payslips" with PDF | web | `f511811` |
| 8 | Employee record's Payroll History linked a month still under review (server refuses its payslip) (**also on live**) | web | `1a3bd4f` |
| 9 | App site visit: a dropped connection showed the raw "Network Error" | app | `967dc48` |

### 3. What was checked end to end (local, real Chrome at 1280 and 390, and the test APK on the emulator)
All PASS after the fixes above:
- **Leads:** add with a follow-up → log a call → board → convert (contract amount) → customer listed.
- **Customers:** add, contact, AMC contract, payment, complaint share link.
- **Money:** payment → expense → Money In vs Out; every report export (Leads, Customers, Attendance, Leave, Travel,
  Payroll, Expenses, Money In vs Out; Excel and PDF).
- **Employees:**
  - web check-in → break → resume → check-out with camera and location;
  - live map, location history and visit route (all map tiles load);
  - leave apply ×2 → manager approves one, declines one → employee sees both, with the bell;
  - payroll run → review → finalise → payslip PDF (admin and the employee's own);
  - app: check-out → check-in with live photo and GPS; tracking reports once the phone moves;
  - app site visit: refused 3 km away → Arrived at the site → site photo → Done;
  - app leave → manager approves in Team → employee sees Approved.
- **Complaints:** public form matched and unmatched → admin assigns → technician On the way → Working (photo) →
  Resolved → customer status page updates; New requirement → lead; technician sends back with a reason.
- **Services** with subtasks, notifications, settings (new user, team, permissions).
- **Every page** for admin (27 pages), manager and employee (16 each), at 1280 and 390: no errors, no sideways scroll.

### 4. Live site check (crm.smartrayssolutions.com, your signed-in Chrome, VIEW ONLY)
- **Coverage:** 21 admin pages at 1280 and 390, 42 page loads.
- **Result:** no console errors, no failed API calls, no sideways scroll, no write attempted. Screenshots:
  `_advisor/screenshots/2026-12-07-overnight/live/`.
- **Expected differences until "go deploy":**
  - `/expenses` is a 404 (Expenses is not deployed yet);
  - bugs 1, 3, 4, 6, 7 and 8 above are still live.

### 5. APKs (built from the backup branch, app code at `967dc48`)
- Test build (talks to this PC, 192.168.1.15:5000): `app/dist/smartrays-localtest-signed-1.0.apk`, 109,557,590 bytes, SHA-256 `bb9bba879e8397d1191c1aab764fdaeffa8d1d407727139cc29d795131892b5a` (installed on the emulator: signs in, My expenses opens)
- Production build (talks to the live backend): `app/dist/smartrays-production-signed-1.0.apk`, 109,557,614 bytes, SHA-256 `b8c202b5bf5ab817b341e783209a32850fc8c8c188bdbb0afeb89b2d7b1fe68b` (build confirmed the live API host inside)
  - It has Expenses. Expense screens stay hidden until the live backend has Expenses (after "go deploy").
- The build that matches what is live today is unchanged: `app/dist/Smartrays-1.0.apk`
  (SHA-256 `d842b5471417d1579b3a0405879f66e239a070d96cdf28e8b53c9121d12b7288`).

### 6. Needs your "go deploy"
Backend + web from `backup/full-2026-12-03` (HEAD at the time of the summary): Expenses, and fixes 1–8.
- After the backend deploy, existing accounts get the Expenses grants automatically at start-up (same mechanism as
  before).
- No new environment variables are needed. Receipts use the existing Cloudinary settings, in a private "expenses"
  folder.
- Then share the new production APK (section 5).

### 7. SUGGESTED FEATURES (thinking as Vinay; not built, your call)
1. **Pay back in one go:** a weekly "pay back all approved claims" list per person, with one UPI or bank reference.
2. **GST on expenses:** GST amount and the vendor's GSTIN on material bills, so input credit can be claimed and
   exported for the accountant.
3. **Budget vs actual per project:** set the expected material, labour and travel cost when a project is won, and see
   the margin live as expenses come in.
4. **Vendor list:** pick "Paid to" from saved suppliers (with GSTIN, phone, UPI), with spend per vendor.
5. **Recurring expenses:** rent, internet, vehicle EMI added every month automatically.
6. **Cash book / petty cash:** cash given to a site supervisor, spent against claims, with the balance left.
7. **Fuel claims from travel logs:** suggest the amount from the day's tracked km × a rate per km.
8. **Profit per customer:** contract value − expenses − service visits, on the customer page.

### 8. WAITING FOR OWNER
- **Live walkthrough as admin, manager and employee with the production APK:** the admin and manager logins need your
  2FA code, and I have no employee login for live.
- **Travel-km check on live:** there was no location data on live in the last 45 days.
- **Firebase / push on a real phone, and a real-phone test of the APK** (only the emulator was used).
- **Merge PR #1 into `main`:** https://github.com/Tous-India/smartrays-crm/pull/1 (not merged; your call).
- **"go deploy"** for section 6.

### Notes
- `UserManagementPage.test.jsx` sometimes times out under heavy machine load (emulator, several Chromes); it passes
  27/27 with a 20 s timeout. Not a product bug.
- On the emulator, location tracking shows "waiting for the first fix" until the location changes. That is the
  emulator standing still, not a bug: after moving it, the app showed "last fix 0h 00m ago".
- Verification scripts are in `D:\Tools\verify` (lead-flow, reports-expenses, checkin-web, payslip-staff, app-expense,
  app-leave-flow, live-walk). Local screenshots: `_advisor/screenshots/2026-12-07-overnight/`.

## DEPLOY 2026-12-07 — RESULTS (your "GO DEPLOY")

**Live now (deployed 2026-12-07 with the Vercel CLI from `backup/full-2026-12-03`; `main` not pushed):**
| | Deployment | Commit | Roll back to |
|---|---|---|---|
| Backend `smartrays-crm-backend` | `smartrays-crm-backend-g6d7vm0vj` | `fe52e79` (clean `git archive` export) | `smartrays-crm-backend-71ty484k5-smartrays.vercel.app` |
| Web `smartrays-crm` | `smartrays-gq3p1sgdy` (`dpl_CJJXh7v1cjJcvBM3nAJBFHxDeeQu`) | `fe52e79` | `smartrays-96xccyx3d-smartrays.vercel.app` (21 Sep; Vercel recorded no git SHA for it) |

`crm.smartrayssolutions.com` points at the NEW web deployment (it serves the new bundle `index-DgX0HAC0.js`).
Nothing was rolled back; nothing broke.

**Before the deploy (names only, values never shown):** backend Production has all 19 required variables, and
also `CRON_SECRET` (added at your GO, random, never printed or written anywhere) and `VAPID_PUBLIC_KEY`. Web Production
has `VITE_API_BASE_URL` and `VITE_VAPID_PUBLIC_KEY` (copied from the backend at your GO; a script compared the two values
without showing them: they match). `ATTENDANCE_CLEANUP_TOKEN` left unset: `CRON_SECRET` alone authorises all three
crons. The crons in `vercel.json` are daily only (02:30, 17:30, 03:30 UTC).

**Crons:** I confirmed "configured" only. A request without the secret gets 401 "Invalid or missing token", not 503
"not configured". I did NOT send an authorised request, because each cron changes live data.

**Smoke tests on `crm.smartrayssolutions.com` (view only; a script blocked every write call):**
| Check | 1280 | 390 |
|---|---|---|
| Login page, logged out | PASS | PASS |
| Forgot password, logged out (opens and stays) | PASS | PASS |
| Admin dashboard (your signed-in window) | PASS, no errors | PASS, no errors |
| Live map | PASS: correct empty state "No one is currently checked in" | PASS |
| OpenStreetMap tiles (in "Assign a site visit", then Cancel) | PASS, OSM credit shown | PASS |
| Location history | no data in the last 45 days | — |

**Bug found live (not fixed on live):** in "Assign a site visit", the map draws one tile and the rest is grey, at
1280 and 390. The map measures itself while the modal is still opening. The fix goes on the backup branch tonight;
it needs your "go deploy" to reach live.

**Production APK on the emulator (view only):**
- Built from the deployed code: there is no `app/` change between the APK's commit and `fe52e79`.
- Talks to the live host (`smartrays-crm-backend.vercel.app`, found inside the APK).
- Signer SHA-1 `6e01758e0492a186cfdf13f5c262fa733a6d454f`.
- Steps: test build uninstalled, production installed, Metro stopped, visible emulator.
- Splash and login: PASS.
- "Forgot password?" opens `crm.smartrayssolutions.com/forgot-password` in Chrome: PASS.
- Screenshots: `_advisor/screenshots/final-apk/`.
- **Admin, manager and employee walkthrough on live: SKIPPED.**
  - The live admin and manager logins ask for a 2FA code, which only you have.
  - There is no live employee login I may use.
  - I didn't try any password, to avoid lockouts and writes. See WAITING FOR OWNER.

**Final APK:** `app/dist/Smartrays-1.0.apk`, a copy of the production build.
- Size: 109,531,434 bytes (104.5 MB).
- SHA-256: `d842b5471417d1579b3a0405879f66e239a070d96cdf28e8b53c9121d12b7288`

**Screenshots:** `_advisor/screenshots/deploy-2026-12-07/`, in three folders:
- `1-backend-new-web-old/`: after the backend deploy, before the web deploy.
- `backend-new-web-old/`: the logged-out pages at that same point.
- `2-new-web/`: on the production domain after the web deploy.

## SUMMARY — OWNER'S DECISIONS 2026-12-07, BUILT (READ THIS FIRST)

**Verdict: READY to deploy. Stopped, waiting for your "go deploy".** Nothing was deployed, no Vercel setting was
touched, `main` was not pushed. Everything is on `backup/full-2026-12-03` (pushed). The production database was
read **once, read-only** (counts only) for the travel-km check you asked for. A second, wider read-only count was
refused by this machine's permission check, so it was not run.

**Built (one commit each; each test failed before its fix):**
| Your item | What changed | Commit |
|---|---|---|
| 2. Attendance day | The day is the India (Asia/Kolkata) day. A 00:00–05:30 IST check-in counts on that same India day on the UTC server. The stored date keeps its form, so old records still match. No other rule changed. Tests run the app with the clock on UTC. | `2b26f44` |
| 3. Duplicate leave | A request overlapping the same person's pending or approved request is refused (409) with a message naming the days, e.g. "You already have a pending or approved leave request covering 10 Dec 2026. Pick days that are not already requested." A declined request frees its days. Admin on-behalf requests are covered too. | `825cf7c` |
| 9. Manager's Leave tab | Opens on Team | `86eb50e` |
| low | App leave statuses in plain words ("Declined", "Paid"), also on the manager's team list and member day. The web row tag said "Rejected"; it now says "Declined" too. | `a26a054` |
| low | Employee typing `/leads` sees "Not authorized", and no leads API call is made | `6a28e81` |
| low | Public form: the missing field (company, or any other) is outlined red, with the message under it and the cursor in it | `0f7cee0` |
| low | Customer detail dev console warning gone. It came from two cards; Chrome confirmed the second. | `70d00da`, `5536cb4` |
| low | Attendance on a phone: every section is a visible button, none behind "…" | `2b85af7` |
| low | Date-and-time pickers on a phone: the time sits under the calendar and the panel opens fully on screen. This covers payments, lead follow-ups and log call. | `6fcae97`, `d3b4fd8` |

**Two judgment calls, please check:**
- A **half day counts as covering its day**, so a second half day on the same day is refused too. Two half-day
  quota tests that requested the same day twice now use separate days.
- Found while building item 3: the web leave page had **no error handling on submit**. Any refusal (this one, or
  the existing paid-leave limits) showed nothing and left the form open. It now shows the server's message.
  Fixed in the same commit.

**4. Travel km on the live server: NOT proven.** I kept the key as you said. The live database has **0 automatic
travel logs ever** and **no check-outs in the last 28 days**; the last check-out was 19 Sep 2026. So no record
shows whether Google answers with this key. If Google refuses, the check-out still works and the log is silently
skipped, which matches "0 logs" just as well as "nobody checked out". To settle it after the deploy, check in and
out at two different places and look for a travel log with km. Calling Google now would use the paid key, so I
didn't.

**Tests (final, 2026-12-07 ~16:20):** backend **1291/1291**, app **219/219**, web 1027/1034. The 7 web failures
are load timeouts in the full parallel run (5 known `UserManagementPage`, 1 `PermissionManagementPage`, 1
`CustomersListPage`); all three files pass alone, 63/63. Real Chrome at 1280/390: **8/8** checks pass
(`D:\Tools\verify\round-2026-12-07.mjs`). Also noticed, not fixed: three web test files print "unhandled error"
lines from their own incomplete mocks (AdminAttendanceView, AttendanceRowAction, SettingsPage). It's test noise,
already there before today; the tests pass.

**APKs (rebuilt 16:36 / 16:39, signed with the upload key SHA-1 6E:01:…:4F, host and new code checked inside):**
- PRODUCTION: `app/dist/smartrays-production-signed-1.0.apk` → `smartrays-crm-backend.vercel.app`
- TEST: `app/dist/smartrays-localtest-signed-1.0.apk` → `http://192.168.1.15:5000`. The laptop's Wi-Fi address
  changed from `.22` to `.15`.

**WAITING FOR OWNER:**
1. **"go deploy"** (order in the readiness report; step 1 now includes the travel-km check).
2. After the deploy is confirmed working, I open the PR `backup/full-2026-12-03` → `main` (your decision; not
   before).
3. Still open from before: Firebase (can follow the deploy), moving the upload-key password file out of
   `D:\Tools\keys`, a real phone test with the test APK.

**Screenshots:** `_advisor/screenshots/2026-12-07/` (`before-picker/` shows the cut-off picker). Readiness report:
`_advisor/deploy-readiness-2026-10-26.md` (updated).

## FINAL SUMMARY — OVERNIGHT 2026-12-03 → 12-04

**Verdict: READY to deploy when you say go, with the items under "WAITING FOR OWNER" decided first
or knowingly left for later.** Nothing was deployed, no Vercel setting was touched, the production database was
never connected, main was not pushed. Everything is on `backup/full-2026-12-03` (pushed).

Why READY: every item in the brief was done and tested. The web was tested in real Chrome, all 3 roles at
1280 and 390 px; the app on the emulator from a signed release APK. All 7 bugs found were fixed, each with a test
that failed first. Tests: backend **1280/1280**, app **218/218**, web 1019/1024 (only the known
`UserManagementPage` load timeouts; the file passes alone 27/27). No blocker was found. The open points below are
rules or settings that need your decision, not broken features.

**Bugs found (all FIXED):**
| # | Where | Bug | Severity | Commit |
|---|---|---|---|---|
| W4 | web + push | Leave notices named the day BEFORE the one requested (UTC vs India) | medium | `82d0f4f` |
| W3 | web | Leave form re-opened with the previous request's dates; the next request was refused with only a passing toast | medium | `bbd9a35` |
| A1 | app | "What the office sees" stayed "Offline — No internet … Open Wi-Fi settings" after the locations had uploaded | medium | `6000dc8` |
| A2 | app | No OpenStreetMap credit visible on the phone map (tile-policy requirement) | medium | `4472fd0` |
| W2 | backend | Forgot password revealed which emails have accounts when the email failed | low–medium (security) | `d0e3059` |
| W1 | web | Typing `/settings` showed a 404 | low | `c0d05d1` |
| W5 | web | 13 forms threw an uncaught console error when OK was pressed with a field missing | low | `977cbef` |

**Found, NOT fixed (low; suggestions):** the manager's Leave tab opens on "Own" while team requests wait under
"Team"; at 390 px the Attendance tabs hide behind "…" and the payment date-time picker is wider than the screen;
an employee typing `/leads` sees an empty table instead of "no access"; the empty company field on the public form
isn't highlighted; app leave statuses show raw words ("rejected"); a development-only console warning on
customer detail. Details: items 2 and 3 below.

**APKs (rebuilt ~20:05 after every fix, signed with the upload key, host checked inside each):**
- PRODUCTION: `app/dist/smartrays-production-signed-1.0.apk` → `smartrays-crm-backend.vercel.app` (HTTPS). Needs
  the backend deployed first.
- TEST: `app/dist/smartrays-localtest-signed-1.0.apk` → this laptop at `http://192.168.1.22:5000`. The laptop's
  Wi-Fi address changed from `.10` tonight; if it changes again, the test APK must be rebuilt.

**WAITING FOR OWNER:**
1. **Deploy go** (backend → web → hand out the APK; order in the readiness report).
2. **Attendance day on a UTC server.** A check-in between 00:00 and 05:30 IST would count on the previous day.
   Attendance rule → your call (fix in code, India time).
3. **The same leave day can be requested several times while pending.** Leave rule → your call.
4. **Backend `GOOGLE_MAPS_API_KEY`** (Distance Matrix: travel kilometres, not maps): keep or remove.
5. **Firebase** (push): can follow the deploy.
6. **Move the upload-key password file** out of `D:\Tools\keys`.
7. **Real phone test** with the test APK on the same Wi-Fi.
8. **How to bring the branch into `main`** (merge / PR); main was not pushed.
9. Optional: the manager's Leave tab opening on "Team" (a UX choice).

**Local test data changed tonight (local DB only; `npm run seed:demo -- --reset` restores it):** November payroll
approved (to test payslips), test leads/customers/users/teams/leave/complaints named "Overnight …", complaint 1007
resolved, the Verma Villa visit completed, the public-form rate-limit counter cleared once.

**Screenshots:** `_advisor/screenshots/overnight-2026-12-03/` — `web-walk/`, `web-maps/`, `actions/`, `flows/`
(+ `flows/complaints/`), `app/` (+ `app/complaints/`). Readiness report: `_advisor/deploy-readiness-2026-10-26.md`.

## MONDAY 2026-10-26 — READ THIS FIRST

**Install on the phone:** `D:Projectssmart-rays-crmappdistsmartrays-localtest-signed-1.0.apk`
(66 MB, release build, R8 on, signed with the NEW upload key). It talks to THIS laptop's backend at
http://192.168.1.10:5000 (the laptop's Wi-Fi address changed from .8 to .10 over the weekend — if it changes
again, edit app/.env.localtest and re-run `scripts/build-release.sh localtest`). Phone on the same Wi-Fi,
backend running. Production build: `appdistsmartrays-production-signed-1.0.apk` (live backend, HTTPS only).

**New upload key (owner's go, 2026-10-26):** the old key could not be found, so a NEW one was created —
`D:Toolskeyssmartrays-upload.jks` (outside the repo), alias `smartrays-upload`, valid to 2054;
the four SMARTRAYS_UPLOAD_* properties are in `D:Toolsgradle-homegradle.properties`; the password is in
`D:ToolskeysPASSWORD-MOVE-THIS.txt` — move it AND a copy of the .jks to a safe place, then delete the
text file. Upload key SHA-1 `6E:01:75:8E:04:92:A1:86:CF:DF:13:F5:C2:62:FA:73:3A:6D:45:4F`, SHA-256
`59:CE:86:E0:9C:B1:5A:27:B7:E6:A9:63:1C:EE:27:F5:AB:BD:B0:8E:40:6D:DB:FD:AF:EA:C6:B2:C7:69:21:52`.
Both APKs verified with apksigner. Old debug-key APKs deleted. A phone that has a debug-key build must
UNINSTALL it first (different signature).

**Works — and how it was tested** (emulator, release APK with Metro stopped, local backend; web in Chrome):
- Login (employee, sales associate, manager, admin); new app icon.
- Check-in / check-out with live photo + GPS; "Checked in at 6:23 PM · working 2h 24m".
- Background tracking: screen off, app swiped away, reboot, app UPDATE (fixed Friday), offline queue.
- Live status: phone sends battery/charging/network/location-on; GPS off → manager sees "Location off" in
  seconds; employee sees "What the office sees" + fix-it button; Team → Live (counts, list problems
  first, person's day timeline); "Today at a glance" + "Open live map" on Home; web Live Map + dashboard
  "Live staff".
- Notifications list + bell in the app (manager's "no signal" alerts visible without push).
- Attendance calendar + month summary (now counting DAYS — see below); complaints; leave; services.
- Suites: backend 1265/1265, app 212/212, web 1016 (1 known flaky file under full load, passes alone).

**Doesn't work yet:**
- Maps: "Map not configured" everywhere until the Google keys exist (lists/counts still work).
- Push notifications: need Firebase files.
- The live backend doesn't have this work yet (not deployed — your go); the production APK needs it.
- Real-phone test: not done (waiting for "phone ready").

**Today's answers (owner's Monday message):**
1. Backup — all commits on `backup/full-2026-10-23` (local HEAD = remote); main untouched.
2. 0.37 h shift — CAUSE: the server subtracts "silent" windows >10 min (gross − connectivity gaps).
   Deepak's phone sent nothing 18:44–20:47 IST because I had signed him out on the emulator to test as
   other users (last ping 18:43:59, next 20:47:28). Rule worked as written; not an emulator pause.
   LATENT ISSUE FOUND: gaps are measured from heartbeats, and the app heartbeats only after an upload —
   so a technician in a no-signal area whose phone keeps CAPTURING fixes still loses that time.
   PROPOSED (not done, needs your yes): when a gap closes, keep only the parts with no captured fix
   (fixes uploaded late still prove presence); and warn before signing out during an open shift.
3. Count DAYS — done on web + app (`0560d51`, `79dc81e`). Deepak, October: BEFORE 22 present, 100 %
   → AFTER 19 present, 1 on leave, 86.4 % (19 of 22 working days). 23 Oct had 4 records.

**WAITING FOR OWNER** (full list at the bottom of this log): Firebase files · move the key password ·
Google Maps keys (Android + browser) · your yes on the gap fix (2 above) · "phone ready" · deploy go.

## Instruction #1 — Overnight build brief
Started: 2026-10-22 17:40 IST
Status: done 2026-10-22 19:55 IST — see FINAL REPORT at the end of this section (device testing blocked)

### Progress
- 17:35 Stopped the local backend: it was still connected to the PRODUCTION cluster from the
  earlier "run it locally" request. Nothing connects to production from here on.
- 17:38 `backend/.env.local` now points `MONGODB_URI` at `mongodb://127.0.0.1:27017/smartrays_dev`
  (one key edited in place; no values displayed). `backend/.env` still holds the Vercel pull and
  is overridden by `.env.local`; the startup guard below makes a fallback to it impossible.
- 17:40 Machine check: no Docker; not an administrator; 7.7 GB RAM; Windows Hypervisor Platform
  not active (HypervisorPresent=False) — see "Blocked" for what this means for the emulator.

### Phase 1 — Local database: DONE (18:00)
- **Local MongoDB 8.0.17** (Community Server zip, checksum verified, no installer/admin needed) at
  `D:\Tools\mongodb`, data in `D:\Tools\mongodb-data`, bound to 127.0.0.1:27017 only.
  It runs as a background process of this session; to start it yourself:
  `D:\Tools\mongodb\bin\mongod.exe --dbpath D:\Tools\mongodb-data --bind_ip 127.0.0.1 --port 27017`
- **Startup guard** `4b2eae4`: outside production, `connectDatabase()` refuses any non-localhost
  `MONGODB_URI` unless `ALLOW_REMOTE_DB=true`. Covers server, Vercel entry and every script.
  20 tests, all failing before the guard existed; end-to-end check refuses in 1 ms, before any
  connection attempt. Error message never contains the URI.
- **Seed** `ae71fab`: `npm run seed:demo -- --reset` — 9 fake accounts (admin Arjun Mehra;
  managers Neha Arora / Sandeep Rana; 3 field employees each), 2 teams, 21 leads (3 per stage),
  8 Delhi NCR customers with contacts, contracts, owner + project manager, 13 payments,
  10 services with subtasks, 6 leave requests (approved / pending / rejected / half day),
  198 attendance days + 21,486 pings over 30 days; 3 people on shift now. Password `Demo@1234`
  for all, emails `@demo.smartrays.test`. Refuses non-local databases even with ALLOW_REMOTE_DB.
- Verified in real Chrome (Playwright driving the installed Chrome): demo admin signs in;
  dashboard and attendance render at 1280 and 390 with no console errors and no sideways scroll.

### Test-suite fixes found on the way (18:10)
- `cf46312` Backend tests read the developer's `.env.local` (dotenv `override: true` ran under
  Vitest): 11 lead-intake tests failed here, and test runs loaded real keys. Now hermetic.
- `46496fd` Frontend push tests read `VITE_VAPID_PUBLIC_KEY` from the local env; now stub their own.
- Baseline before any of my changes: backend 1150/1161 (the 11 above). After: backend **1191/1191**.

### Phase 5 — project stages design: DONE (18:05, `13e153d`)
`.context/project-stages-plan.md` — design only. Its §9 holds **15 questions for you**
(payment split, subsidy pricing, DISCOM paperwork owner, PM Surya Ghar filing, WhatsApp budget, …).

### Phase 2 — Customer complaint link: web + backend DONE and verified (18:30); app next
**Reused** from the Tickets backend: the Ticket model (customer, assignee, status, history,
comments), `PATCH /tickets/:id/status`, `/assign`, `/comments`, the scope rules (admin/manager see
all, employees see assigned) and the existing assignment push. **Added**: complaint fields on
Ticket (number, source, callback time, private photos, acknowledged/resolved times, escalation
record), a per-customer link, public endpoints, routing, escalation, daily summary, ticket detail.
No permission templates changed.

What the owner gets:
- **Link**: "Complaint link" on each customer page and each row of the customers table. One click
  copies it and offers **Share on WhatsApp** (free wa.me link, ready English + Hindi message) and
  **Make a new link** (kills the old one).
- **Customer page** `/c/<token>`: name only, four big problem tiles, one text box, up to 3 photos
  (shrunk on the phone before upload), callback time, Hindi lines under each label. Then
  "Complaint no. 1004", and later the same link shows **Received / In progress / Resolved**.
- **Routing**: Billing and Something else → account owner; Not working and Installation → project
  manager; inactive → the other one → admin. Assignee gets a push + bell + sidebar badge. Admin does not.
- **Complaints page** (sidebar): Waiting / In progress / Resolved, overdue first in red; open one →
  one-tap **Call**, the customer's words and photos, **I'm on it** → **Mark resolved**; admin/manager
  can hand it to someone else.
- **Escalation**: not picked up in 4 h → assignee's manager; still not, 4 h later → admins. Not
  resolved in 48 h → same ladder. Admin otherwise gets only one summary a day (from 9 AM IST).
  On Vercel: runs on activity (complaint page, complaint list, the bell's poll) + a daily Vercel Cron
  backstop at 09:00 IST (`/api/v1/tickets/escalations/run`, same credential as attendance cleanup).
  Times are env-configurable (`COMPLAINT_ACKNOWLEDGE_HOURS` / `_RESOLVE_HOURS` / `_ADMIN_AFTER_HOURS`).
- **Security**: 192-bit token stored only as a hash + an encrypted copy; one identical 404 for every
  wrong link; no internal ids in any public response; photos checked by content (JPG/PNG/WebP,
  ≤5 MB, ≤3) and kept private (signed 5-minute links for staff); rate limits in MongoDB (works across
  Vercel instances): 60 page loads / 15 min and 5 complaints / hour per address, 20 / day per link.

Tests: backend 30 new (all failing before), frontend 13 new (failing without the components).
Real-browser run (Chrome, local DB): admin copies link (clipboard checked) → customer on 390 px
raises "Not working" with a photo → No. 1002 → Deepak (project manager) sees it, photo loads, call
button dials the contact, taps I'm on it → customer's page shows "In progress". Escalation: a
complaint aged 5 h → Sandeep (Deepak's manager) alerted, admin not. 0 px sideways scroll at 390.
Screenshots: `_advisor/screenshots/phase2-complaints/`.

**Bug found and fixed** `9241406` (HIGH, likely live): signed-out visitors were redirected from
`/forgot-password` and `/reset-password` to the login page — the emailed password-reset link
could never be used. Reproduced in Chrome, fixed, 3 tests.

**Needs from you / notes**
- Test photos go to the production Cloudinary account (no separate dev account exists); local
  uploads use folder `smartrays-dev/` and I delete each one by id after verifying. A free separate
  Cloudinary account for development would be cleaner — your call.
- Hindi: I added one short Hindi line under each label on the customer page; easy to remove.
- `backend/vercel.json` already had `open-shift-reminders` **hourly**; Vercel's Hobby plan allows
  only daily crons (noted in §7.74). The new complaint cron is daily. Check the plan before deploying.

### Phase 3 — Verified site visits: DONE on backend + web + app (19:05); emulator blocked
**Reused, not duplicated**: a visit **is a Service** (created through `createService` → assignee
check, push, Services list; scope and "only the assignee" from Services — **no new permission
keys**); the geofence test is the attendance rule, moved unchanged into
`geo.service#evaluateFixAgainstFence` (attendance+location tests 199/199); the route is the
existing location pings / history endpoint; photos use the same private-Cloudinary helper as complaints.

What it does:
- **Assign** (web, admin/manager): customer → what for (chips) → who → day → where exactly (the
  customer's saved site, or "Find" the address on OpenStreetMap, or tap the map). The spot is saved
  on the customer. A manager can pick customers their team owns **or project-manages** (the normal
  customer list is by owner only, which showed the installation manager zero customers).
- **App**: on that Service's screen — **I've arrived** → **Take a site photo** (back camera only,
  no gallery) → **Mark visit done** (+ notes). Each press takes a fresh GPS fix; the server accepts
  only inside the site's fence (`VISIT_RADIUS_METERS`, default 200 m; fixes vaguer than ±100 m
  refused), Arrived only during an open shift, photos only if taken in the last 15 min, Done only
  with ≥1 photo. Refusals read like "You are 19.3 km from the site. You can tap Arrived only at the
  site." "Mark complete" can no longer finish a visit's Service from anywhere (server refuses too).
- **Office view** `/visits` (sidebar "Site visits"): one day at a time, problems first, each with one
  word and one sentence — **Verified** (arrived + done at site, route stayed), **Left early** (two
  consecutive pings outside between Arrived and Done, or no Done by end of day), **Not at site**
  (day passed with no Arrived — the app allows Arrived only at the site), **At site now**,
  **Not started**. Opening a visit shows the site circle, that day's route, Arrived/Done/photo points,
  the photos stamped with time and distance, and notes.

Tests: backend 23 (all failing before), web 4, app 7 (all failing without the code). Suites:
backend 1214 / web (complaint+visit+touched files) green / app 156/156.
Real Chrome (local DB): seeded week shows Verified ×4, Left early ("phone left the site at 11:47"),
Not at site (route went to Connaught Place instead of DLF Phase 3), At site, Not started; route
drawn; assigning a visit through the form works for the installation manager; 0 px sideways scroll
at 390. The app's calls run against the local backend as Deepak: photo at site accepted, Done from
Delhi refused ("17.2 km from the site"), Done at site → Verified; web shows the stamped photo.
Screenshots: `_advisor/screenshots/phase3-visits/`.

**Blocked — emulator**: this laptop has no hypervisor enabled (HypervisorPresent=False), I am not an
administrator, and there is no JDK/Android SDK. Running the app needs you (admin) to: install JDK 17
and Android Studio (SDK + emulator), enable "Windows Hypervisor Platform" (Windows Features) and
reboot. RAM is 7.7 GB — an emulator will be tight; a real Android phone over USB is the better
test. All app changes tonight are covered by Jest only.

### Phase 4 — Find and fix issues: DONE (19:45)
Walked every page as **admin** (18 pages), **manager** (13) and **employee** (13), each at 1280 and
390 px in real Chrome, recording console errors, failed API calls and sideways scroll; then
exercised the main actions (complaint flow, visits, pay run, reports PDF/Excel for all 6 modules,
live map/history, new-lead form, leave approval). Admin and manager: **0 console errors, 0 failed
API calls, 0 px sideways scroll on every page.** The app was not walked (no emulator).

| # | Sev | Issue | Status |
|---|---|---|---|
| 1 | HIGH | Signed-out visitors were bounced from `/forgot-password` and `/reset-password` to login — the emailed reset link could not be used (likely live in production) | **Fixed** `9241406` |
| 2 | HIGH | Backend tests read the developer's `.env.local` (11 failures here; real keys loaded in tests) | **Fixed** `cf46312` |
| 3 | HIGH (product) | Managers see customers by **owner** only: the installation manager (whose team are project managers) sees **zero** customers | **Question for you** (Q4) — not changed (permissions) |
| 4 | MED | Payroll "Run payroll" for the **current, unfinished** month pays every day of the month (only marked absences deduct); no warning | **Not changed** (payroll) — recommend a warning |
| 5 | MED | Attendance "Attendance Rate (of 22 working days)" divides the records in view by the month's weekdays — in the org-wide "Today" view 3 people present shows **13.6 %** | **Not changed** (attendance figure) — recommend hiding it unless one person/month is selected |
| 6 | MED | Header check-in / break / check-out were icon-only (meaning only in a hover tooltip) | **Fixed** `d2e1cb6` |
| 7 | MED | Leave Approve/Decline were a bare tick and cross | **Fixed** `defcad5` |
| 8 | MED | Dashboard "Open Tickets" widget pointed nowhere and counted "unassigned" | **Fixed** `eef9ef9` → "Customer complaints": Waiting / Overdue / link |
| 9 | LOW | Employee opening `/payments` by address: uncaught 403 error behind "Not authorized" | **Fixed** `444ac57` |
| 10 | LOW | Employee opening `/customers` by address: two 403 API calls (page itself fine) | Open |
| 11 | LOW | Dates use the browser's locale (`toLocaleString()` in ~20 places): a US-English browser shows 10/23/2026, 1:00:00 PM | Open — one shared en-IN formatter recommended |
| 12 | LOW | Leads page on a phone: 9 "Needs attention" cards before the table | Open |
| 13 | LOW | Frontend tests near the 5 s timeout are flaky on this laptop (customer wizard, lead call log) | Open — raise `testTimeout` |
| 14 | LOW | ESLint `react-hooks/set-state-in-effect` fails across existing hooks (and new code following them) | Open — repo-wide decision |
| 15 | LOW | Unused, end-of-life `mongodb@3.7` dependency in backend `package.json` (nothing imports it) | Open — remove with your OK (changes the lockfile) |
| 16 | INFO | `vercel.json` already had an **hourly** cron; Vercel Hobby allows only daily | Open (deploy-time) |
| 17 | INFO | Live map base layer shows "API KEY REQUIRED" (CARTO) | Left open as you instructed |
| 18 | INFO | Global gotcha: antd's unlayered reset beats Tailwind on `<button>` text colour and `<p>` margins | Worked around in new code; noted |

Test photos uploaded to the production Cloudinary account during verification (3, all under
`smartrays-dev/`) were **deleted by id**; the folder is empty.

### Phase 4 — late fixes (19:50)
- #10 fixed `132e10f`: `/customers` shows "Not authorized" without customers.view, before any fetch.
- #13 fixed `147b31f`: frontend `testTimeout` 15 s (was 5 s). One file still flakes **only under
  full-suite load** on this 7.7 GB laptop: `UserManagementPage.test.jsx` deactivate tests (27/27 when
  run alone; the same file also failed in the first full run, before any of tonight's web changes).

---

## FINAL REPORT — Instruction #1 (2026-10-22, 19:55 IST)
**Status: done**, except the device/emulator part, which this machine cannot run (see Blocked).
35 local commits on `backup/full-2026-09-25` (`3dd2a30` → this one). **Nothing pushed, nothing
deployed, no Vercel change, production MongoDB never touched.**

### Built and verified
1. **Local database (Phase 1)** — MongoDB 8.0.17 on 127.0.0.1; a guard that refuses any non-local
   database outside production unless `ALLOW_REMOTE_DB=true`; `npm run seed:demo -- --reset` with
   realistic fake data (9 people, 2 teams, 21 leads, 8 customers, payments, services, leave, 30 days of
   attendance + 21k pings, 8 site visits). Password `Demo@1234`, emails `@demo.smartrays.test`.
2. **Customer complaint link (Phase 2)** — per-customer link (copy / WhatsApp share in one click),
   phone-friendly public page with Hindi lines, routing to account owner / project manager / admin,
   push + badge for the assignee, status on the same link, escalation 4 h / 48 h → manager → admins,
   one admin summary a day, rate limits, private photos. Web + backend verified end to end in Chrome;
   app screens built (Jest only).
3. **Verified site visits (Phase 3)** — assign on a map; Arrived / photos / Done accepted only at the
   site (accuracy-aware fence, open shift, live photo, ≥1 photo); verdicts Verified / Left early /
   Not at site / At site now / Not started computed from the route; office view next to the day's
   route. Web + backend verified in Chrome; the app's server calls verified with curl; app screens
   Jest only.
4. **Issues (Phase 4)** — 18 logged; 9 fixed tonight, including a likely-live HIGH bug (password-reset
   pages unreachable when signed out). See the Phase 4 table.
5. **Installation stages (Phase 5)** — design only, `.context/project-stages-plan.md`.

Tests at the end: **backend 1214/1214**, **app 156/156**, **web 969/973 in a full run** (the 4 are
the load-flaky file above; 27/27 alone). Every new test was shown failing before its change.

### Still broken / not done
- **App not run on a device or emulator** (no hypervisor, not admin, no Android SDK here).
- Live map base layer watermark (CARTO) — left open as you said.
- Phase 4 open items: #3 manager customer visibility, #4 payroll mid-month warning, #5 attendance
  rate, #11 date formats, #12 leads cards on phones, #14 lint rule, #15 unused mongodb@3.7, #16 cron plan.
- The other open items from earlier (dev/prod split in production, privacy policy, Play Store,
  production crons, VAPID key, mileage rate, photo consent, ticket categories) — untouched as instructed.

### Questions waiting for you
1. **Push / deploy** — review the 35 commits and say go. Before deploying: on Vercel set `CRON_SECRET`
   (or `ATTENDANCE_CLEANUP_TOKEN`) so the daily complaint check can run; optional `COMPLAINT_*_HOURS`,
   `VISIT_RADIUS_METERS`; check the Vercel plan allows the crons in `vercel.json` (one is hourly).
2. **Escalation timings** — keep 4 h (not picked up) / 48 h (not resolved) / +4 h to admins, and the
   9 AM daily summary?
3. **"Something else" complaints** go to the account owner. OK, or to the admin?
4. **Manager customer visibility** — should a manager also see customers where their team is the
   *project manager* (today: owner only, so the installation manager sees none)? Permission change.
5. **Visit radius 200 m** and "Arrived only after checking in" — OK?
6. **Complaint form** — add an optional "your name / phone" field (companies have several contacts)?
7. **Hindi lines** on the customer page — keep?
8. **Payroll mid-month warning** and the **attendance-rate fix** — may I change these? (Both touch
   areas you reserved.)
9. **Cloudinary** — a free separate account for development, so test photos never touch production's?
10. **Remove the unused `mongodb@3.7`** dependency?
11. **Device testing** — install Android Studio + JDK 17 and enable Windows Hypervisor Platform (admin,
    reboot), or plug in a real Android phone (better on 7.7 GB RAM).
12. The **15 questions** at the end of `.context/project-stages-plan.md` (§9).

### Recommended next
1. Review and deploy Phases 2–3 together with the password-reset fix (it is likely broken on live).
2. Test the app on one real phone: complaint push → I'm on it; a site visit at a real address;
   tracking through a full shift on a Xiaomi/Oppo/Vivo (the open OEM question).
3. Split dev and production databases on the server side too (locally it is now enforced).
4. Then the stage tracker from `project-stages-plan.md`, once §9 is answered.

### Local machine state (for whoever picks this up)
Running as background processes of this session (they stop when the session ends): MongoDB
(`D:\Tools\mongodb`, data `D:\Tools\mongodb-data`), backend on :5000, frontend on :5173.
`backend/.env.local` = the Vercel pull with local overrides (local `MONGODB_URI`, `NODE_ENV=development`,
`VERCEL=1`, `CLOUDINARY_FOLDER_ROOT=smartrays-dev`, a local-only `CRON_SECRET`). Browser scripts used
for verification are in `D:\Tools\verify` (outside the repo).

---

## Chat request 2026-10-23 — fix the remaining issues (owner's answers)
Status: done (11:00–12:05 IST). Local only; nothing pushed or deployed.

| Item | Done | Verified | Commit |
|---|---|---|---|
| Managers see customers their team project-manages (Q4) | yes | test (fails before); Chrome 1280+390: installation manager 0 → 8 customers | `0bfb4c8` |
| Payroll warning for an unfinished month (Q8) | yes | test (fails before); Chrome 1280+390 | `f00412c` |
| Attendance rate fix (Q8) | yes | 8 tests (fail before); Chrome 1280+390, 3 views | `467eee5` |
| Dates DD MMM YYYY everywhere — web | yes | tests + source scan (fail before); Chrome forced to en-US, 9 pages × 2 widths, 0 slash dates; build passes | `23e660e` |
| Dates DD MMM YYYY — app | yes | tests + scan (fail before); Jest only (no device) | `e78da65` |
| Leads page usable on a phone | yes | 2 tests (fail before); Chrome 390 + 1280 | `eeefcbd` |
| Remove mongodb@3.7 (Q10) | yes | test (fails before); backend suite 1219/1219 after | `0104571` |
| Hourly cron → daily (Vercel Hobby) | yes | test holds every cron to ≤ daily (failed before) | `2c2fc82` |
| Map tiles: CARTO → OpenStreetMap, one constant | yes | tests (fail before); Chrome 1280+390: tiles from tile.openstreetmap.org, OSM credit shown | `e985aec`, `2f4bdb3` |
| Complaint form: optional name + phone (Q6) | yes | tests (fail before); Chrome 390: form → PM sees caller, Call dials their number | `c9e3ebb`, `29eb22f`, `20193c8` |
| Check-in required before Arrived (Q5) | already built 2026-10-22 | test (failed before then); re-checked live today: Ritu not checked in → "Please check in first" | `0c2a2a5` |

Attendance rate — old: (present + ½ half day) ÷ Mon–Fri days in the WHOLE month; new: (present +
½ half day) ÷ (people in view × Mon–Sat days from the period start up to today), max 100 %, "—" before
any working day. Why: the old one divided a whole team's days by one person's month (3 of 8 present =
13.6 %), counted future days, and left Saturdays out of the bottom while worked Saturdays counted on top.

Suites: backend 1224/1224, app 160/160, web 986/989 (3 = UserManagementPage, flaky only under
full-suite load; 27/27 alone). Screenshots: `_advisor/screenshots/fixes-2026-10-23/`.

---

## Chat brief 2026-10-23 — Complaints redesign (one public link, Vinay assigns)
Status: done (13:00–15:40 IST). Local only; nothing pushed or deployed.
Owner's answers used: assign picker = all active staff; keep the 9 AM summary (to assigners);
typed address + optional GPS; preferred time = time of day; permission = complaints.view_all +
complaints.assign (admin by default, grantable).

| Item | Verified | Commit |
|---|---|---|
| complaints.view_all / complaints.assign permission | test (fails before) | `16047e1` |
| One public form; requirement → lead; phone match; status token. Removed: per-customer links + auto-routing. Reused: rate limiter, photo checks, number counter, private photos | 9 tests (fail before) | `3454cc6` |
| Staff API: list, detail, assign (+priority, visit date), technician steps, photos, send-back, notifications, history; /tickets no longer shows complaints | 15 tests (fail before) | `3d7f012` |
| Reminders: unassigned 4 h, visit date passed, daily summary to assigners (config: COMPLAINT_ASSIGN_REMINDER_HOURS, COMPLAINT_VISIT_GRACE_HOURS) | 8 tests (fail before); live through the cron endpoint | `4097774` |
| Web: form, status page, share link, list, complaint page | tests (fail before); Chrome 1280 + 390 full loop | `fa3942b`, `ba6254a`, `d48ae51`, `f8f9366`, `d505de6` |
| App: admin signs in; push routing; list/detail/assign/photo/send-back | Jest (fail before); emulator walk-through | `e1ac689`, `d5e04f1`, `20730d8`, `6e6d61e`, `071d15d`, `1a0bbf0` |

Bugs found while testing and fixed: invisible "See the status" button (antd link reset); phone filters
cut off; **app kept the previous person's permissions after sign-out (pre-existing)**; app history rows
drawn over each other. Screenshots: `_advisor/screenshots/complaints-redesign/`.
Test data and its 3 dev-folder Cloudinary photos were deleted afterwards.

## Chat brief 2026-10-23 — company/household name only when the phone does not match (MASTER BRIEF item 2)
Status: done (15:00–15:55 IST). Owner's answers: per-customer coded link comes BACK; "Your name" stays
required; address optional when matched, required when not.

- Phone check `POST /public/complaints/check-phone` → only `{ matched }`. **Limits chosen: 10 per 15 min
  per address, 300 per hour overall** (submit stays 5/hour/address).
- Server enforces: not matched → company/household name + address required (also for requirements).
- Per-customer link with a code restored (`/c/:token`, prefilled, no phone check); customer page shares it.
- Vinay: typed name, "Did you mean …?", Link, customer search, "Save <number> as a contact for …?".

Verified: 15 backend tests + web/app tests (all failed before); Chrome 390: matched → no field; unmatched
→ field, empty refused, sends with name; API without name → 400; check-phone 11th call → 429; own link
prefilled; Did you mean → Link → Save contact → number now matches. Screenshots:
`_advisor/screenshots/complaint-identify/`.
Commits: `f68177d`, `d8be41a`, `edfe299`, `e7ade23`, `f08adbd`, `0d699dd`.

## MASTER BRIEF (2026-10-23, afternoon) — progress
- Item 1 — all suites rerun (16:05): backend 1242/1242, app 172/172, web 1003/1005 → the 2 failures:
  DashboardPage test still expected the old tickets grant to show complaints (updated, `c98635d`);
  UserManagementPage = the known full-load flake (passes alone). Screenshots committed (`9b6fcdc`).
- Item 2 — done (see the entry above).
- Item 3 — Phase 2 device testing on the EMULATOR (no real phone connected yet), 16:10–17:20, local backend:
  | Flow | Result |
  |---|---|
  | Login (employee, manager, admin) | ✓ |
  | Tracking permissions: disclosure → location → notifications → "Allow all the time" | ✓ — **bug fixed** (`4c7899b`): "Turn on" during an open shift opened the check-in camera |
  | Check-out and check-in, live photo + GPS | ✓ |
  | Pings reach the server (2-min interval) | ✓ stored ~2 s after capture |
  | Screen off 5 min | ✓ pings continued, position moving |
  | App swiped away from Recents | ✓ pings continued (foreground service) |
  | Phone reboot, app NOT opened | ✓ tracking restarted by itself ~30 s after boot |
  | Offline 6 min (airplane mode) | ✓ 3 queued pings uploaded 1 min after reconnect, original capture times kept |
  | Leave apply (employee) | ✓ |
  | Leave approve (manager) | **gap fixed** (`0e9c2ec`): the app could not approve — added Approve / Decline on the Team tab; ✓ on device |
  | Services + subtask tick | ✓ (saved on the server) |
  | Attendance history | ✓ |
  | Payslips | ✓ empty state; after approving the LOCAL October draft, the PDF opens in the phone's viewer |
  | Complaints (admin + technician) | ✓ (earlier today) |
  | Site visit: refused when not checked in, refused 3.0 km away, Arrived at site, live photo, Done | ✓ |
  | Push notifications | NOT TESTABLE — needs Firebase files (see WAITING FOR OWNER) |
  Notes: the app has no in-app notifications list (only push banners) — listed for item 8. A check-out
  at 16:52 was caused by my adb driver tapping from a stale screen dump (driver fixed), not by the app.
  The local October payroll draft was approved to test payslips (local data only).
  Screenshots: `_advisor/screenshots/phase2/`.
  **Unexplained:** Deepak's shift was checked out at 17:31 IST with a real live photo (camera opened inside
  the app). No code path checks anyone out automatically; most likely my driver again, but not proven —
  to watch on the real phone.
- Item 4 — LIVE EMPLOYEE STATUS, backend + web done (`da6af9e`, `de1d37d`, `96d50b0`, `1fa19e4`):
  device report on pings, location-off events, status for every person, day timeline, manager push,
  web Live Map counts / problems first / coloured markers / a person's day (Chrome 1280 + 390 px).
  App side done 18:30–18:55 (`9cde5ac`, `b087672`, `e426abe`):
  - Team tab "Live" (manager + admin): tappable counts, status-coloured markers, list problems first,
    tap a marker/person → card → "Open their day" (status now + timeline); refreshes every 45 s.
    Map markers were invisible with MapLibre ViewAnnotation on Android → switched to Marker (fixed).
  - Home "What the office sees" (employee): own status + fix-it button (location settings / Wi-Fi /
    tracking screen); the shift card now says "Tracking paused — location is off" instead of "active".
  - Phone sends speed, battery, charging, location on, network with every fix (native queue v2 —
    the upgrade kept queued fixes); GPS switched off/on → event queued and sent at once when online;
    permission removed during a shift → "location off (permission revoked)" once.
  - Emulator (debug build, local backend): GPS off → server had `location_off/gps_off` 0.4 s later,
    manager API + app showed Deepak "Location off"; Home card showed it with "Turn on location", which
    opened Location settings; GPS on → `location_on` 1 s later. Pings stored with
    `{battery 100, charging false, locationOn true, network wifi}`. Manager Team → Live screenshots in
    `_advisor/screenshots/live-status/app-*.png`.
  - Tests: app 191/191 (new: Team Live, MyStatusCard, live.utils, flush device report + events,
    permission events, location-off card state — each shown failing before its change).
  - Not tested on device: the manager PUSH after 15 min (needs Firebase — backend tests cover the
    notification record).
- Item 5 — ATTENDANCE UI done 18:55–19:05 (`677f9fb`, `e095422`, `4b49993`), no rule changed:
  - Home shift card: big Check in / Check out; "Checked in at 6:23 PM · working 0h 15m", tracking
    status right under it.
  - Check-in steps: Check in → Take photo → Check in (3 taps; the tracking notice only the first time).
    Every failure has words + a fix: camera denied/blocked, location denied/blocked, poor fix, GPS timeout,
    no internet, server refusal (server's words) — added "Turn on location" when location is off.
  - Me → Attendance history: month calendar (present green, half day amber, absent red, on leave purple,
    on shift blue, Sundays plain), tap a day for its records; summary = the WEB's own rule copied
    (present + ½ half day over Mon–Sat working days so far) + hours worked.
  - Managers/admins: "Today at a glance" on Home — On shift · Need attention · Not checked in · Checked
    out · On leave; each opens Team → Live filtered; "Open live map" = the live map in one tap (item 8).
  - Emulator as Sandeep (manager): glance 2/1/1/0/0, "Not checked in" → Live list with just Ritu;
    his October calendar 18 present, 156.55 h, 90% of 20 working days. Screenshots
    `_advisor/screenshots/attendance-ui/`. App tests 201/201.
- Item 6 — SALES ASSOCIATES done 19:05–19:12 (`6923f08`, `58b0ac7`): they get the employee screens
  (Home with check-in + tracking + "What the office sees", Services, Leave, Me). Payslips is hidden
  for anyone without `payroll.view` — the server refuses own payslips without it (sales associates and
  managers have no payroll grant by design). Role shows as "sales associate".
  Emulator: created ONE local demo user (local dev DB only) Kavita Sharma, sales_associate,
  kavita.sharma@demo.smartrays.test / Demo@1234, manager Sandeep; signed in, walked the tabs, saw the
  tracking notice, checked in with photo + GPS, tracking active. Screenshots
  `_advisor/screenshots/sales-associate/`. App tests 202/202.
- Owner's away-until-Monday list, (2) + (3), 18:00–18:30:
  - App icon recreated (`a013ac2`) by `app/scripts/generate-icons.mjs` from the logo: every density,
    adaptive + round + themed monochrome, background #fbfbfa = splash, `app/store/play-icon-512.png`.
    Checked on the emulator: clean, no dark fringe (`_advisor/screenshots/release-apk/01-app-drawer.png`).
  - Release setup (`cb245ee`): signing from SMARTRAYS_UPLOAD_* (falls back to the debug key, says so),
    R8 on with `-keep class com.smartrays.crm.BuildConfig { *; }`, production = HTTPS only, localtest
    adds plain http. `app/scripts/build-release.sh localtest|production`.
  - No upload key on this laptop → built `app/dist/smartrays-localtest-NOT-FOR-PLAY-debugkey-1.0.apk`
    (105 MB, R8 on, debug-key signed — installs on a phone, NOT for Play). API host found in the APK
    (classes.dex + resources.arsc). Installed on the emulator with Metro stopped: login ✓, home data ✓,
    check-in with live photo + GPS ✓, tracking disclosure → "Allow all the time" ✓, foreground tracking
    service ✓, first ping stored by the local backend ✓.
- Item 7 — GOOGLE MAPS done 19:15–20:05 (`a987813`, `53a5a1c`, `dbb7c2f`; side fix `cc1706b`):
  - App: react-native-maps with the Google provider on the Team → Live map (MapLibre removed). Key from the
    untracked env file (GOOGLE_MAPS_API_KEY in app/.env / .env.localtest / .env.production) → manifest.
  - Web: the official Maps JavaScript API via @vis.gl/react-google-maps (+ @googlemaps/markerclusterer) for
    every map — Live Map, Location History, attendance map, site visits. Leaflet removed entirely (no tiles).
    Key from frontend/.env.local (VITE_GOOGLE_MAPS_API_KEY).
  - No key exists yet (backend/.env's GOOGLE_MAPS_API_KEY is a 26-char placeholder, not a real key), so
    every map shows "Map not configured" — the lists, counts and timelines around it all still work.
    Checked: web in Chrome 1280/390 (no Maps request, no console error, no overflow); app on the emulator.
    Screenshots `_advisor/screenshots/google-maps/`. No paid extras (no Places/Directions/Geocoding).
  - SHA-1 for the Android key restriction — debug: `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`
    (React Native's standard debug keystore). Release/upload: no upload key on this laptop (see waiting list);
    for Play builds also add the "App signing key" SHA-1 from Play Console.
  - Side fix found while testing: installing an app update during a shift killed tracking until the app was
    opened — now restarts by itself (MY_PACKAGE_REPLACED), verified on the emulator.
  - Web tests: map suites 327/327; the full run has load-timeout flakes on this 7.7 GB laptop with the
    emulator up (each failing file passes alone) — full rerun with the emulator off is in item 11.
- Item 8 — GAPS + POLISH done 20:05–20:40 (`5ffea1d`, `3be814a`, `99b79fe`, `c3053c6`, `7555150`):
  App vs web, per role (✓ = in the app):
  | | Employee / Sales associate | Manager | Admin |
  |---|---|---|---|
  | Check in/out, tracking, own status | ✓ | ✓ | (not field staff) |
  | Services / complaints | ✓ own | ✓ team + assign | ✓ all + assign |
  | Leave apply / approve | ✓ apply | ✓ approve/decline | ✓ |
  | Live status, map, person's day | — | ✓ team | ✓ everyone |
  | Today at a glance / Open live map | — | ✓ | ✓ (one tap from Home) |
  | Notifications | ✓ NEW list + bell | ✓ | ✓ |
  | Attendance calendar + summary | ✓ | ✓ | ✓ |
  | Payslips | ✓ if payroll.view | hidden (server refuses) | ✓ |
  | Leads, customers, payments, AMC, reports, exports, payroll runs, permissions, users | web only (by design) | web only | web only |
  - Web dashboard: "Live staff" widget for admin/manager — counts + "Open live map →" lands on the Live Map
    tab (`?tab=live-map`). Chrome 1280/390 OK.
  - App: in-app notifications (bell with unread count on Home + list, mark read/all) — the manager's
    "no signal / location off" alerts are visible without push. Tapping one opens Team → Live (Need
    attention).
  - BUG FIXED: push/notification taps navigated to a tab name from the root navigator, which React
    Navigation ignores ("not handled by any navigator") — every push tap would have landed nowhere.
    Now routed through MainTabs; verified on the emulator via the notifications list.
  - App: one offline banner on every screen (shared frame); empty / error / loading states were already
    uniform through ListState / skeletons.
- Item 9 — TEST APK done 20:35–20:55 (`0ccca69`, `0b9aeee`):
  `app/dist/smartrays-localtest-NOT-FOR-PLAY-debugkey-1.0.apk` — 66 MB (68,290,232 bytes; was 105 MB before
  MapLibre left), all 4 CPU types, R8 on, release build, signed with the DEBUG key (no upload key here —
  installs on any phone, NOT for the Play Store). API = http://192.168.1.8:5000/api/v1 (this laptop on Wi-Fi;
  the phone must be on the same Wi-Fi and the backend running). API host verified inside the APK.
  - BUG FIXED: the first build crashed at start — R8 renamed WorkManager's Room database (pulled in since
    react-native-maps). Keep rules added; rebuilt.
  - Tested on the emulator with Metro STOPPED: manager — Home glance 3/3/1/0/0, bell 9+, notifications list
    with the real staff alerts, Open live map → Team Live ("Map not configured", list + counts), person's
    day timeline; employee — login, Home "Checked in at 6:23 PM · working 2h 24m", "What the office sees",
    tracking resumed on sign-in, attendance calendar + summary, CHECK-OUT and CHECK-IN with the camera +
    GPS, pings uploaded with the device report, GPS off/on events sent within 1 s.
  - Seen, not changed (owner's rules): the server recorded 0.37 h for a 6:23–8:48 PM shift; and the month
    summary (the web's rule, copied) counts RECORDS, so a day with several shifts counts several times
    ("21 present" in a 20-working-day month) — see WAITING FOR OWNER 5.
- Item 10 — PRODUCTION APK built 20:55–21:00:
  `app/dist/smartrays-production-NOT-FOR-PLAY-debugkey-1.0.apk` — 66 MB, R8 on, API
  https://smartrays-crm-backend.vercel.app/api/v1 (the host the web's /api proxy points at; host verified in
  the APK), web link https://crm.smartrayssolutions.com. HTTPS ONLY — checked in the built manifest:
  usesCleartextTraffic=false, network_security_config_production. Signed with the DEBUG key because there is
  no upload key here → NOT for the Play Store; re-run `scripts/build-release.sh production` once the
  SMARTRAYS_UPLOAD_* properties exist and it signs with the upload key.
  - Smoke test: installed on the emulator, starts to the login screen, no crash. NOT logged in — that would
    use the live backend and production database (not without your go). Test APK put back afterwards.
  - Heads-up: the live backend does not have today's endpoints yet (live status, timeline, status events,
    complaints redesign…) until the backend is deployed (your go) — until then those parts of this APK
    would show errors against the live server.
- Item 11 — DEPLOY READINESS REPORT (2026-10-26, NOT deployed): `_advisor/deploy-readiness-2026-10-26.md` —
  ready to deploy on your go: backend 1265/1265, app 212/212, web 1016 (one known flaky file); no new required
  env vars; 2 new daily crons on existing secrets (check the plan's cron limit); DB changes additive only (no
  migration); order backend → web → production APK.

### FINAL — MASTER BRIEF (2026-10-26)
All 11 items done: 1 suites + screenshots · 2 complaint company-name rule · 3 phase-2 device tests ·
4 live employee status (backend, web, app, native) · 5 attendance UI · 6 sales associates · 7 Google Maps
(app + web, "Map not configured" until keys) · 8 gaps + polish (notifications, dashboard live staff, offline
banner, push-tap fix) · 9 TEST APK · 10 PRODUCTION APK (now signed with the new upload key) · 11 readiness
report. Bugs found and fixed along the way: tracking dead after an app update, release crash (R8 + WorkManager),
push taps landing nowhere, invisible map markers, a date-rule violation. Open: the connectivity-gap payroll fix
(your yes), keys/Firebase, real-phone test, deploy.

### WAITING FOR OWNER
1. Firebase: `app/android/app/google-services.json` + backend FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL /
   FIREBASE_PRIVATE_KEY (local) — needed to test push on the phone.
2. Signing key: path to `smartrays-upload.jks` and `D:\Tools\gradle-home\gradle.properties`
   (SMARTRAYS_UPLOAD_STORE_FILE / _STORE_PASSWORD / _KEY_ALIAS / _KEY_PASSWORD) — needed for items 9–10.
3. A real phone over Wireless debugging (Developer options → Wireless debugging → pair) for device tests.
4. Google Maps keys (Google Cloud — creating the project/billing is yours): an ANDROID key restricted to
   package com.smartrays.crm + the SHA-1s above ("Maps SDK for Android" only) → app/.env.production and
   .env.localtest as GOOGLE_MAPS_API_KEY; a BROWSER key restricted to the CRM's domains ("Maps JavaScript
   API" only) → frontend/.env.local locally and VITE_GOOGLE_MAPS_API_KEY in Vercel (your go). Until then
   maps say "Map not configured".
5. Two attendance numbers to confirm (no rule was changed): (a) Deepak's shift 6:23–8:48 PM got
   workingHours 0.37 from the server — expected (e.g. only tracked time counts), or a bug to look at?
   (b) The month summary (web and app, same rule) counts attendance RECORDS; with two shifts in a day that
   day counts twice. Count DAYS instead? Your call — it changes a displayed calculation.

## 2026-12-03 — Backup, payroll gap rule, crons (NOT deployed)
- Backup: the uncommitted leave-row fix was finished work (test fails without it). Committed `af5ba4a` and pushed
  to `backup/full-2026-12-03` (main untouched). `_advisor/demo/` (58 MB of screenshots and videos) is left
  uncommitted on purpose.
- Payroll gap rule (owner's yes): `657e8a6`. Deepak 23 Oct stays 0.37 h (signed out, no fixes). Offline-queue
  test case 0.35 → 2.42 h. Details and the "watch" list are in `deploy-readiness-2026-10-26.md`.
- Crons: 3 daily jobs fit every Vercel plan (100 per project; Hobby = daily only, fires within the hour). Not merged.
- Tests: backend 1272/1272, web all but the known flaky file, app 213/213 serially. Fixed a date time-bomb test
  (`1265c43`). Run the tests from `D:\`, not `d:\` (Vitest "failed to find the runner").
- Still WAITING FOR OWNER: Firebase · Maps keys · move the key password · "phone ready" · deploy go.

## 2026-12-03 (later) — Owner's decisions: past shifts, approved payroll, Maps key (NOT deployed)
- Past shifts closed before the deploy keep their hours. No recalculation, nothing written.
- Late fixes after the month's payroll is APPROVED/PAID: the hours stay; the difference goes to
  `lateHoursCorrections`, and admins get an "attendance_late_hours" notice suggesting a payroll adjustment.
  3 tests failed before the change; backend 1277/1277.
  Note: pay is from day counts, so the hours difference is information; any money is the admin's call.
- Readiness report: HARD BLOCKER added — `VITE_GOOGLE_MAPS_API_KEY` in the frontend Vercel project before the web
  deploy (live maps are Leaflet today, the branch uses Google Maps, and the key is baked in at build). Firebase
  may follow the deploy.

## OVERNIGHT 2026-12-03 → 12-04 (owner away until the afternoon) — NOT deployed
Brief: free map · full web test in Chrome (3 roles × 1280/390) · app test on the emulator · rebuild APKs ·
readiness report · final summary at the top. Screenshots: `_advisor/screenshots/overnight-2026-12-03/`.

### Item 1 — Free map (OpenStreetMap), Google Maps removed
- Reverted `53a5a1c` (web) and `a987813` (app) together. Applied with no conflicts: no later commit touched a map
  file. Web: Leaflet + `leaflet.markercluster` are back, `@vis.gl/react-google-maps` / `@googlemaps/markerclusterer`
  are gone. App: `@maplibre/maplibre-react-native` is back with **Marker** (the ViewAnnotation-invisible fix was
  already in it), and `react-native-maps` is gone, along with its manifest key and gradle entries.
- KEPT `dbb7c2f`: not a map change. It's the live-status panel's date key without toLocale*String, plus a lint fix.
  Reverting it would only bring back a date-rule violation. Also kept: `cc1706b` and everything after the switch.
- One tile constant per side (`mapTiles.constants.js`), OpenStreetMap credit on every map (LeafletMapView,
  VisitMap, app TeamMap).
- Google key variables gone from code, env examples, frontend README, readiness report. The hard blocker was dropped.
- NOT removed: backend `GOOGLE_MAPS_API_KEY`. It's the Distance Matrix key for travel kilometres (payroll travel
  total), not a map, and it's required on the live server → WAITING FOR OWNER.
- Added 4 app tests for the MapLibre TeamMap (tiles from the constant, credit on, Marker not ViewAnnotation,
  status colour, tap selects). Web map tests 354/354; app 214/214 serially.
- In-browser / emulator check of every map screen: done in items 2 and 3 (screenshots there).

### Item 2 — Full web test in real Chrome (local backend + local DB), DONE
How: Playwright on real Chrome (`D:\Tools\verify\overnight-*.mjs`). Page walk of every page for admin,
manager and employee at 1280 and 390, plus every action below at both widths. Screenshots are in
`web-walk/`, `web-maps/`, `actions/` and `flows/` (with `flows/complaints/`).

**Maps (item 1 checked in the browser):** dashboard widget, live map (status colours red/blue/orange/violet,
tap popup, today's route), clusters in location history, attendance location modal, site-visit detail with
geofence circle and route. OSM tiles load and the credit shows on every map. No sideways scroll, no console
errors at either width.

**Actions that work (both widths):** forgot password (generic answer) · reset with a bad token (clear message) ·
lead add (2 steps) / board / convert to customer / export / import (3-step wizard; a duplicate phone is
skipped and reported) · customer add (5-step wizard) / contact / contract / payment / share complaint link ·
payments page · service with subtasks + ticking a subtask · payroll draft → review → PDF/Excel → **approve
(November, local DB) → 8 payslips, PDF downloads** · all 12 report exports (6 reports × PDF/Excel) ·
notifications · new user (role "Executive" = employee) · create team · both permission tabs ·
**leave**: employee applies twice → manager (Sandeep, Team view) approves one, declines one with a reason
→ employee sees both outcomes + notices · **complaints**: public form matched/unmatched, requirement → lead
(with the company/household field), admin notified, assign, technician On the way → Working → Resolved
with note, admin notified at each step, customer status page updates to Resolved, send back needs a reason →
unassigned again + admin notified, public-form rate limit answers in plain words.

**Bugs found and FIXED (each a separate commit, its test failed first):**
| # | Bug | Severity | Commit |
|---|-----|----------|--------|
| W1 | Typing `/settings` showed a 404 | low | `c0d05d1` |
| W2 | Forgot password returned 500 for a real account when the email failed and 200 for an unknown address, so it revealed which emails have accounts | low–medium (security) | `d0e3059` |
| W3 | Leave: after one request, the next opened pre-filled with the old dates and Half Day. A stale End Date before the new Start Date was rejected with only a passing toast | medium (staff get stuck) | `bbd9a35` |
| W4 | **Leave notices named the day BEFORE the one requested** (browser sends Indian midnight, server clock is UTC): request, approve, decline, unapproved-absence notices and their push. Seen live: 11 Dec showed as "2026-12-10". Now "11 Dec 2026" | medium | `82d0f4f` |
| W5 | 13 forms (convert lead, contact, contract, customer add/edit, AMC renew, log call, lost reason, payroll adjustment, team, user, reset password, profile) threw an uncaught error in the console whenever OK was pressed with a field missing | low (console only; inline errors were shown) | `977cbef` |

**Found, NOT fixed (logged, low):**
- Manager's Leave tab opens on **Own** (empty) while the Attendance badge says requests are waiting; they're under
  the **Team** switch. Suggest opening on Team when the person approves leave. A UX choice, left for you.
- At 390 px the Attendance tabs (Leave, Live Map, Location History) hide behind "…".
- At 390 px the payment date-and-time picker is wider than the screen (Sun/Mon columns cut off). The date is
  pre-filled with now, so it's rarely opened.
- The same leave day can be requested several times while pending (three identical half days were accepted).
  Changing that is a leave rule → **WAITING FOR OWNER**.
- Customer detail: a development-only console warning (Site & Installation card has an odd item count). Cosmetic.
- An employee typing `/leads` sees an empty table rather than "no access".
- A user created in December appears in a re-run November payroll, flagged "No salary set". Flagged, not paid.
- Public form: when the company/household name is missing, the message shows under the call-time buttons, but
  the empty field itself isn't highlighted.

**Found while testing, NOT changed (rule): attendance day on a UTC server.** Attendance `date` is the SERVER's
local midnight. The production server clock is UTC, so a check-in between 00:00 and 05:30 IST would count on the
previous day. Rare for day-shift field staff, but it's an attendance rule → **WAITING FOR OWNER**.

### Item 3 — App on the emulator (signed TEST APK, release build, Metro off), DONE
APK: `app/dist/smartrays-localtest-signed-1.0.apk`, built at 18:58 against this laptop's **current** Wi-Fi
address `192.168.1.22`. The laptop's address had changed from `.10`, so `app/.env.localtest` (git-ignored, URLs
only) was updated; the host check inside the APK passed. Screenshots: `app/` and `app/complaints/`.

| Area | Result |
|---|---|
| Sign in (employee / manager / admin) | works |
| Check-out + check-in, live photo + GPS | works (shift 1:51→7:05 PM = 3.94 h: silent stretches with no locations deducted, per the owner's rule) |
| Tracking, screen off | pings every 2 min (the server setting), on the server within 1–2 s |
| Tracking, swiped away from recents | foreground service stays; pings continue every 2 min |
| Tracking, reboot | the boot receiver restarts tracking by itself; pings resume without opening the app ("Allow all the time" granted) |
| Offline, then back online | fixes queue on the phone; after reconnecting they upload with their **original capture times** (19:35 and 19:37 captured, uploaded 19:42) |
| Live status, Team live map (MapLibre + OSM) | tiles, name labels, status colours, tap a marker → card → "Open their day" timeline |
| Attendance calendar · payslips (Nov PDF opens) · notifications · leave apply (form starts clean) · manager approves in the app · services + subtask tick · site visit photo + Done · complaints: admin assigns in the app, technician On the way → Working → photo → note → Resolved | all work |

**Bugs found and FIXED (test failed first, one commit each):**
| # | Bug | Severity | Commit |
|---|-----|----------|--------|
| A1 | Back online with the locations uploaded, "What the office sees" kept saying **"Offline — No internet … Open Wi-Fi settings"**. It was read only when Home gained focus; it's now re-read when the queue drains and when the app returns from the background | medium (wrong advice to field staff) | `6000dc8` |
| A2 | **No OpenStreetMap credit anywhere on the phone map.** MapLibre Android's (i) dialog keeps only *links* and ours was plain text, so it showed only "MapLibre Android". It's now visible in the map corner and also listed as a link | medium (OSM tile policy; owner's brief) | `4472fd0` |
Both reach the phone in the item 4 rebuild.

**Checked, NOT bugs:** "Stationary" while the emulator moved: `geo fix` reports a GPS speed of exactly 0 and the app
trusts the phone's speed when it has one (real phones report speed; without one the server uses distance between
fixes). Upload waiting a few minutes after reconnecting: the emulator gives no fresh fix while its position is
unchanged; on a phone the next 2-minute fix pushes the queue. Employee receives "Deepak Yadav checked in": by
design, the employee gets a receipt. Visit "Left early": correct, since the route left the site before Done.
Minor wording: app leave statuses show raw words ("rejected"), the web says "Declined".

### Item 4 — APKs rebuilt after every fix, DONE
Both rebuilt ~20:05 (`scripts/build-release.sh localtest` / `production`), each signed with the upload key
(SHA-1 6E:01:…:4F, checked with apksigner), API host found inside each APK, and the 19:55 map fix confirmed in both
JS bundles. The rebuilt test APK was installed on the emulator: the OpenStreetMap credit now shows on the map.

### Item 5 — Readiness report updated, all suites run, DONE
Backend 1280/1280 · app 218/218 (`--runInBand`) · web 1019/1024 (only the known `UserManagementPage` load
timeouts; 27/27 alone). Report: `_advisor/deploy-readiness-2026-10-26.md` (what changed item 7, tests, mobile,
risks 5–6).

## 2026-12-10 — Deploy: redesign + sidebar fix + /app download page + complaint form + Firebase push

**Rollback targets (recorded before deploying, both were live):**
- Web: `smartrays-31zjhyy0r-smartrays.vercel.app` (8 Dec)
- Backend: `smartrays-crm-backend-n8jhkdc3b-smartrays.vercel.app` (8 Dec)

**Rollback commands** (from `D:\Projects\smart-rays-crm`, Smartrays account):
- Web: `npx vercel rollback smartrays-31zjhyy0r-smartrays.vercel.app --scope smartrays`
- Backend: `npx vercel rollback smartrays-crm-backend-n8jhkdc3b-smartrays.vercel.app --scope smartrays`
  (rolling the backend back also turns push off: that deployment was built before the Firebase settings existed)

**What went live:**
- Backend: same code as before (6054292), redeployed as `smartrays-crm-backend-cthvxxf5z` to read the new settings
  FCM_ENABLED, FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY (Production; set by a script, values
  never shown). The server key file was then deleted. `/health` 200; all three crons still "configured".
- Web: `ui-redesign-2026-12` at 2b0e411, deployed as `smartrays-lpgegecym` from a clean export plus the two APKs.
- App 1.1 (build 2) with Firebase on /app: `Smartrays.apk` (arm64-v8a, 35,066,570 bytes) and
  `Smartrays-armeabi-v7a.apk` (27,299,700 bytes), same signing key as 1.0, live API host inside both.

**Live smoke test, view only** (signed-in admin Chrome; every non-GET API call blocked; none attempted): admin
dashboard, leads, customers, complaints, expenses, live map, payroll, attendance at 1440 and 390 PASS (content right of
the sidebar, no sideways scroll, no failed calls, no page errors). Public /complaint 390 and 1440 PASS. /app PASS (QR
decodes to the page link; download is Smartrays.apk, 35,066,570 bytes). Manager and employee dashboards not run live
(no live logins for those roles); checked locally at 1440 and 390. Screenshots kept locally only (live data).

## 2026-12-10 — Deploy: sidebar uses the original colour logo

- Change: the sidebar header is a white strip across the full sidebar width with the original colour logo
  (`logo-horizontal.png`); collapsed shows the colour "S" mark (`logo-mark.png`, cropped pixel-for-pixel from the
  same file); the phone drawer is the same. The white silhouette is no longer used anywhere in the web app.
  Other places checked: login, /app, public complaint pages and the app's header already used the colour logo;
  no PDF or email draws a logo. No place needed the white version.
- Rollback target (live before this deploy): `smartrays-lpgegecym-smartrays.vercel.app`
  → `npx vercel rollback smartrays-lpgegecym-smartrays.vercel.app --scope smartrays`
- Deployed: 8cd918e as `smartrays-maue978j4` (bundle `index-CVcgNDdx.js`).
- Local check 1440/1024 expanded + collapsed, 390 drawer: `_advisor/screenshots/sidebar-logo/`.
- Live smoke, view only: admin pages at 1440 and 390 PASS with the colour logo in the sidebar; live map tab PASS;
  public /complaint PASS; /app PASS (QR, download 35,066,570 bytes).

## 2026-12-10 — Deploy: sidebar logo on a white badge (replaces the white strip)

- Sidebar navy from top to bottom; original colour logo on a white rounded card (12 px radius, 10–12 px padding,
  subtle shadow, 16 px margin); collapsed: colour "S" on a 48 px white rounded square; phone menu the same.
  Top bar starts right of the sidebar and keeps its bottom border.
- Before/after screenshots at 1440, 1024 (expanded + collapsed) and 390 (menu open): `_advisor/screenshots/sidebar-logo-badge/`.
- Rollback target (live before): `smartrays-maue978j4` → `npx vercel rollback smartrays-maue978j4-smartrays.vercel.app --scope smartrays`
- Deployed 149ad88 as `smartrays-8vjoh1y4g`. Live smoke (view only): admin pages 1440 + 390 PASS, colour logo
  everywhere; public /complaint and /app PASS.

## 2026-12-10 (night) — Item 3: Leave — employees no longer choose Paid/Unpaid — DEPLOYED (backend + web)

- Server (`leave.service.js`): requests from **employee** and **sales_associate** are stored as `unpaid` whatever
  type is sent. **Admin recording on someone's behalf keeps its behaviour: the type sent, default `paid`. A
  manager's own request also keeps it (type sent, default paid).** The approval rule (approveLeave +
  applyFreeMonthlyPaidDay) is unchanged; its yes/no decision is split into `wouldGrantFreeMonthlyPaidDay` so a new
  read-only `GET /leave/:id/approval-preview` (same rights as approving) answers "will the free day be used?".
- Web: no Type field for those roles (Hindi + English note instead); their list/cards read "Pending", then
  "Approved · Paid" / "Approved · Unpaid". All three approve confirmations (Leave tab table, phone cards,
  dashboard Pending leave card) say "Recorded as Paid: uses their one free paid day" or "Recorded as Unpaid".
  Managers/admin keep the Type column. Leave balance card unchanged.
- App: same rules on the full leave form and the leave list; the tap-only leave screen shows the outcome label.
- Existing records untouched (tested: a stored paid record stays paid).
- Tests first: 6 new server tests failed before the change (incl. "a 3-day employee request is accepted").
  Backend full suite 1354/1354; web leave/dashboard/pages 256/256; app leave/field/i18n 36/36.
  5 older server tests that had a sales associate request *paid* now record the paid request as an admin on their
  behalf — same quota rule tested.
- Backend: this deploy also ships 8c5e963 (Idempotency-Key middleware, additive, tested) — the app's safe retry.
  Rollback target: `smartrays-crm-backend-cthvxxf5z` → `npx vercel rollback smartrays-crm-backend-cthvxxf5z-smartrays.vercel.app --scope smartrays`.
  Deployed a81d969 as `smartrays-crm-backend-bw7awu0jl`. /health 200; crons 401 (configured); new route 401 without a session.
- Web: rollback target `smartrays-8vjoh1y4g` → `npx vercel rollback smartrays-8vjoh1y4g-smartrays.vercel.app --scope smartrays`.
  Deployed a81d969 as `smartrays-py044nnpf`. Live smoke (view only) PASS (first /leads load at 1440 was still on
  the spinner after 8 s; re-checked with 15 s: PASS).
- Screenshots (local, employee Deepak): `_advisor/screenshots/leave-unpaid/`.

### 2026-12-10 18:25 — APK 1.2 (build 3) on /app; web smartrays-m1edhi2ph
- The first 1.2 build picked up half-finished check-in-location edits made while it ran; it was NOT shipped (set aside in D:\Tools\app-download-wip-files\old\tainted-1.2\).
- Rebuilt 1.2 cleanly from the committed code (e7f15d5) in a separate folder. Checked: versionCode 3 / 1.2, Firebase id present, API host smartrays-crm-backend.vercel.app, signer SHA-1 6e01758e…, no location work inside.
- /app now serves 1.2: arm64 35,074,418 bytes (sha256 f8e647ba…), armeabi-v7a 27,307,548 bytes (sha256 66838bc6…). version.json committed (aa3b927).
- Web deployed: smartrays-m1edhi2ph (rollback target smartrays-py044nnpf). Live smoke: all pages PASS at 1440 and 390 (/leads at 1440 was still loading on the first pass, PASS on recheck); /complaint PASS; /app PASS (QR, 1.2 (3), download 35,074,418 bytes). Screenshots kept local.
- Item 4 (check-in location indoors) code committed 4f36b4e, all app tests pass (294); ships in APK 1.3 with item 5.

### 2026-12-10 19:15 — APK 1.3 (build 4) on /app: check-in location indoors; web smartrays-6g3ohrg14
- Item 4 code: 4f36b4e (+ d3f4f2d). The fused provider, starting from a fix under 2 minutes old; the first fix within 100 m is accepted and keeps improving (stops at 20 m or 45 s); seconds elapsed and the current accuracy are shown. Each failure has a reason and a fix button in Hindi and English: location off, Google Location Accuracy off, permission blocked, nothing found. It looks again by itself when you return to the app. Site visits keep their 200 m geofence.
- Emulator (local-test build pointed at the laptop backend; nothing sent, the shutter was never pressed):
  - Location on: "Location found ✓" within 4 s.
  - Location off: "Location is off. Turn it on." at once.
  - Turned back on while away: on return it re-checked by itself and found the location.
  - Location Accuracy off: the emulator still had GPS, so it found the location (expected).
  - Found on the emulator: the old intent name GOOGLE_LOCATION_ACCURACY no longer opens; current Play services use LOCATION_ACCURACY. Fixed in d3f4f2d, with fallbacks.
  - Note: split arm64 APKs crash only on this x86_64 emulator (libs not extracted for the emulator's primary ABI). Real arm64 phones are unaffected; tested with an x86_64-only local build.
- Production 1.3: versionCode 4, Firebase id present, API host smartrays-crm-backend.vercel.app, signer 6e01758e…, no admin-app (item 5) code inside. arm64 35,081,410 bytes, armeabi-v7a 27,314,540 bytes. version.json committed 84c6203.
- Web deployed smartrays-6g3ohrg14 (rollback target smartrays-m1edhi2ph). Live smoke 19/19 PASS, /app shows 1.3 (4) and the download is the exact size.

### 2026-12-10 19:55 — APK 1.4 (admin app) and the welcome email are live
- APK 1.4 (build 5), cfe25b2/b735c8b: for admins, Home has a navy "Open Live Map" tile instead of Check In/Out; tracking is kept stopped; phone setup asks only for camera and notifications. Managers and employees are unchanged. Checked: versionCode 5, Firebase, signer 6e01758e…, API host; arm64 35,083,706 bytes. Web smartrays-bkf961fiu: smoke 19/19 PASS (/leads at 1440 passed on recheck).
- Welcome email 89c44c9: backend smartrays-crm-backend-ay3rv66zn (rollback bw7awu0jl): health 200, crons 401, new route 401 when signed out. Web smartrays-r11ib1zh2 (rollback bkf961fiu): smoke 19/19 PASS (/leads recheck); /email/smartrays-logo.png serves 200.
- Tests: backend 1361/1361; app 299 + new; web 1148/1150 in the full run, where the 2 Customer-wizard failures were load timeouts (12/12 when run on its own).
- Local test with a mail catcher (local database only): created one test user "Welcome Test User", the email arrived (subject in both languages, no password in it), it renders at 390 and 1280 without sideways scroll, the link set the password, resend worked. The test user was then deactivated and deleted (local).
- Live: production SMTP is still placeholder settings, so live sends nothing and reports "Email could not be sent". See WAITING FOR OWNER.
