import { ROLES } from "../constants/roles.constants";
import { can } from "../hooks/useMyPermissions";
import { visibleShortcuts } from "../modules/home/components/WorkShortcuts";

/**
 * The bottom tabs (2026-12-12, app redesign v2, owner's spec): the same five
 * for every role, in this order —
 *
 *   Home · Work · Leave · Messages · Me
 *
 * Everything else (team, money, leads, customers, AMC, payroll, reports…)
 * lives inside Work as list rows, and on Home as quick actions — only the
 * screens this person may open, by the same permissions as the web's
 * sidebar. Route names of the old tabs (Team, Leave, Me, Service) are kept,
 * so a tapped notification still lands where it did.
 */
export const MAX_TABS = 5;
export const TAB_KEYS = ["home", "work", "leave", "messages", "me"];

/** The screens behind each hub — keys of WorkShortcuts' SHORTCUTS. */
export const HUB_KEYS = {
  // The office app's Work tab, in sections (see HubScreen).
  work: ["services", "complaints", "amc", "visits", "leads", "customers", "payments", "expenses", "money", "projects", "payroll", "team", "attendance", "leave", "reports"],
  sales: ["leads", "customers", "visits"],
  money: ["payments", "expenses", "money", "projects", "payroll"],
  // The field app's Work tab, for the accountant: payroll read only (payroll.run).
  fieldMoney: ["payments", "expenses", "money", "projects", "payroll"],
};

/** The hub's rows this person may open, in the hub's order. */
export function hubItems(hub, permissions) {
  const keys = HUB_KEYS[hub] || [];
  const allowed = visibleShortcuts(permissions);
  return keys.map((key) => allowed.find((shortcut) => shortcut.key === key)).filter(Boolean);
}

/** Managers and admins: the five tabs. */
export function managerTabKeys() {
  return TAB_KEYS;
}

/** Field staff: the five tabs, whatever the role. */
export function fieldTabKeys() {
  return TAB_KEYS;
}

/**
 * The extra rows of the field Work tab, by role: a sales associate's leads,
 * an accountant's money screens. Same grants as the old Leads / Money tabs.
 */
export function fieldWorkExtras(role, permissions) {
  if (role === ROLES.SALES_ASSOCIATE && can(permissions, "leads", "view")) {
    return visibleShortcuts(permissions).filter((shortcut) => shortcut.key === "leads");
  }

  if (role === ROLES.ACCOUNTANT) {
    return hubItems("fieldMoney", permissions);
  }

  return [];
}
