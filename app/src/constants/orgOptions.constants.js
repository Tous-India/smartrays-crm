import { markT } from "../i18n";

/**
 * Departments (owner, 2026-12-14) — the ONE app list, mirroring the server's
 * built-ins (backend orgOption.constants.js) in the owner's order. "service"
 * keeps its stored value; only its label reads "Services". A department the
 * admin added on the web is shown as its stored value (see departmentLabel
 * in hr.utils.js); it is picked on the web.
 */
export const BUILT_IN_DEPARTMENTS = [
  { value: "sales", label: markT("Sales") },
  { value: "projects", label: markT("Projects") },
  { value: "service", label: markT("Services") },
  { value: "finance", label: markT("Finance") },
  { value: "accounts", label: markT("Accounts") },
];
