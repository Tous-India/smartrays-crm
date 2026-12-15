import { tones } from "./tokens";

/**
 * EVERY status colour in the product, in one file (UI redesign 2026-12).
 * Each status maps to a `tone` from `tokens.js`; the tone decides the Tag
 * preset, the text/background pair, and the dot/chart colour. The domain
 * constants files (`lead.constants.js`, `leave.constants.js`, …) build their
 * exported colour maps from here, so a status looks the same on every page,
 * the dashboard, and the maps.
 *
 * Meaning of the tones, everywhere:
 *   success  done / approved / present / verified / at site
 *   warning  waiting on someone / pending / needs attention soon
 *   danger   problem / declined / absent / overdue / not at site
 *   info     in motion / assigned / scheduled
 *   progress actively on the way
 *   accent   on leave
 *   neutral  not started / inactive / off
 * Lead stages are a sequence, not good/bad, so they use their own spread.
 */
export const STATUS_TONES = {
  lead: {
    new: "neutral",
    contacted: "teal",
    qualified: "accent",
    proposal_sent: "orange",
    negotiation: "warning",
    won: "success",
    lost: "danger",
  },
  attendance: {
    present: "success",
    absent: "danger",
    half_day: "orange",
    on_leave: "accent",
    // Owner's rules (2026-12-11): late after 10:05 is RED, 10:01–10:05 ORANGE.
    late: "danger",
    orange: "warning",
    not_checked_in: "neutral",
    // Monthly sheet: a Sunday nobody worked (audit, 2026-12-14).
    weekly_off: "info",
  },
  // Live staff (the server sends a colour too; the web uses these so the
  // dashboard, the live map list and the legend agree).
  live: {
    moving: "info",
    stationary: "warning",
    at_site: "success",
    location_off: "danger",
    disconnected: "neutral",
    offline: "neutral",
    checked_out: "neutral",
    not_checked_in: "neutral",
    on_leave: "accent",
  },
  complaint: {
    open: "danger", // shown as "Not assigned"
    assigned: "info",
    on_the_way: "progress",
    working: "warning",
    resolved: "success",
    closed: "success",
  },
  priority: {
    low: "neutral",
    medium: "info",
    high: "orange",
    urgent: "danger",
  },
  leave: { pending: "warning", approved: "success", rejected: "danger" },
  expense: { pending: "warning", approved: "success", rejected: "danger" },
  visit: {
    verified: "success",
    at_site: "info",
    left_early: "danger",
    not_at_site: "danger",
    not_started: "neutral",
  },
  payroll: { draft: "neutral", review: "info", approved: "success", paid: "success" },
  customer: { active: "success", inactive: "neutral" },
  amc: { active: "success", expiring: "warning", expired: "danger" },
  amcVisit: { completed: "success", todo: "info", overdue: "danger", planned: "neutral" },
  followUp: { overdue: "danger", today: "warning", upcoming: "info" },
  // Categories, not states: kept off warning/danger so a type never reads as a problem.
  contractType: { monthly: "info", onetime: "accent", yearly: "teal" },
  paymentAudit: { edited: "info", deleted: "danger" },
  leadHeat: { hot: "orange" },
};

/** The tone object (`fg`, `bg`, `border`, `solid`, `tag`) for a status. */
export function statusTone(domain, status) {
  return tones[STATUS_TONES[domain]?.[status]] || tones.neutral;
}

/** Ant Design Tag preset colour for a status (`"green"`, `"gold"`, …). */
export function statusTagColor(domain, status) {
  return statusTone(domain, status).tag;
}

/** `{ status: tagPreset }` for a whole domain — what the constants files export. */
export function statusTagColors(domain) {
  return Object.fromEntries(Object.keys(STATUS_TONES[domain] || {}).map((status) => [status, statusTagColor(domain, status)]));
}

/** `{ status: solidHex }` for dots, bars, chart series and map markers. */
export function statusSolidColors(domain) {
  return Object.fromEntries(Object.keys(STATUS_TONES[domain] || {}).map((status) => [status, statusTone(domain, status).solid]));
}
