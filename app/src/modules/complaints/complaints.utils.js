import Config from "react-native-config";
import { toDateKey } from "../../utils/date.utils";
import { markT, t } from "../../i18n";
import { STATUS_TONES } from "../../theme/tones";

// Plain words for customer complaints (2026-10-23), matching the web's.

export const STATUS_LABEL = {
  open: markT("Not assigned"),
  assigned: markT("Assigned"),
  on_the_way: markT("On the way"),
  working: markT("Working"),
  resolved: markT("Resolved"),
  closed: markT("Resolved"),
};

/** A complaint status in the app's language; the server's word for an unknown one. */
export function statusLabel(status) {
  return STATUS_LABEL[status] ? t(STATUS_LABEL[status]) : status;
}
// The web's complaint colours (theme/status.js), shared since the 2026-12-10 redesign.
export const STATUS_TONE = STATUS_TONES.complaint;

// The technician's steps after Assigned, in order.
export const WORK_STEPS = [
  { value: "on_the_way", label: markT("On the way") },
  { value: "working", label: markT("Working") },
  { value: "resolved", label: markT("Resolved") },
];
const STEP_INDEX = { assigned: 0, on_the_way: 1, working: 2, resolved: 3 };

export const PRIORITIES = [
  { value: "low", label: markT("Low"), tone: STATUS_TONES.priority.low },
  { value: "medium", label: markT("Medium"), tone: STATUS_TONES.priority.medium },
  { value: "high", label: markT("High"), tone: STATUS_TONES.priority.high },
  { value: "urgent", label: markT("Urgent"), tone: STATUS_TONES.priority.urgent },
];
export const PRIORITY = Object.fromEntries(PRIORITIES.map((p) => [p.value, p]));

export const CALLBACK_LABEL = {
  morning: markT("Morning (9 – 12)"),
  afternoon: markT("Afternoon (12 – 4)"),
  evening: markT("Evening (4 – 7)"),
  anytime: markT("Any time"),
};

/**
 * How a complaint reached us (2026-12-11, `complaintSource`). Older
 * complaints have none, and show nothing.
 */
export const COMPLAINT_SOURCES = [
  { value: "customer_call", label: markT("Customer call") },
  { value: "self_observed", label: markT("Self observed") },
  { value: "customer_filled", label: markT("Customer filled") },
  { value: "online", label: markT("Online") },
  { value: "manual", label: markT("Manual") },
];

/** The source in the app's language, or null when there is none. */
export function complaintSourceLabel(source) {
  if (!source) return null;
  const known = COMPLAINT_SOURCES.find((item) => item.value === source);
  return known ? t(known.label) : source;
}

/** Admin, or anyone in the Service department (the server's canCreateComplaint). */
export function canAddComplaint(user) {
  return Boolean(user) && (user.role === "admin" || user.department === "service");
}

export function isResolved(complaint) {
  return complaint.status === "resolved" || complaint.status === "closed";
}

export function isActive(complaint) {
  return !isResolved(complaint);
}

/** The steps still ahead of this complaint — none until it is assigned. */
export function nextSteps(complaint) {
  const current = STEP_INDEX[complaint.status];
  if (current === undefined || isResolved(complaint)) return [];
  return WORK_STEPS.filter((step) => STEP_INDEX[step.value] > current);
}

/** Its visit date is before today and it is still being worked on. */
export function isVisitOverdue(complaint, today = new Date()) {
  if (!complaint.visitDate || complaint.status === "open" || isResolved(complaint)) return false;
  return complaint.visitDate < toDateKey(today);
}

export function timeAgo(iso, now = Date.now()) {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return t("just now");
  if (minutes < 60) return t("{minutes} min ago", { minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 48) return t("{hours} h ago", { hours });
  return t("{days} days ago", { days: Math.round(hours / 24) });
}

/** Google Maps at the phone's GPS pin when the customer shared it, else the typed address. */
export function mapsUrl(complaint) {
  const query = complaint.location ? `${complaint.location.lat},${complaint.location.lng}` : encodeURIComponent(complaint.address || "");
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

// --- sharing the one public complaint form ---

/** `https://crm…/complaint`, or null when the build has no WEB_APP_URL. */
export function complaintFormUrl() {
  return Config.WEB_APP_URL ? `${Config.WEB_APP_URL.replace(/\/+$/, "")}/complaint` : null;
}

export function complaintShareText(url) {
  return t("For any issue with your solar system, tell us here: {url}", { url });
}
