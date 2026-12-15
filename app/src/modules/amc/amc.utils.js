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
 * Cleaning visits made before 15 Dec 2026 carry no link to their contract;
 * they are found by the title the daily job gives them
 * (amc/amcReminders.service.js), "Panel cleaning (AMC) — <customer>".
 */
export function cleaningTitle(customerName) {
  return `Panel cleaning (AMC) — ${customerName}`;
}

export function cleaningVisitsFor(services = [], customerName) {
  if (!customerName) return [];
  const title = cleaningTitle(customerName);
  return services.filter((service) => service.title === title).sort((a, b) => new Date(a.dueDate || 0) - new Date(b.dueDate || 0));
}

/**
 * The services an AMC can include (owner, 2026-12-15) — the server's
 * amc/amcServices.js, worded for the app's language.
 */
const SERVICE_LABELS = {
  panel_cleaning: markT("Panel cleaning"),
  preventive_maintenance: markT("Preventive maintenance / inspection"),
  inverter_check: markT("Inverter check"),
  earthing_wiring_check: markT("Earthing & wiring check"),
  generation_report: markT("Generation report"),
  breakdown_support: markT("Breakdown support"),
  net_meter_support: markT("Net-meter support"),
  other: markT("Other"),
};

/** "Other" goes by the note the office wrote. */
export function amcServiceLabel(item) {
  if (item.type === "other" && item.note) return item.note;
  return t(SERVICE_LABELS[item.type] || SERVICE_LABELS.other);
}

export function visitsText(visitsPerYear) {
  if (visitsPerYear === null || visitsPerYear === undefined) return t("Visits not set");
  if (visitsPerYear === 0) return t("On call");
  return visitsPerYear === 1 ? t("1 visit a year") : t("{count} visits a year", { count: visitsPerYear });
}

/** The contract's services; the server already reads an older contract as panel cleaning. */
export function includedServices(record) {
  return record.servicesIncluded?.length ? record.servicesIncluded : [{ type: "panel_cleaning", visitsPerYear: record.cleaningsPerYear ?? null }];
}

/**
 * The contract's visits among the services this person may see, one group per
 * service with any visits: its included services first, then any that were
 * taken off the contract later. Soonest first within a group.
 */
export function visitGroupsFor(services = [], record) {
  const mine = services.filter((service) => (service.amcId ? String(service.amcId) === String(record._id) : cleaningVisitsFor([service], record.customerName).length > 0));
  const typeOf = (service) => service.serviceType || "panel_cleaning";
  const included = includedServices(record);
  const removed = [...new Set(mine.map(typeOf))].filter((type) => !included.some((item) => item.type === type)).map((type) => ({ type }));
  return [...included, ...removed]
    .map((item) => ({
      type: item.type,
      label: amcServiceLabel(item),
      visits: mine.filter((service) => typeOf(service) === item.type).sort((a, b) => new Date(a.dueDate || 0) - new Date(b.dueDate || 0)),
    }))
    .filter((group) => group.visits.length > 0);
}
