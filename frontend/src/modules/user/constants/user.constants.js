// Mirrors backend/src/modules/user/user.model.js's USER_ROLES exactly — kept
// as a plain constant here (no shared endpoint returns this list) rather than
// an extra round trip just to fetch a fixed 5-value enum.
export const USER_ROLES = ["admin", "manager", "sales_associate", "employee", "customer", "accountant"];

export const USER_ROLE_LABELS = {
  admin: "Admin",
  manager: "Manager",
  sales_associate: "Sales Associate",
  // Only a label: the stored role stays `employee` (final-plan.md §11.1). The
  // same word everywhere since 17 Dec 2026 — it was "Executive" in New User
  // and "Employee" in Edit, so it looked as if the role had not been saved.
  employee: "Executive",
  customer: "Customer",
  // Owner, Part 3 (2026-12-11): payments, project money, expenses, payroll.
  accountant: "Accountant",
};
