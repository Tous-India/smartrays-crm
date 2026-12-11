import { can } from "../hooks/useMyPermissions";
import { ROLES } from "../constants/roles.constants";
import { visibleShortcuts } from "../modules/home/components/WorkShortcuts";

/**
 * Which bottom tabs each person sees (2026-12-11, redesign B1). Pure
 * functions of the role and the server's permissions — the same grants the
 * web's sidebar uses — so a tab never leads to a screen the server refuses.
 * Until the permissions arrive (`null`) only the tabs everyone has show.
 *
 * Office app (manager, admin — ManagerNavigator):
 *   Home · Sales · Service · Money · Team   (+ Me when there is room)
 *   Sales and Money appear only when at least one of their screens is
 *   allowed. Me is always one tap away in the header (the person button)
 *   and becomes a tab of its own when fewer than five tabs show.
 *
 * Field app (EmployeeNavigator) — the tap-only Home stays the first tab:
 *   employee         Home · Leave · Me
 *   sales associate  Home · Leads · My Work · Me
 *   accountant       Home · Money · Me
 */
export const MAX_TABS = 5;

/** The screens behind each hub tab — keys of WorkShortcuts' SHORTCUTS. */
export const HUB_KEYS = {
  sales: ["leads", "customers", "visits"],
  money: ["payments", "expenses", "money", "projects", "payroll"],
  // The field app (the accountant): the same five — payroll registered there
  // too since 2026-12-11 (app parity B4), read only, by payroll.run.
  fieldMoney: ["payments", "expenses", "money", "projects", "payroll"],
};

/** The hub's rows this person may open, in the hub's order. */
export function hubItems(hub, permissions) {
  const keys = HUB_KEYS[hub] || [];
  const allowed = visibleShortcuts(permissions);
  return keys.map((key) => allowed.find((shortcut) => shortcut.key === key)).filter(Boolean);
}

export function managerTabKeys(permissions) {
  const keys = ["home"];
  if (hubItems("sales", permissions).length) keys.push("sales");
  keys.push("service");
  if (hubItems("money", permissions).length) keys.push("money");
  keys.push("team");
  if (keys.length < MAX_TABS) keys.push("me");
  return keys;
}

export function fieldTabKeys(role, permissions) {
  if (role === ROLES.SALES_ASSOCIATE) {
    return ["home", ...(can(permissions, "leads", "view") ? ["leads"] : []), "work", "me"];
  }

  if (role === ROLES.ACCOUNTANT) {
    return ["home", ...(hubItems("fieldMoney", permissions).length ? ["money"] : []), "me"];
  }

  return ["home", "leave", "me"];
}
