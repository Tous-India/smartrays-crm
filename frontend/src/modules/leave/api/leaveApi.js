import apiClient from "../../../services/apiClient";

/**
 * Thin wrappers over the shared apiClient for every backend Leave endpoint
 * (`.context/final-plan.md` §7.5 / `backend/src/modules/leave/leave.routes.js`).
 */

export function requestLeave(payload) {
  return apiClient.post("/leave/request", payload);
}

export function listLeave(scope) {
  return apiClient.get("/leave", { params: { scope } });
}

// Sidebar badge (§7.26) — admin-only (hard role gate server-side).
export function getPendingLeaveCount() {
  return apiClient.get("/leave/pending-count");
}

export function approveLeave(id) {
  return apiClient.patch(`/leave/${id}/approve`);
}

export function markUnapprovedAbsence(id) {
  return apiClient.patch(`/leave/${id}/mark-unapproved-absence`);
}

export function declineLeave(id, reason) {
  return apiClient.patch(`/leave/${id}/decline`, reason ? { reason } : {});
}

// §7.5d, 2026-07-31 — admin org-wide, or a manager on their own team.
export function deleteLeave(id) {
  return apiClient.delete(`/leave/${id}`);
}

// `employeeId` omitted fetches the caller's own balance; passed, fetches an
// employee on the caller's team (manager) or anyone (admin) — see
// backend/src/modules/leave/leave.service.js#getLeaveBalance.
export function getLeaveBalance(employeeId) {
  return apiClient.get("/leave/balance", { params: employeeId ? { employeeId } : {} });
}

// Read-only (2026-12-10): would approving use the employee's free paid day this
// month? Same rights as approving. `{ willBePaid, days, type }`.
export function getLeaveApprovalPreview(id) {
  return apiClient.get(`/leave/${id}/approval-preview`);
}

// Who's on leave (21 Dec 2026): every member of staff. Approved leave only —
// name, photo, designation, days and full/half/short; never a reason.
// `from`/`to` are India days (YYYY-MM-DD); omitted = today.
export function getWhoIsOff({ from, to } = {}) {
  return apiClient.get("/leave/who-is-off", { params: { from, to } });
}
