import { STATUS_TONES } from "../../theme/tones";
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
  lost: markT("Lost"),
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
