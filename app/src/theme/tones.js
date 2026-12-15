/**
 * The CRM's status colours, in the app (2026-12-10, app redesign phase A).
 * Copied value for value from the web's design system —
 * frontend/src/theme/tokens.js `tones` and frontend/src/theme/status.js
 * `STATUS_TONES` — so a status is the same colour on the phone as on the
 * website, the dashboard and the maps. tones.test.js pins the values.
 *
 *   success  done / approved / present / verified / at site
 *   warning  waiting on someone / pending / needs attention soon
 *   danger   problem / declined / absent / overdue / not at site
 *   info     in motion / assigned / scheduled
 *   progress actively on the way
 *   accent   on leave
 *   neutral  not started / inactive / off
 *
 * `fg` is text on `bg`; `solid` is a dot / marker / bar; `border` the soft outline.
 */
export const TONES = {
  success: { fg: "#067647", bg: "#ecfdf3", border: "#abefc6", solid: "#17b26a" },
  warning: { fg: "#b54708", bg: "#fffaeb", border: "#fedf89", solid: "#f79009" },
  danger: { fg: "#b42318", bg: "#fef3f2", border: "#fecdca", solid: "#f04438" },
  info: { fg: "#175cd3", bg: "#eff8ff", border: "#b2ddff", solid: "#2e90fa" },
  progress: { fg: "#3538cd", bg: "#eef4ff", border: "#c7d7fe", solid: "#6172f3" },
  accent: { fg: "#6927da", bg: "#f4f3ff", border: "#d9d6fe", solid: "#875bf7" },
  teal: { fg: "#0e7090", bg: "#ecfdff", border: "#a5f0fc", solid: "#06aed4" },
  orange: { fg: "#b93815", bg: "#fef6ee", border: "#f9dbaf", solid: "#ef6820" },
  neutral: { fg: "#344054", bg: "#f2f4f7", border: "#e4e7ec", solid: "#98a2b3" },
};

export const STATUS_TONES = {
  lead: { new: "neutral", contacted: "teal", qualified: "accent", proposal_sent: "orange", negotiation: "warning", won: "success", lost: "danger" },
  attendance: { present: "success", absent: "danger", half_day: "orange", on_leave: "accent" },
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
  complaint: { open: "danger", assigned: "info", on_the_way: "progress", working: "warning", resolved: "success", closed: "success" },
  priority: { low: "neutral", medium: "info", high: "orange", urgent: "danger" },
  leave: { pending: "warning", approved: "success", rejected: "danger" },
  expense: { pending: "warning", approved: "success", rejected: "danger" },
  visit: { verified: "success", at_site: "info", left_early: "danger", not_at_site: "danger", not_started: "neutral" },
  payroll: { draft: "neutral", review: "info", approved: "success", paid: "success" },
  customer: { active: "success", inactive: "neutral" },
  amc: { active: "success", expiring: "warning", expired: "danger" },
  followUp: { overdue: "danger", today: "warning", upcoming: "info" },
};

/** The tone name for a status in a domain ("live", "complaint", …); neutral when unknown. */
export function toneFor(domain, status) {
  return STATUS_TONES[domain]?.[status] || "neutral";
}

/** The tone's colours for a status in a domain. */
export function toneColors(domain, status) {
  return TONES[toneFor(domain, status)];
}

/** Brand navy scale (web tokens.js `navy`) — 700 is the logo navy. */
export const NAVY = { 50: "#eef3fb", 100: "#dbe5f5", 700: "#163b78", 800: "#112f61" };
/** Card outline and page tints, the web's "ink" greys. */
export const INK = { 50: "#f8fafc", 100: "#f1f4f8", 200: "#e4e9f0", 300: "#cfd6e0", 500: "#5b6478", 900: "#101828" };

/**
 * Soft pastel lead cards (owner, 15 Dec 2026) — same values as the web's
 * tokens.js `leadCard`. Overdue wins over hot. Chip text is AA on its chip.
 */
export const LEAD_CARD = {
  hot: { bg: "#FFF4EC", border: "#FFE0CC", chip: { bg: "#FFE6D5", border: "#FFE0CC", fg: "#9A3412", solid: "#E8A27C" } },
  overdue: { bg: "#FFF1F2", border: "#FFD9DD", chip: { bg: "#FFE4E6", border: "#FFD9DD", fg: "#9F1239", solid: "#F19AA6" } },
};
