import { formatDate, toDateKey } from "../../utils/date.utils";
import { markT, t } from "../../i18n";

/** The requestable types (the server's enum minus the admin-only absence mark). */
export const LEAVE_TYPES = [
  { value: "paid", label: markT("Paid") },
  { value: "unpaid", label: markT("Unpaid") },
  // Owner's leave rules, Part 2 (2026-12-11).
  { value: "comp_off", label: markT("Comp-off") },
  { value: "short_leave", label: markT("Short leave") },
];

/**
 * Part 2's numbers, the same as the server's (leave.service.js): a short
 * leave is up to 2 hours of one day; more than 5 days at one time needs a
 * written reason of at least 10 letters. The server checks them again.
 */
export const SHORT_LEAVE_HOURS = [0.5, 1, 1.5, 2];
export const MAX_DAYS_WITHOUT_REASON = 5;
export const LONG_REASON_MIN_LENGTH = 10;

/**
 * A status or type in plain words, the same as the web (2026-12-07): the
 * server's "rejected" reads "Declined". Anything unknown is shown as sent.
 */
const STATUS_LABELS = { pending: markT("Pending"), approved: markT("Approved"), rejected: markT("Declined") };
const TYPE_LABELS = {
  paid: markT("Paid"),
  unpaid: markT("Unpaid"),
  unapproved_absence: markT("Unapproved absence"),
  comp_off: markT("Comp-off"),
  short_leave: markT("Short leave"),
};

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

/**
 * "22 Sep 2026" for one day, "22 Sep 2026 – 24 Sep 2026" for a range,
 * "(half day)" appended; a short leave adds its time: "· from 10:00 for 1.5 h".
 */
export function formatLeaveSpan(leave) {
  const start = formatDate(leave.startDate);
  const end = formatDate(leave.endDate);
  const span = start === end ? start : `${start} – ${end}`;

  if (leave.type === "short_leave" && leave.shortLeaveFrom) {
    return t("{span} · from {from} for {hours} h", { span, from: leave.shortLeaveFrom, hours: leave.shortLeaveHours });
  }

  return leave.isHalfDay ? t("{span} (half day)", { span }) : span;
}

/** Days from the first to the last, both counted (local calendar days). */
export function countLeaveDays(startDate, endDate) {
  if (!startDate || !endDate) {
    return 0;
  }

  const start = new Date(startDate);
  const end = new Date(endDate);
  const startDay = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const endDay = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());

  return Math.round((endDay - startDay) / 86400000) + 1;
}

/** Comp-off and short leave have no half day (Part 2). */
export function allowsHalfDay(type) {
  return type !== "comp_off" && type !== "short_leave";
}

/** More than 5 days at one time (not a short leave) needs the written reason. */
export function needsLongReason(type, startDate, endDate) {
  return type !== "short_leave" && countLeaveDays(startDate, endDate) > MAX_DAYS_WITHOUT_REASON;
}

export function longReasonIsEnough(text) {
  return String(text || "").trim().length >= LONG_REASON_MIN_LENGTH;
}

/**
 * The exact body `POST /leave/request` takes, from either leave screen
 * (ApplyLeaveScreen, the field app's FieldLeaveScreen). Dates are local Date
 * objects; `type` undefined sends none. Only the Part 2 fields that apply are
 * included, so a plain Paid/Unpaid request is the same body as before.
 */
export function buildLeavePayload({ startDate, endDate, type, isHalfDay, reason, shortFrom, shortHours, longReason }) {
  const isShort = type === "short_leave";

  return {
    startDate: toDateKey(startDate),
    endDate: toDateKey(isShort ? startDate : endDate),
    ...(type ? { type } : {}),
    isHalfDay: allowsHalfDay(type) ? Boolean(isHalfDay) : false,
    reason: String(reason || "").trim(),
    ...(isShort ? { shortLeaveFrom: shortFrom, shortLeaveHours: shortHours } : {}),
    ...(needsLongReason(type, startDate, isShort ? startDate : endDate) ? { longLeaveReason: String(longReason || "").trim() } : {}),
  };
}

/** "2027-03-31" (the server's compOffLapsesOn) → "31 Mar 2027". */
export function formatDayKey(dayKey) {
  const [year, month, day] = String(dayKey || "").split("-").map(Number);

  return year && month && day ? formatDate(new Date(year, month - 1, day)) : String(dayKey || "");
}

/** A picked time as the server's "HH:MM" (24-hour). */
export function toTimeKey(date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
