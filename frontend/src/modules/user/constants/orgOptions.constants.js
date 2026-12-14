// Designations and departments (owner, 2026-12-14) — the ONE frontend list
// of each, mirroring backend/src/modules/orgOption/orgOption.constants.js.
// The admin's additions come from GET /org-options (useOrgOptions); these
// built-ins are what every screen shows before (or without) that answer.

/**
 * Departments, in the owner's order. "service" keeps its stored value — only
 * its LABEL is "Services" — so no existing user or team changes.
 */
export const BUILT_IN_DEPARTMENTS = [
  { value: "sales", label: "Sales" },
  { value: "projects", label: "Projects" },
  { value: "service", label: "Services" },
  { value: "finance", label: "Finance" },
  { value: "accounts", label: "Accounts" },
];

/**
 * Designations (job titles, separate from the system role), in the owner's
 * order. `suggestedRole` only pre-fills the Role on the user form. There is
 * no "executive" role: Executive titles suggest `employee` (shown as
 * "Executive" in role pickers), except Sales → `sales_associate`.
 */
export const BUILT_IN_DESIGNATIONS = [
  { value: "CEO / MD", label: "CEO / MD", suggestedRole: "admin" },
  { value: "Sr. Manager - Projects", label: "Sr. Manager - Projects", suggestedRole: "manager" },
  { value: "Manager - Projects", label: "Manager - Projects", suggestedRole: "manager" },
  { value: "Sr. Executive - Projects", label: "Sr. Executive - Projects", suggestedRole: "employee" },
  { value: "Executive - Projects", label: "Executive - Projects", suggestedRole: "employee" },
  { value: "Sr. Manager - Service", label: "Sr. Manager - Service", suggestedRole: "manager" },
  { value: "Sr. Executive - Service", label: "Sr. Executive - Service", suggestedRole: "employee" },
  { value: "Executive - Service", label: "Executive - Service", suggestedRole: "employee" },
  { value: "Manager - Sales", label: "Manager - Sales", suggestedRole: "manager" },
  { value: "Executive - Sales", label: "Executive - Sales", suggestedRole: "sales_associate" },
  { value: "Accountant", label: "Accountant", suggestedRole: "accountant" },
];

/** "Services" for "service"; an unknown (admin-added, not yet loaded) value shows as stored. */
export function departmentLabel(value, departments = BUILT_IN_DEPARTMENTS) {
  if (!value) return "";
  return departments.find((option) => option.value === value)?.label || value;
}

/** The role a designation suggests, or null (unknown or free-text title). */
export function suggestedRoleFor(designation, designations = BUILT_IN_DESIGNATIONS) {
  return designations.find((option) => option.value === designation)?.suggestedRole || null;
}
