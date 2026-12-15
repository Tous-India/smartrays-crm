import mongoose from "mongoose";
import ApiError from "../../utils/ApiError.js";
import { EXPENSE_CATEGORIES, EXPENSE_STATUSES, PAYMENT_MODES } from "./expense.constants.js";

const DAY_MS = 24 * 3600 * 1000;
const isDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value || "")) && !Number.isNaN(Date.parse(value));

/**
 * The body of a claim or a company expense. Sent as multipart (a receipt
 * photo rides along), so every value arrives as text: the amount is parsed
 * here and written back as a number.
 */
export function validateExpenseInput(req, res, next) {
  const body = req.body || {};
  const amount = Number(String(body.amount ?? "").replace(/,/g, ""));

  if (!body.date || Number.isNaN(Date.parse(body.date))) {
    throw new ApiError(400, "Pick the date of the expense.");
  }
  if (new Date(body.date).getTime() > Date.now() + DAY_MS) {
    throw new ApiError(400, "The date cannot be in the future.");
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new ApiError(400, "Enter an amount greater than 0.");
  }
  if (amount > 10000000) {
    throw new ApiError(400, "That amount is too large. Check the number.");
  }
  if (!EXPENSE_CATEGORIES.includes(body.category)) {
    throw new ApiError(400, "Pick a category.");
  }
  if (!PAYMENT_MODES.includes(body.paymentMode)) {
    throw new ApiError(400, "Pick how it was paid.");
  }
  for (const key of ["customerId", "projectId"]) {
    if (body[key] === "" || body[key] === "null") body[key] = null;
    if (body[key] && !mongoose.isValidObjectId(body[key])) {
      throw new ApiError(400, `${key === "customerId" ? "Customer" : "Project"} is not valid.`);
    }
  }
  if (Array.isArray(body.employeeId) || (body.employeeId && !mongoose.isValidObjectId(body.employeeId))) {
    throw new ApiError(400, "Pick a staff member from the list.");
  }
  if (body.paidTo && String(body.paidTo).length > 200) {
    throw new ApiError(400, "Paid to is too long.");
  }
  if (body.notes && String(body.notes).length > 1000) {
    throw new ApiError(400, "Notes are too long (1000 characters at most).");
  }

  req.body.amount = Math.round(amount * 100) / 100;
  next();
}

export function validateListQuery(req, res, next) {
  const { scope, status, category, from, to } = req.query;

  if (scope && !["own", "team", "all"].includes(scope)) {
    throw new ApiError(400, "scope must be one of: own, team, all");
  }
  if (status && !EXPENSE_STATUSES.includes(status)) {
    throw new ApiError(400, `status must be one of: ${EXPENSE_STATUSES.join(", ")}`);
  }
  if (category && !EXPENSE_CATEGORIES.includes(category)) {
    throw new ApiError(400, `category must be one of: ${EXPENSE_CATEGORIES.join(", ")}`);
  }
  if ((from && !isDay(from)) || (to && !isDay(to))) {
    throw new ApiError(400, "from and to must be dates (YYYY-MM-DD)");
  }
  if (from && to && from > to) {
    throw new ApiError(400, "from must be on or before to");
  }
  next();
}

export function validateRejectInput(req, res, next) {
  if (!req.body?.reason || !String(req.body.reason).trim()) {
    throw new ApiError(400, "Say why the claim is rejected, so the person knows what to fix.");
  }
  next();
}
