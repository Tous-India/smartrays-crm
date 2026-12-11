import { STATUS_TONES } from "../../theme/tones";
import { markT, t } from "../../i18n";

/**
 * AMC contracts on the phone (2026-12-11, app B3): how a contract reads at a
 * glance, the "needs attention first" order, and its cleaning visits.
 *
 * The server marks `isExpiringSoon` (active, renewal within 30 days) — that
 * threshold lives there only. "Renewal overdue" is an active contract whose
 * end date has passed (the web's renewals panel shows it as the most urgent).
 */
const STATES = {
  overdue: { label: markT("Renewal overdue"), tone: STATUS_TONES.amc.expired, rank: 0 },
  soon: { label: markT("Ends soon"), tone: STATUS_TONES.amc.expiring, rank: 1 },
  active: { label: markT("Active"), tone: STATUS_TONES.amc.active, rank: 2 },
  ended: { label: markT("Ended"), tone: "neutral", rank: 3 },
};

export function amcStateKey(record, now = new Date()) {
  if (!record || record.status === "expired") return "ended";
  if (record.renewalDate && new Date(record.renewalDate) < now) return "overdue";
  if (record.isExpiringSoon) return "soon";
  return "active";
}

/** `{ key, label, tone }` — the label already in the app's language. */
export function amcState(record, now = new Date()) {
  const key = amcStateKey(record, now);
  return { key, label: t(STATES[key].label), tone: STATES[key].tone };
}

/** Overdue, then ending soon, then active, then ended; soonest end date first within each. */
export function sortForAttention(records, now = new Date()) {
  return [...records].sort((a, b) => {
    const rank = STATES[amcStateKey(a, now)].rank - STATES[amcStateKey(b, now)].rank;
    if (rank !== 0) return rank;
    return new Date(a.renewalDate || 0) - new Date(b.renewalDate || 0);
  });
}

/**
 * A customer's AMC in one pill, from that customer's contracts: the active
 * one ending first, else "AMC ended", else null (no AMC at all).
 */
export function customerAmcState(records = [], now = new Date()) {
  if (records.length === 0) return null;
  const active = sortForAttention(records.filter((record) => record.status !== "expired"), now);
  if (active.length > 0) return { ...amcState(active[0], now), record: active[0] };
  return { key: "ended", label: t("AMC ended"), tone: "neutral", record: sortForAttention(records, now).pop() };
}

/**
 * The cleaning visits of a contract are services the daily job creates
 * (amc/amcReminders.service.js) titled "Panel cleaning (AMC) — <customer>";
 * nothing else links them, so they are found by that title among the
 * services this person may see.
 */
export function cleaningTitle(customerName) {
  return `Panel cleaning (AMC) — ${customerName}`;
}

export function cleaningVisitsFor(services = [], customerName) {
  if (!customerName) return [];
  const title = cleaningTitle(customerName);
  return services.filter((service) => service.title === title).sort((a, b) => new Date(a.dueDate || 0) - new Date(b.dueDate || 0));
}
