/**
 * Expenses (2026-12-07, owner's overnight brief). The categories and payment
 * modes are fixed lists so the owner's "Money Out by category" totals never
 * split one kind of spend across spellings.
 */
export const EXPENSE_CATEGORIES = ["material", "fuel_travel", "labour", "salary_advance", "office", "tools", "other"];

export const EXPENSE_CATEGORY_LABELS = {
  material: "Material",
  fuel_travel: "Fuel / Travel",
  labour: "Labour",
  salary_advance: "Salary advance",
  office: "Office",
  tools: "Tools",
  other: "Other",
};

export const PAYMENT_MODES = ["cash", "upi", "bank_transfer", "card", "cheque", "other"];

export const PAYMENT_MODE_LABELS = {
  cash: "Cash",
  upi: "UPI",
  bank_transfer: "Bank transfer",
  card: "Card",
  cheque: "Cheque",
  other: "Other",
};

/**
 * `company`: money the office paid, entered by someone with `expenses.record`;
 * it counts as Money Out at once. `claim`: a staff member paid out of pocket and
 * asks to be paid back; it counts only once approved.
 */
export const EXPENSE_KINDS = ["company", "claim"];

export const EXPENSE_STATUSES = ["pending", "approved", "rejected"];

export const STATUS_LABELS = { pending: "Waiting for approval", approved: "Approved", rejected: "Rejected" };

export const RECEIPT_MAX_BYTES = 8 * 1024 * 1024;
// A receipt the office uploads when it files a claim for someone (owner, 15 Dec 2026).
// 4 MB: the live host refuses a request over about 4.5 MB before the CRM sees it.
export const OFFICE_RECEIPT_MAX_BYTES = 4 * 1024 * 1024;
