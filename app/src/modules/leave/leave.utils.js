import { formatDate } from "../../utils/date.utils";
import { markT, t } from "../../i18n";

/** The requestable types (the server's enum minus the admin-only absence mark). */
export const LEAVE_TYPES = [
  { value: "paid", label: markT("Paid") },
  { value: "unpaid", label: markT("Unpaid") },
];

/**
 * A status or type in plain words, the same as the web (2026-12-07): the
 * server's "rejected" reads "Declined". Anything unknown is shown as sent.
 */
const STATUS_LABELS = { pending: markT("Pending"), approved: markT("Approved"), rejected: markT("Declined") };
const TYPE_LABELS = { paid: markT("Paid"), unpaid: markT("Unpaid"), unapproved_absence: markT("Unapproved absence") };

export function statusLabel(status) {
  return STATUS_LABELS[status] ? t(STATUS_LABELS[status]) : status;
}

export function typeLabel(type) {
  return TYPE_LABELS[type] ? t(TYPE_LABELS[type]) : type;
}

/**
 * Owner decision 2026-12-10: employees and sales associates never choose Paid
 * or Unpaid (the server stores their requests as unpaid; approval grants the
 * month's free paid day). Same list as the server's UNPAID_ONLY_ROLES.
 */
// REVERTED by the owner, 2026-12-11: everyone chooses Paid or Unpaid again.
export const UNPAID_ONLY_ROLES = [];

export function choosesLeaveType(role) {
  return !UNPAID_ONLY_ROLES.includes(role);
}

/** "Pending" until decided, then the final type: "Approved · Paid". */
export function outcomeLabel(leave) {
  if (leave.status === "approved") {
    return t("Approved · {type}", { type: typeLabel(leave.type) });
  }

  return statusLabel(leave.status);
}

/** The pill tone for a request's status, as the server spells it. */
export function statusTone(status) {
  if (status === "approved") {
    return "success";
  }

  if (status === "rejected") {
    return "danger";
  }

  return "warning";
}

/** "22 Sep 2026" for one day, "22 Sep 2026 – 24 Sep 2026" for a range, "(half day)" appended. */
export function formatLeaveSpan(leave) {
  const start = formatDate(leave.startDate);
  const end = formatDate(leave.endDate);
  const span = start === end ? start : `${start} – ${end}`;

  return leave.isHalfDay ? t("{span} (half day)", { span }) : span;
}
