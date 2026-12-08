/** Expenses (2026-12-07) — the same lists as the server's expense.constants.js. */
export const EXPENSE_CATEGORIES = [
  { value: "fuel_travel", label: "Fuel / Travel" },
  { value: "material", label: "Material" },
  { value: "labour", label: "Labour" },
  { value: "tools", label: "Tools" },
  { value: "office", label: "Office" },
  { value: "salary_advance", label: "Salary advance" },
  { value: "other", label: "Other" },
];

export const PAYMENT_MODES = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "bank_transfer", label: "Bank" },
  { value: "other", label: "Other" },
];

const STATUS = {
  pending: { label: "Waiting for approval", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
};

/** "Paid back" once the office has handed an approved claim's money back. */
export function claimStatus(expense) {
  if (expense.status === "approved" && expense.paidBackAt) return { label: "Paid back", tone: "info" };
  return STATUS[expense.status] || { label: expense.status, tone: "neutral" };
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
