import { statusTagColor } from "../../../theme/status";
import { ink, navy, tones } from "../../../theme/tokens";
import { formatDate, formatTime } from "../../../utils/date.utils";
// Verified site visits (2026-10-22): the five words the office sees, and one
// plain sentence explaining each — computed by the server from where the
// phone actually was (visit.status.js).

export const VISIT_STATUS = {
  verified: { label: "Verified", color: statusTagColor("visit", "verified") },
  left_early: { label: "Left early", color: statusTagColor("visit", "left_early") },
  not_at_site: { label: "Not at site", color: statusTagColor("visit", "not_at_site") },
  at_site: { label: "At site now", color: statusTagColor("visit", "at_site") },
  not_started: { label: "Not started", color: statusTagColor("visit", "not_started") },
};

export const VISIT_PURPOSES = ["Site survey", "Installation", "Service visit", "Inspection", "Net-meter work"];

const time = (iso) => formatTime(iso);
const day = (iso) => formatDate(iso);

export function explainVisit(visit) {
  const arrived = visit.arrival?.at ? time(visit.arrival.at) : null;
  const done = visit.completion?.at ? time(visit.completion.at) : null;

  switch (visit.status) {
    case "verified":
      return `Arrived ${arrived} and marked done ${done} at the site (${visit.minutesOnSite} min). The route stayed at the site.`;
    case "left_early":
      if (visit.leftAt && done) return `Arrived ${arrived}, but the phone left the site at ${time(visit.leftAt)} before Done.`;
      if (visit.leftAt) return `Arrived ${arrived}; the phone left the site at ${time(visit.leftAt)} and the visit was never marked done.`;
      return `Arrived ${arrived}; the visit was never marked done.`;
    case "not_at_site":
      return `No Arrived on ${day(visit.dueDate)}. Arrived can only be tapped at the site, so nobody was there.`;
    case "at_site":
      return `Arrived ${arrived}. At the site now.`;
    default:
      return "Not started yet.";
  }
}

// The visit map's marker and line colours (UI redesign 2026-12), from the
// design tokens. The map and the drawer's legend both read this one map.
export const VISIT_MAP_COLORS = {
  site: navy[700],
  route: ink[500],
  arrived: tones.info.solid,
  done: tones.success.solid,
  photo: tones.teal.solid,
};

// Who a visit is for (11 Dec 2026): an existing customer or a new lead.
// Older answers (and old visits) only carry `customer`, so fall back to it.
export function visitTargetName(visit) {
  return visit.target?.name ?? visit.customer?.companyName ?? "—";
}

export function isLeadVisit(visit) {
  return visit.kind === "lead" || visit.target?.kind === "lead";
}
