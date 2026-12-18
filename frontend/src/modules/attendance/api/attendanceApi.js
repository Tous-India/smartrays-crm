import apiClient from "../../../services/apiClient";
import { attendanceDeviceId } from "../webDeviceId";

/**
 * Thin wrappers over the shared apiClient for every backend Attendance
 * endpoint (`.context/final-plan.md` §7.4 /
 * `backend/src/modules/attendance/attendance.routes.js`). No logic lives
 * here — just the HTTP calls, matching the `lead`/`customer` modules'
 * `api/*Api.js` pattern.
 *
 * `photo` is always sent as a base64 data URI string in the JSON body
 * (the backend also accepts multipart, but a data URI needs no `FormData`
 * plumbing and is the simplest correct choice for a canvas-captured
 * snapshot, which is already a data URI from `canvas.toDataURL()`).
 */

// lateReason / earlyReason / deviceTime are optional (owner, 2026-12-11).
// deviceId (18 Dec 2026): only an iPhone / iPad sends one (webDeviceId.js),
// so the phone binding works like the Android app's; computers send none.
export async function checkIn({ coords, photo, lateReason, deviceTime }) {
  const deviceId = await attendanceDeviceId();
  return apiClient.post("/attendance/check-in", { coords, photo, lateReason, deviceTime, ...(deviceId ? { deviceId } : {}) });
}

export async function checkOut({ coords, photo, earlyReason, deviceTime }) {
  const deviceId = await attendanceDeviceId();
  return apiClient.post("/attendance/check-out", { coords, photo, earlyReason, deviceTime, ...(deviceId ? { deviceId } : {}) });
}

// Break In/Out (§7.4c) — no photo, unlike check-in/check-out.
export function breakIn({ coords }) {
  return apiClient.post("/attendance/break-in", { coords });
}

export function breakOut({ coords }) {
  return apiClient.post("/attendance/break-out", { coords });
}

// Fired repeatedly by `useCheckedInHeartbeatLoop` while checked in — see
// that hook for the interval/reasoning. No body needed: the backend derives
// "which shift" from the authenticated user's own open Attendance record.
export function heartbeat() {
  return apiClient.post("/attendance/heartbeat");
}

export function getMyAttendance(month) {
  return apiClient.get("/attendance/me", { params: { month } });
}

export function getTeamAttendance(month) {
  return apiClient.get("/attendance/team", { params: { month } });
}

// --- Admin manual correction (§7.4 addition) — admin-only server-side,
// same as `POST /payroll/run`'s plain role gate (no `attendance.*`
// permission tier covers editing, only viewing). ---

export function adjustAttendance(id, payload) {
  return apiClient.patch(`/attendance/${id}`, payload);
}

export function createManualAttendance(payload) {
  return apiClient.post("/attendance/manual", payload);
}

/**
 * Gap-filling only (2026-08-05) — marks a day that has NO attendance record
 * as absent/half_day. The backend rejects (409) any date that already has a
 * record, so this can never overwrite real check-in data; see
 * `backend/src/modules/attendance/attendance.service.js#markAttendanceStatus`.
 * Admin: any employee. Manager: own direct reports only.
 */
export function markAttendanceStatus(payload) {
  return apiClient.post("/attendance/mark-status", payload);
}

/**
 * Today's-roster correction (§7.4g) — changing a previous MANUAL mark, e.g.
 * Half Day to Full Day. A separate endpoint from `adjustAttendance` above
 * because the service refuses any record carrying a real check-in on this
 * path; `mark-status` itself 409s once a record exists, so corrections cannot
 * go through it.
 */
// --- Owner's attendance rules (2026-12-11) ---

export function getAttendanceDay(date, department) {
  return apiClient.get("/attendance/day", { params: { date, ...(department ? { department } : {}) } });
}

export function getAttendanceMonthSheet(employeeId, month) {
  return apiClient.get("/attendance/month-sheet", { params: { employeeId, month } });
}

export function getLateReview(month) {
  return apiClient.get("/attendance/lates", { params: { month } });
}

export function decideLate(id, decision) {
  return apiClient.patch(`/attendance/${id}/late-decision`, { decision });
}

export function decideEarly(id, decision) {
  return apiClient.patch(`/attendance/${id}/early-decision`, { decision });
}

export function reviewSuspicion(id, decision, note) {
  return apiClient.patch(`/attendance/${id}/suspicion-review`, { decision, note });
}

export function markByAdmin(payload) {
  return apiClient.post("/attendance/admin-mark", payload);
}

export function giveLateReason(id, reason) {
  return apiClient.patch(`/attendance/${id}/late-reason`, { reason });
}

export function giveEarlyReason(id, reason) {
  return apiClient.patch(`/attendance/${id}/early-reason`, { reason });
}

export function getAttendanceSettings() {
  return apiClient.get("/attendance/settings");
}

export function saveAttendanceSettings(settings) {
  return apiClient.put("/attendance/settings", settings);
}

/** Admin approves a worked Sunday: the employee gets 1 comp-off (owner, Part 2). */
export function approveSundayCompOff(id) {
  return apiClient.patch(`/attendance/${id}/sunday-approve`);
}

export function resetUserDevice(userId) {
  return apiClient.post(`/users/${userId}/reset-device`);
}

/** scope: day | month | employee; format: xlsx | pdf. Resolves to a Blob. */
export function downloadAttendance(params) {
  return apiClient.get("/attendance/export", { params, responseType: "blob" });
}

export function correctRosterStatus(id, status, reason) {
  return apiClient.patch(`/attendance/${id}/roster-status`, { status, reason });
}
