import { can, canAny } from "../../hooks/useMyPermissions";
import { isResolved, isVisitOverdue } from "../complaints/complaints.utils";

/**
 * The web dashboard's KPI tiles, worked out for the phone (2026-12-11,
 * redesign B1). Same gates and same numbers as the web's widgets
 * (frontend/src/modules/dashboard/widgets/*Kpi*.jsx):
 *
 *   money       Money In / Money Out this month — GET /expenses/summary;
 *               needs expenses.view_all AND payments.view (MoneyKpisWidget)
 *   leads       new leads this week, vs the same stretch of last week —
 *               GET /leads; leads.view (NewLeadsKpiWidget)
 *   complaints  open complaints, with overdue / not assigned — GET
 *               /complaints; complaints.view_all or .assign
 *   staff       staff checked in now / everyone — GET /location/live-status;
 *               location.view_team or .view_all (StaffCheckedInKpiWidget)
 */
export function kpiKeysFor(permissions) {
  const keys = [];
  if (can(permissions, "expenses", "view_all") && can(permissions, "payments", "view")) keys.push("money");
  if (can(permissions, "leads", "view")) keys.push("leads");
  if (canAny(permissions, "complaints", ["view_all", "assign"])) keys.push("complaints");
  if (canAny(permissions, "location", ["view_team", "view_all"])) keys.push("staff");
  return keys;
}

const INDIA_OFFSET_MS = 330 * 60000;
const DAY_MS = 24 * 60 * 60000;

/** Monday 00:00 India time of the week `now` falls in, as a Date. */
export function weekStartIndia(now = new Date()) {
  const india = new Date(now.getTime() + INDIA_OFFSET_MS);
  const daysSinceMonday = (india.getUTCDay() + 6) % 7;
  const mondayIndia = Date.UTC(india.getUTCFullYear(), india.getUTCMonth(), india.getUTCDate() - daysSinceMonday);
  return new Date(mondayIndia - INDIA_OFFSET_MS);
}

/**
 * Leads created this week so far, and in the same stretch of last week
 * (Monday to the same weekday and time) — the web's comparison.
 */
export function newLeadsCounts(leads, now = new Date()) {
  const thisStart = weekStartIndia(now).getTime();
  const lastStart = thisStart - 7 * DAY_MS;
  const nowMs = now.getTime();
  const lastEnd = nowMs - 7 * DAY_MS;
  let thisWeek = 0;
  let lastWeek = 0;

  for (const lead of leads || []) {
    const created = new Date(lead.createdAt).getTime();
    if (!Number.isFinite(created)) continue;
    if (created >= thisStart && created <= nowMs) thisWeek += 1;
    else if (created >= lastStart && created <= lastEnd) lastWeek += 1;
  }

  return { thisWeek, lastWeek };
}

export function complaintCounts(complaints, today = new Date()) {
  const list = complaints || [];
  return {
    open: list.filter((complaint) => !isResolved(complaint)).length,
    unassigned: list.filter((complaint) => complaint.status === "open").length,
    overdue: list.filter((complaint) => isVisitOverdue(complaint, today)).length,
  };
}

// On a shift right now, and on a shift but needing someone to act — the
// web's liveStatus.js groups.
export const ON_SHIFT = ["moving", "stationary", "at_site", "offline", "location_off", "disconnected"];
export const ATTENTION = ["location_off", "disconnected"];

export function staffCounts(people) {
  const list = people || [];
  return {
    checkedIn: list.filter((person) => ON_SHIFT.includes(person.status)).length,
    attention: list.filter((person) => ATTENTION.includes(person.status)).length,
    total: list.length,
  };
}
