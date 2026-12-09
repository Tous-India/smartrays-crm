import { statusTagColor } from "../../../theme/status";
import dayjs from "dayjs";

/** Same lists as backend/src/modules/expense/expense.constants.js. */
export const EXPENSE_CATEGORIES = [
  { value: "material", label: "Material" },
  { value: "fuel_travel", label: "Fuel / Travel" },
  { value: "labour", label: "Labour" },
  { value: "salary_advance", label: "Salary advance" },
  { value: "office", label: "Office" },
  { value: "tools", label: "Tools" },
  { value: "other", label: "Other" },
];

export const PAYMENT_MODES = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "card", label: "Card" },
  { value: "cheque", label: "Cheque" },
  { value: "other", label: "Other" },
];

export const STATUS_TAGS = {
  pending: { color: statusTagColor("expense", "pending"), label: "Waiting for approval" },
  approved: { color: statusTagColor("expense", "approved"), label: "Approved" },
  rejected: { color: statusTagColor("expense", "rejected"), label: "Rejected" },
};

export const STATUS_FILTERS = [
  { value: "", label: "Any status" },
  { value: "pending", label: "Waiting for approval" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

export const PERIODS = [
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "this_year", label: "This year" },
  { value: "all", label: "All" },
];

export function periodRange(period, now = dayjs()) {
  const day = (value) => value.format("YYYY-MM-DD");
  if (period === "this_month") return { from: day(now.startOf("month")), to: day(now.endOf("month")) };
  if (period === "last_month") {
    const last = now.subtract(1, "month");
    return { from: day(last.startOf("month")), to: day(last.endOf("month")) };
  }
  if (period === "this_year") return { from: day(now.startOf("year")), to: day(now.endOf("year")) };
  return {};
}

/** ₹1,05,000 — and a loss as -₹35,000, never ₹-35,000. */
export function formatAmount(value) {
  const amount = Number(value || 0);
  const text = `₹${Math.abs(amount).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
  return amount < 0 ? `-${text}` : text;
}

export function formatDay(value) {
  return value ? dayjs(value).format("DD MMM YYYY") : "—";
}
