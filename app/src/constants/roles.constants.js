import { markT, t } from "../i18n";

/**
 * Role names exactly as the backend stores them (backend USER_ROLES). The
 * app never decides what a role MAY do — that is `GET /users/me/permissions`
 * and the server's own gates — it only decides which navigator to show.
 */
export const ROLES = {
  ADMIN: "admin",
  MANAGER: "manager",
  SALES_ASSOCIATE: "sales_associate",
  EMPLOYEE: "employee",
  CUSTOMER: "customer",
  // Owner, Part 3 (2026-12-11): payments, projects, expenses and payroll.
  ACCOUNTANT: "accountant",
};

/** How a role reads on screen (2026-10-23) — "sales associate", not "sales_associate". */
export const ROLE_LABELS = {
  [ROLES.ADMIN]: markT("admin"),
  [ROLES.MANAGER]: markT("manager"),
  [ROLES.SALES_ASSOCIATE]: markT("sales associate"),
  [ROLES.EMPLOYEE]: markT("executive"),
  [ROLES.CUSTOMER]: markT("customer"),
  [ROLES.ACCOUNTANT]: markT("accountant"),
};

export function roleLabel(role) {
  return ROLE_LABELS[role] ? t(ROLE_LABELS[role]) : role ?? "";
}

/** The role where it starts a line or stands alone (a chip, a subtitle): "Executive". The role `employee` reads "Executive" everywhere, as on the web (17 Dec 2026). */
export function roleTitle(role) {
  const label = roleLabel(role);
  return label ? label.charAt(0).toUpperCase() + label.slice(1) : "";
}

/**
 * Roles the app serves: the field roles (sales associates too, 2026-10-23),
 * and admin (2026-10-23) for live tracking and complaints.
 */
export const APP_ROLES = [ROLES.EMPLOYEE, ROLES.SALES_ASSOCIATE, ROLES.MANAGER, ROLES.ADMIN, ROLES.ACCOUNTANT];

/**
 * The roles that get the tap-only field app (EmployeeNavigator). The
 * accountant (2026-12-11) checks in, takes leave and reads payslips the same
 * way; their money screens open from Me, by permission.
 */
export const FIELD_APP_ROLES = [ROLES.EMPLOYEE, ROLES.SALES_ASSOCIATE, ROLES.ACCOUNTANT];
