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
