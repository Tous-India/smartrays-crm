import { LEAVE_STATUS_LABELS, LEAVE_TYPE_LABELS } from "./constants/leave.constants";

/**
 * Owner decision 2026-12-10: employees and sales associates never choose Paid
 * or Unpaid. The server stores their requests as unpaid; approval grants the
 * month's free paid day when it is unused. Same list as the server's
 * UNPAID_ONLY_ROLES (backend/src/modules/leave/leave.service.js).
 */
// REVERTED by the owner, 2026-12-11: everyone chooses Paid or Unpaid again.
export const UNPAID_ONLY_ROLES = [];

export function choosesLeaveType(role) {
  return !UNPAID_ONLY_ROLES.includes(role);
}

/**
 * What the requester reads: "Pending" until a decision, then the final type,
 * e.g. "Approved · Paid". Before approval the stored type is only provisional,
 * so it is not shown on its own.
 */
export function leaveOutcomeLabel(leave) {
  if (leave.status === "approved") {
    return `${LEAVE_STATUS_LABELS.approved} · ${LEAVE_TYPE_LABELS[leave.type] || "Unpaid"}`;
  }

  return LEAVE_STATUS_LABELS[leave.status] || leave.status;
}

/**
 * An unapproved absence the admin marked. Known by its type; records marked
 * before 2026-12-11 also carry the old 2x flag. The 2x charge itself is gone
 * for new marks (owner, 2026-12-11), so the flag alone no longer finds them.
 */
export function isUnapprovedAbsence(leave) {
  return leave?.type === "unapproved_absence" || Boolean(leave?.isDoubleDeduction);
}

/**
 * The extra facts a leave carries since Part 2 (owner, 2026-12-11): a short
 * leave says when and how long; a leave of more than 5 days shows the written
 * reason it needed. Empty string when there is nothing extra.
 */
export function leaveExtraNote(leave) {
  const parts = [];
  if (leave?.type === "short_leave" && leave.shortLeaveFrom) {
    parts.push(`From ${leave.shortLeaveFrom} for ${leave.shortLeaveHours} h`);
  }
  if (leave?.longLeaveReason) {
    parts.push(`Why more than 5 days: ${leave.longLeaveReason}`);
  }
  return parts.join(" · ");
}
