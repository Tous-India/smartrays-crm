import { markT, t } from "../../i18n";
import { can } from "../../hooks/useMyPermissions";

/**
 * Project money in the app (2026-12-11, owner Part 3), read only. Who sees
 * it: whoever handles money (payments.view — the accountant, admin) or
 * whoever creates projects (projects.create — managers), and the route itself
 * needs projects.view. The server's own gate is the real one.
 */
export function canSeeProjects(permissions) {
  return can(permissions, "projects", "view") && (can(permissions, "payments", "view") || can(permissions, "projects", "create"));
}

/** The list's two views, as the server's `status` query. */
export const PROJECT_FILTERS = [
  { value: "ongoing", label: markT("Ongoing") },
  { value: "completed", label: markT("Completed") },
];

const STATUS = {
  active: { label: markT("Active"), tone: "info" },
  paused: { label: markT("Paused"), tone: "warning" },
  completed: { label: markT("Completed"), tone: "success" },
};

export function projectStatusLabel(status) {
  return STATUS[status] ? t(STATUS[status].label) : status || "";
}

export function projectStatusTone(status) {
  return STATUS[status]?.tone || "neutral";
}

/** A GST line in the app's own words: "GST 5% on ₹70,000" (the server's label is English). */
export function gstLineLabel(line, formatAmount) {
  return t("GST {rate}% on {base}", { rate: line.rate, base: formatAmount(line.base) });
}

/**
 * How project money was paid (2026-12-11, app parity B4) — every mode the
 * server takes (expense.constants.js PAYMENT_MODES), cheque included: a
 * customer's payment often comes by cheque.
 */
export const PROJECT_PAYMENT_MODES = [
  { value: "upi", label: markT("UPI") },
  { value: "bank_transfer", label: markT("Bank transfer") },
  { value: "cash", label: markT("Cash") },
  { value: "cheque", label: markT("Cheque") },
  { value: "card", label: markT("Card") },
  { value: "other", label: markT("Other") },
];

/**
 * Who may enter money on a project — the web's own checks
 * (ProjectDetailView: payments.create for money received, expenses.record
 * for a project expense, projects.edit for the edit form).
 */
export function projectActions(permissions) {
  return {
    canReceive: can(permissions, "payments", "create"),
    canSpend: can(permissions, "expenses", "record"),
    canEdit: can(permissions, "projects", "edit"),
    canCreate: can(permissions, "projects", "create"),
  };
}
