import apiClient from "../../../api/apiClient";

/**
 * Team & HR on the phone (2026-12-11, app parity B5) — the web's own
 * endpoints, nothing new on the server. Every attendance rule (late bands,
 * half days, comp-offs, what a mark deducts) is applied by the server; the
 * app only sends the admin's decision.
 */

// --- Attendance: the day, the month, the admin's decisions -----------------

/** `GET /attendance/day?date=YYYY-MM-DD` — `{ date, counts, rows }`, one row per person in scope. */
export function getAttendanceDay(date) {
  return apiClient.get("/attendance/day", { params: { date } });
}

/** `GET /attendance/month-sheet?employeeId&month=YYYY-MM` — `{ employee, days, summary, confirmedLates, lateDeductionDays }`. */
export function getMonthSheet(employeeId, month) {
  return apiClient.get("/attendance/month-sheet", { params: { employeeId, month } });
}

/** Admin: a late check-in counted ("confirmed") or excused ("ignored"). */
export function decideLate(recordId, decision) {
  return apiClient.patch(`/attendance/${recordId}/late-decision`, { decision });
}

/** Admin: an early check-out made a half day ("half_day") or excused ("ignored"). */
export function decideEarly(recordId, decision) {
  return apiClient.patch(`/attendance/${recordId}/early-decision`, { decision });
}

/** Admin: a suspicious check-in is "genuine" or "fake" (fake needs a note). */
export function reviewSuspicion(recordId, decision, note = "") {
  return apiClient.patch(`/attendance/${recordId}/suspicion-review`, { decision, note });
}

/** Admin: "Marked by admin" — `{ employeeId, date, status, note }`; status present | half_day | absent | on_leave. */
export function markByAdmin(payload) {
  return apiClient.post("/attendance/admin-mark", payload);
}

/** Admin: a worked Sunday becomes one comp-off. */
export function approveSunday(recordId) {
  return apiClient.patch(`/attendance/${recordId}/sunday-approve`);
}

// --- People ------------------------------------------------------------------

/** `GET /users` — the server scopes it: everyone (users.view_all), the team (view_team), or just me. */
export function listUsers(params = {}) {
  return apiClient.get("/users", { params });
}

/** `GET /users/:id`. */
export function getUser(userId) {
  return apiClient.get(`/users/${userId}`);
}

/** Admin: `POST /auth/register` — the server emails the welcome; answers `{ ..., welcomeEmail: { sent } }`. */
export function createUser(payload) {
  return apiClient.post("/auth/register", payload);
}

/** Admin: `PATCH /users/:id` — the app sends only department and work type. */
export function updateUser(userId, payload) {
  return apiClient.patch(`/users/${userId}`, payload);
}

/** Admin: the welcome email again, with a fresh set-password link. Answers `{ sent }`. */
export function resendWelcomeEmail(userId) {
  return apiClient.post(`/users/${userId}/welcome-email`);
}

/** Admin: forget the registered phone; the next phone they check in from becomes theirs. */
export function resetDevice(userId) {
  return apiClient.post(`/users/${userId}/reset-device`);
}

/** Admin: deactivate. Refused (400) while they lead a team or own open leads — that is done on the web. */
export function deactivateUser(userId) {
  return apiClient.patch(`/users/${userId}/deactivate`, {});
}

/** Admin: reactivate. */
export function reactivateUser(userId) {
  return apiClient.patch(`/users/${userId}/reactivate`);
}

/** `GET /teams/mine` — my team's name, head and members (contact details only when the team shares them). */
export function getMyTeam() {
  return apiClient.get("/teams/mine");
}
