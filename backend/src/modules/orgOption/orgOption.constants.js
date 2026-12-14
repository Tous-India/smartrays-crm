// Designations and departments (owner, 2026-12-14) — the ONE backend list of
// each. Built-ins live here in code; anything the admin adds later is stored
// in the OrgOption collection (orgOption.model.js), which is only ever
// created by that first "Add" — no seed, no migration.

/**
 * Departments. `value` is what is stored on a user; `label` is what people
 * read. "service" keeps its stored value and only its LABEL is "Services",
 * so no existing user or team record changes. Order = the owner's order.
 */
export const BUILT_IN_DEPARTMENTS = [
  { value: "sales", label: "Sales" },
  { value: "projects", label: "Projects" },
  { value: "service", label: "Services" },
  { value: "finance", label: "Finance" },
  { value: "accounts", label: "Accounts" },
];

export const BUILT_IN_DEPARTMENT_VALUES = BUILT_IN_DEPARTMENTS.map((department) => department.value);

/**
 * Designations (job titles, separate from the system role), in the owner's
 * order. A designation is stored on the user as its label text — the field
 * was free text before, and existing values are kept and shown as they are.
 *
 * `suggestedRole` only PRE-FILLS the Role on the user form; the admin can
 * change it. There is no "executive" role, so Executive titles map to
 * `employee` (shown as "Executive" in role pickers), except Sales →
 * `sales_associate`.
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

/** Roles an added designation may suggest — every staff role, never "customer". */
export const SUGGESTABLE_ROLES = ["admin", "manager", "employee", "sales_associate", "accountant"];

export const MAX_OPTION_NAME_LENGTH = 60;
