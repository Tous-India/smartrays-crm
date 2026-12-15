import mongoose from "mongoose";
import { EXPENSE_CATEGORIES, EXPENSE_KINDS, EXPENSE_STATUSES, PAYMENT_MODES } from "./expense.constants.js";

/**
 * One expense: money the company paid out (2026-12-07). Either a company
 * expense recorded by the office, or a staff claim that waits for a manager or
 * admin. Money Out = approved expenses only. Payroll never reads this
 * collection: an approved claim is listed on the employee's record and marked
 * "paid back" by hand. It never changes a salary.
 */
const expenseSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: EXPENSE_KINDS, required: true },
    date: { type: Date, required: true },
    amount: { type: Number, required: true, min: 0.01 },
    category: { type: String, enum: EXPENSE_CATEGORIES, required: true },
    paidTo: { type: String, trim: true, default: null },
    paymentMode: { type: String, enum: PAYMENT_MODES, required: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", default: null },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", default: null },
    notes: { type: String, trim: true, default: null },
    // Private photo (like site-visit photos): only ever shown through a
    // short-lived signed link.
    receiptPublicId: { type: String, default: null },
    // "pdf" for a PDF receipt (owner, 15 Dec 2026). Absent = a photo, which is
    // what every older receipt is.
    receiptFormat: { type: String, enum: ["pdf"], default: undefined },
    // Who spent the money and is owed it back (claims only). `recordedBy` is
    // who entered it: someone else when the office filed it for them.
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: EXPENSE_STATUSES, required: true },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    decidedAt: { type: Date, default: null },
    rejectionReason: { type: String, trim: true, default: null },
    // An approved claim, once the office has handed the money back.
    paidBackAt: { type: Date, default: null },
    paidBackBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    // Soft delete, as for payments: a money record is never removed.
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    deletionReason: { type: String, trim: true, default: null },
  },
  { timestamps: true }
);

expenseSchema.index({ date: -1 });
expenseSchema.index({ employeeId: 1, date: -1 });
expenseSchema.index({ status: 1, date: -1 });

const Expense = mongoose.model("Expense", expenseSchema);

export default Expense;
