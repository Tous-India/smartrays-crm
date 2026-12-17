import { markT, t } from "../../i18n";

/**
 * Expenses (2026-12-07) — the same lists as the server's expense.constants.js.
 * Labels are English keys (markT); show them through t() or the helpers below.
 */
export const EXPENSE_CATEGORIES = [
  { value: "fuel_travel", label: markT("Fuel / Travel") },
  { value: "material", label: markT("Material") },
  { value: "labour", label: markT("Labour") },
  { value: "tools", label: markT("Tools") },
  { value: "office", label: markT("Office") },
  { value: "salary_advance", label: markT("Salary advance") },
  { value: "other", label: markT("Other") },
];

export const PAYMENT_MODES = [
  { value: "cash", label: markT("Cash") },
  { value: "upi", label: markT("UPI") },
  { value: "card", label: markT("Card") },
  { value: "bank_transfer", label: markT("Bank") },
  { value: "other", label: markT("Other") },
];

// Every mode the server may send back (a cheque is entered on the web).
const PAYMENT_MODE_NAMES = {
  cash: markT("Cash"),
  upi: markT("UPI"),
  card: markT("Card"),
  bank_transfer: markT("Bank transfer"),
  cheque: markT("Cheque"),
  other: markT("Other"),
};

/** The options with their labels in the app's language — for a chip row. */
export function translatedOptions(options) {
  return options.map((option) => ({ ...option, label: t(option.label) }));
}

/** A category's name in the app's language; the server's label for one the app does not know. */
export function categoryName(value, serverLabel) {
  const known = EXPENSE_CATEGORIES.find((option) => option.value === value);
  return known ? t(known.label) : serverLabel || value;
}

/** A payment mode's name in the app's language. */
export function paymentModeName(value, serverLabel) {
  return PAYMENT_MODE_NAMES[value] ? t(PAYMENT_MODE_NAMES[value]) : serverLabel || value;
}

const STATUS = {
  pending: { label: markT("Waiting for approval"), tone: "warning" },
  approved: { label: markT("Approved"), tone: "success" },
  rejected: { label: markT("Rejected"), tone: "danger" },
};

/** "Paid back" once the office has handed an approved claim's money back. */
export function claimStatus(expense) {
  if (expense.status === "approved" && expense.paidBackAt) return { label: t("Paid back"), tone: "info" };
  const status = STATUS[expense.status];
  return status ? { label: t(status.label), tone: status.tone } : { label: expense.status, tone: "neutral" };
}

/** ₹1,25,000 — Indian grouping, as the office writes it. */
export function formatAmount(value) {
  const amount = Number(value || 0);
  const text = `₹${Math.abs(amount).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
  return amount < 0 ? `-${text}` : text;
}

/**
 * What the person typed, as a number, or null when it is not a usable amount.
 * Commas are fine ("1,250"); anything else is not.
 */
export function parseAmount(text) {
  const cleaned = String(text || "").replace(/,/g, "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const amount = Number(cleaned);
  return amount > 0 ? amount : null;
}
