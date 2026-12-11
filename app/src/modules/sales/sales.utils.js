import { STATUS_TONES } from "../../theme/tones";
import Config from "react-native-config";
import { markT, t } from "../../i18n";
import { daysFromToday, formatDate } from "../../utils/date.utils";

/**
 * Leads and customers (2026-12-10, app redesign phase B): the labels, tones
 * and small rules the screens share. Statuses, outcomes and client types
 * mirror the server's lists (lead.model.js, leadCall.model.js) and the web's
 * labels (frontend lead.constants.js); colours come from the web's tones.
 */

export const LEAD_STATUSES = ["new", "contacted", "qualified", "proposal_sent", "negotiation", "won", "lost"];

const LEAD_STATUS_LABELS = {
  new: markT("New"),
  contacted: markT("Contacted"),
  qualified: markT("Qualified"),
  proposal_sent: markT("Proposal Sent"),
  negotiation: markT("Negotiation"),
  won: markT("Won"),
  // Display only (2026-12-11, as on the web): the stored status stays "lost";
  // people read "Not eligible".
  lost: markT("Not eligible"),
};

export function leadStatusLabel(status) {
  return LEAD_STATUS_LABELS[status] ? t(LEAD_STATUS_LABELS[status]) : status || "";
}

export function leadStatusTone(status) {
  return STATUS_TONES.lead[status] || "neutral";
}

export const CALL_OUTCOMES = ["connected", "no_answer", "voicemail", "callback"];

const CALL_OUTCOME_LABELS = {
  connected: markT("Connected"),
  no_answer: markT("No Answer"),
  voicemail: markT("Voicemail"),
  callback: markT("Callback Requested"),
};

const CALL_OUTCOME_TONES = { connected: "success", no_answer: "danger", voicemail: "neutral", callback: "warning" };

export function callOutcomeLabel(outcome) {
  return CALL_OUTCOME_LABELS[outcome] ? t(CALL_OUTCOME_LABELS[outcome]) : outcome || "";
}

export function callOutcomeTone(outcome) {
  return CALL_OUTCOME_TONES[outcome] || "neutral";
}

export const CLIENT_TYPES = ["residential", "commercial", "industrial"];

const CLIENT_TYPE_LABELS = {
  residential: markT("Residential"),
  commercial: markT("Commercial"),
  industrial: markT("Industrial"),
};

export function clientTypeLabel(type) {
  return CLIENT_TYPE_LABELS[type] ? t(CLIENT_TYPE_LABELS[type]) : type || "";
}

/** The server's follow-up filter values (lead.service.js#buildFollowUpFilter). */
export const FOLLOW_UP_FILTERS = [
  { value: "", label: markT("Any time") },
  { value: "overdue", label: markT("Overdue") },
  { value: "today", label: markT("Today") },
  { value: "this_week", label: markT("This week") },
  { value: "none", label: markT("No follow-up") },
];

/**
 * A lead's follow-up as a pill: overdue (red), today (amber) or upcoming
 * (blue), or null when there is none or the lead is closed (won/lost).
 */
export function followUpState(lead, now = new Date()) {
  if (!lead?.followUpDate || lead.status === "won" || lead.status === "lost") return null;
  const days = daysFromToday(lead.followUpDate, now);
  if (days < 0) return { key: "overdue", tone: STATUS_TONES.followUp.overdue, label: t("Follow-up overdue") };
  if (days === 0) return { key: "today", tone: STATUS_TONES.followUp.today, label: t("Follow-up today") };
  return { key: "upcoming", tone: STATUS_TONES.followUp.upcoming, label: t("Follow-up {date}", { date: formatDate(lead.followUpDate) }) };
}

/** Digits (and a leading +) for tel: links. */
export function dialable(phone) {
  return String(phone || "").replace(/[^\d+]/g, "");
}

/**
 * A WhatsApp chat link. A 10-digit Indian mobile gets the 91 country code;
 * a number already written with a country code is used as it is.
 */
export function whatsappUrl(phone) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return null;
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  return `https://wa.me/${digits}`;
}

/** A customer's status, as the web shows it. */
export function customerStatus(status) {
  return {
    label: status === "inactive" ? t("Inactive") : t("Active"),
    tone: STATUS_TONES.customer[status] || "neutral",
  };
}

/** The best name to show for a lead: the person, then the company. */
export function leadTitle(lead) {
  return lead?.name || lead?.companyName || t("Lead");
}

// --- The rest of the web's lead form (2026-12-11, app parity B2) ----------------
// Values mirror backend lead.model.js; labels the web's lead.constants.js.

function labelled(labels) {
  return Object.keys(labels).map((value) => ({ value, label: t(labels[value]) }));
}

const ROOF_TYPE_LABELS = {
  rcc: markT("RCC"),
  tin_shed: markT("Tin Shed"),
  tile: markT("Tile"),
  ground_mount: markT("Ground Mount"),
  other: markT("Other"),
};

const CONNECTION_TYPE_LABELS = {
  single_phase: markT("Single Phase"),
  three_phase: markT("Three Phase"),
};

const SITE_SURVEY_STATUS_LABELS = {
  not_scheduled: markT("Not Scheduled"),
  scheduled: markT("Scheduled"),
  completed: markT("Completed"),
};

const BILLING_TYPE_LABELS = {
  registered: markT("Registered (GST)"),
  non_gst: markT("Non-GST"),
  overseas: markT("Overseas"),
};

export const roofTypeOptions = () => labelled(ROOF_TYPE_LABELS);
export const connectionTypeOptions = () => labelled(CONNECTION_TYPE_LABELS);
export const siteSurveyStatusOptions = () => labelled(SITE_SURVEY_STATUS_LABELS);
export const billingTypeOptions = () => labelled(BILLING_TYPE_LABELS);

export function roofTypeLabel(value) {
  return ROOF_TYPE_LABELS[value] ? t(ROOF_TYPE_LABELS[value]) : value || "";
}

export function connectionTypeLabel(value) {
  return CONNECTION_TYPE_LABELS[value] ? t(CONNECTION_TYPE_LABELS[value]) : value || "";
}

export function siteSurveyStatusLabel(value) {
  return SITE_SURVEY_STATUS_LABELS[value] ? t(SITE_SURVEY_STATUS_LABELS[value]) : value || "";
}

/**
 * Who may hand a lead to someone else — the web's LeadFormModal rule: not a
 * sales associate (the server ignores ownerId from them anyway).
 */
export function canAssignOwner(role) {
  return Boolean(role) && role !== "sales_associate";
}

/**
 * Convert to customer needs leads.edit (the convert) AND customers.edit (the
 * web's first contract, POST /customers/:id/contracts). Without both the
 * web's flow would stop half way, so the app offers it only with both.
 */
export function canConvertLead(permissions) {
  return Boolean(permissions?.leads?.edit && permissions?.customers?.edit);
}

/**
 * The web's activity timeline (buildActivityTimeline.js): there is no
 * activity endpoint for a lead, so it is built from the lead and its calls —
 * created, each call, marked Not eligible, converted. Newest first.
 */
export function leadTimeline(lead, calls = []) {
  if (!lead) return [];
  const entries = [{ key: "created", date: lead.createdAt, text: t("Lead created") }];
  calls.forEach((call) => {
    entries.push({ key: `call-${call._id}`, date: call.calledAt, text: t("Call logged — {outcome}", { outcome: callOutcomeLabel(call.outcome) }) });
  });
  if (lead.status === "lost" && lead.lostReason) {
    entries.push({ key: "lost", date: lead.updatedAt, text: t("Marked Not eligible — {reason}", { reason: lead.lostReason }) });
  }
  if (lead.convertedCustomerId) {
    entries.push({ key: "converted", date: lead.updatedAt, text: t("Converted to customer") });
  }
  return entries.filter((entry) => entry.date).sort((a, b) => new Date(b.date) - new Date(a.date));
}

/** A page of the web CRM (for "Open in CRM"), or null when the app has no web address. */
export function crmUrl(path) {
  return Config.WEB_APP_URL ? `${Config.WEB_APP_URL.replace(/\/+$/, "")}${path}` : null;
}

/** A number typed by a person → a number for the server, or null when empty / not a number. */
export function toNumberOrNull(text) {
  const clean = String(text ?? "").replace(/,/g, "").trim();
  if (!clean) return null;
  const value = Number(clean);
  return Number.isFinite(value) ? value : null;
}

/** A number from the server → the text a field shows. */
export function numberText(value) {
  return value === null || value === undefined ? "" : String(value);
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmail(text) {
  return EMAIL_PATTERN.test(String(text || "").trim());
}

/** "HH:MM" of a date, local time. */
export function timeKeyOf(value) {
  if (!value) return "";
  const date = new Date(value);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/** A day (Date) and "HH:MM" → ISO, local time; 10:00 when no time is given. Null without a day. */
export function followUpIso(day, timeKey) {
  if (!day) return null;
  const [hours, minutes] = String(timeKey || "10:00").split(":").map(Number);
  const at = new Date(day);
  at.setHours(hours || 0, minutes || 0, 0, 0);
  return at.toISOString();
}

/** A follow-up for a shown date and time: "12 Dec 2026, 10:00". */
export function formatFollowUp(value) {
  return value ? `${formatDate(value)}, ${timeKeyOf(value)}` : "";
}
