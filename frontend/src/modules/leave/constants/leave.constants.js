import { statusTagColors } from "../../../theme/status";
/**
 * Mirrors backend/src/modules/leave/leave.model.js's `LEAVE_TYPES`/
 * `LEAVE_STATUSES` exactly. `unapproved_absence` is deliberately excluded
 * from `REQUESTABLE_LEAVE_TYPES` — it's only ever set via the dedicated
 * mark-unapproved-absence admin action, never requestable directly, same
 * exclusion `leave.validation.js#validateLeaveRequestInput` already enforces
 * server-side.
 */
export const LEAVE_TYPES = ["paid", "unpaid", "unapproved_absence", "comp_off", "short_leave"];
// comp_off and short_leave: owner's leave rules, Part 2 (2026-12-11).
export const REQUESTABLE_LEAVE_TYPES = ["paid", "unpaid", "comp_off", "short_leave"];
export const SHORT_LEAVE_HOURS = [0.5, 1, 1.5, 2];
export const MAX_DAYS_WITHOUT_REASON = 5;
export const LEAVE_STATUSES = ["pending", "approved", "rejected"];

export const LEAVE_TYPE_LABELS = {
  paid: "Paid",
  unpaid: "Unpaid",
  unapproved_absence: "Unapproved Absence",
  comp_off: "Comp-off",
  short_leave: "Short leave",
};

export const LEAVE_STATUS_LABELS = {
  pending: "Pending",
  approved: "Approved",
  // The server keeps "rejected"; people read "Declined", the word the status
  // filter, the decline button and the app use (2026-12-07).
  rejected: "Declined",
};

// Ant Design Tag `color` prop values.
export const LEAVE_STATUS_COLORS = statusTagColors("leave"); // one mapping: theme/status.js
