import mongoose from "mongoose";
import ApiError from "../../utils/ApiError.js";
import { can } from "../../helpers/permission.helper.js";
import { uploadExpenseReceipt, signedExpenseReceiptUrl } from "../../services/cloudinary.service.js";
import { detectImageType } from "../ticket/publicComplaint.service.js";
import { createNotification } from "../notification/notification.service.js";
import { resolveOwnershipFilter } from "../customer/customer.service.js";
import Expense from "./expense.model.js";
import User from "../user/user.model.js";
import Customer from "../customer/customer.model.js";
import Project from "../project/project.model.js";
import Service from "../service/service.model.js";
import Visit from "../visit/visit.model.js";
import Payment from "../payment/payment.model.js";
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABELS, OFFICE_RECEIPT_MAX_BYTES, PAYMENT_MODE_LABELS, RECEIPT_MAX_BYTES } from "./expense.constants.js";

/**
 * Expenses (2026-12-07). Two ways in:
 * - a CLAIM: a staff member paid out of pocket (fuel, a part from a local
 *   shop) and asks to be paid back. It waits for their manager or an admin.
 *   The receipt is required: that is what the approver checks. The office
 *   (canFileForOthers) may also file one FOR a staff member (15 Dec 2026).
 * - a COMPANY expense: the office paid (a supplier, rent), entered by someone
 *   with `expenses.record`. It is Money Out at once.
 *
 * Who sees what, all with the existing permission system:
 * - `view`: your own claims;
 * - `view_team`: your direct reports' claims (managerId);
 * - `view_all`: everything, plus the owner's Money In vs Out.
 * Approving needs `approve`. A manager decides only for their own direct
 * reports; whoever sees every claim decides any; nobody decides their own.
 *
 * Payroll is untouched by design: an approved claim is listed on the
 * employee's record and marked "paid back" by hand.
 */

const INDIA = "Asia/Kolkata";

function toObjectId(id) {
  return mongoose.isValidObjectId(id) ? new mongoose.Types.ObjectId(String(id)) : null;
}

/**
 * Who files a claim for someone else (owner, 15 Dec 2026): whoever decides,
 * records and sees every claim — the admin and the accountant. A manager holds
 * only `approve` (for their own team), so files only their own.
 */
export function canFileForOthers(user) {
  return ["approve", "record", "view_all"].every((action) => can(user, "expenses", action));
}

function present(expense) {
  const plain = typeof expense.toObject === "function" ? expense.toObject() : expense;
  const { receiptPublicId, receiptFormat, ...rest } = plain;
  const isPdf = receiptFormat === "pdf";

  return {
    ...rest,
    categoryLabel: EXPENSE_CATEGORY_LABELS[plain.category] || plain.category,
    paymentModeLabel: PAYMENT_MODE_LABELS[plain.paymentMode] || plain.paymentMode,
    hasReceipt: Boolean(receiptPublicId),
    // receiptUrl is always a picture (installed apps draw it); a PDF has its own link.
    receiptUrl: receiptPublicId && !isPdf ? signedExpenseReceiptUrl(receiptPublicId) : null,
    receiptPdfUrl: receiptPublicId && isPdf ? signedExpenseReceiptUrl(receiptPublicId, { format: "pdf" }) : null,
  };
}

const POPULATE = [
  { path: "employeeId", select: "name" },
  { path: "recordedBy", select: "name" },
  { path: "decidedBy", select: "name" },
  { path: "paidBackBy", select: "name" },
  { path: "customerId", select: "companyName" },
  { path: "projectId", select: "name" },
];

async function directReportIds(managerId) {
  const reports = await User.find({ managerId }).select("_id");
  return reports.map((user) => user._id);
}

/**
 * The customers and projects a person may link an expense to. Anyone who can
 * see customers gets the ones in their own scope. Field staff, who have no
 * customer list, get the customers of the site visits they were sent on and
 * of the projects they work on, so a fuel claim can still name the site.
 */
export async function getLinkOptions(requestingUser) {
  const seesAll = requestingUser.role === "admin" || canFileForOthers(requestingUser);
  const projectFilter = seesAll
    ? {}
    : { $or: [{ projectManagerId: requestingUser._id }, { teamMemberIds: requestingUser._id }] };
  const projects = await Project.find(projectFilter).select("name customerId").sort({ name: 1 }).lean();

  let customerFilter;
  if (seesAll) {
    customerFilter = {};
  } else {
    const ids = new Set(projects.map((project) => String(project.customerId)).filter(Boolean));
    const services = await Service.find({ assignedToId: requestingUser._id }).select("_id").lean();
    if (services.length) {
      const visits = await Visit.find({ serviceId: { $in: services.map((service) => service._id) } }).select("customerId").lean();
      visits.forEach((visit) => ids.add(String(visit.customerId)));
    }
    const or = [{ _id: { $in: [...ids].map(toObjectId).filter(Boolean) } }];
    if (can(requestingUser, "customers", "view")) {
      or.push(await resolveOwnershipFilter(requestingUser));
    }
    customerFilter = { $or: or };
  }
  const customers = await Customer.find(customerFilter).select("companyName").sort({ companyName: 1 }).lean();

  return {
    customers: customers.map((customer) => ({ _id: customer._id, name: customer.companyName })),
    projects: projects.map((project) => ({ _id: project._id, name: project.name, customerId: project.customerId })),
  };
}

async function checkLinks({ customerId, projectId }, requestingUser) {
  if (!customerId && !projectId) {
    return { customerId: null, projectId: null };
  }

  const options = await getLinkOptions(requestingUser);
  let project = null;

  if (projectId) {
    project = options.projects.find((option) => String(option._id) === String(projectId));
    if (!project) {
      throw new ApiError(400, "Pick a project from the list.");
    }
  }

  const resolvedCustomerId = customerId || (project ? project.customerId : null);

  if (customerId && !options.customers.some((option) => String(option._id) === String(customerId))) {
    throw new ApiError(400, "Pick a customer from the list.");
  }
  if (project && resolvedCustomerId && String(project.customerId) !== String(resolvedCustomerId)) {
    throw new ApiError(400, "That project belongs to a different customer.");
  }

  return { customerId: resolvedCustomerId || null, projectId: project ? project._id : null };
}

/** The receipt's real type, read from its bytes — never from its name. */
function receiptType(buffer) {
  return buffer.subarray(0, 5).toString("latin1") === "%PDF-" ? "application/pdf" : detectImageType(buffer);
}

async function storeReceipt(file, { filedByOffice = false } = {}) {
  if (!file?.buffer) {
    return { receiptPublicId: null };
  }
  if (file.size > RECEIPT_MAX_BYTES) {
    throw new ApiError(400, "That photo is too large.");
  }
  if (filedByOffice && file.size > OFFICE_RECEIPT_MAX_BYTES) {
    throw new ApiError(400, "The receipt must be smaller than 5 MB.");
  }
  const type = receiptType(file.buffer);
  if (!type) {
    throw new ApiError(400, "The receipt must be a photo (JPEG, PNG or WebP) or a PDF.");
  }
  const { publicId } = await uploadExpenseReceipt(file.buffer, type);
  return { receiptPublicId: publicId, ...(type === "application/pdf" && { receiptFormat: "pdf" }) };
}

/** Whose claim it is: the caller's own, or the staff member the office named. */
async function resolveClaimant(employeeId, requestingUser) {
  if (!employeeId || String(employeeId) === String(requestingUser._id)) {
    return requestingUser;
  }
  if (!canFileForOthers(requestingUser)) {
    throw new ApiError(403, "You can only claim for yourself.");
  }
  const employee = await User.findOne({ _id: employeeId, role: { $ne: "customer" }, isActive: { $ne: false } }).select("name managerId");
  if (!employee) {
    throw new ApiError(400, "Pick a staff member from the list.");
  }
  return employee;
}

function baseFields(payload) {
  return {
    date: new Date(payload.date),
    amount: Number(payload.amount),
    category: payload.category,
    paidTo: payload.paidTo?.trim() || null,
    paymentMode: payload.paymentMode,
    notes: payload.notes?.trim() || null,
  };
}

/**
 * POST /expenses/claims — my own claim, or (`employeeId`, office only) one for
 * a staff member; `recordedBy` keeps who entered it. Receipt required. Either
 * way it waits for approval like any claim.
 */
export async function submitClaim(payload, file, requestingUser) {
  const claimant = await resolveClaimant(payload.employeeId, requestingUser);
  if (!file?.buffer) {
    throw new ApiError(400, "Add a photo of the receipt.");
  }
  const links = await checkLinks(payload, requestingUser);
  const receipt = await storeReceipt(file, { filedByOffice: Boolean(payload.employeeId) });

  const expense = await Expense.create({
    ...baseFields(payload),
    ...links,
    ...receipt,
    kind: "claim",
    employeeId: claimant._id,
    recordedBy: requestingUser._id,
    status: "pending",
  });

  await notifyClaimSubmitted(expense, claimant, requestingUser);
  return getExpense(expense._id, requestingUser);
}

/** POST /expenses — a company expense, Money Out at once. Receipt optional. */
export async function recordExpense(payload, file, requestingUser) {
  const links = await checkLinks(payload, requestingUser);
  const receipt = await storeReceipt(file);

  const expense = await Expense.create({
    ...baseFields(payload),
    ...links,
    ...receipt,
    kind: "company",
    employeeId: null,
    recordedBy: requestingUser._id,
    status: "approved",
    decidedBy: requestingUser._id,
    decidedAt: new Date(),
  });

  return getExpense(expense._id, requestingUser);
}

/**
 * The Mongo filter for a scope, or 403 when the caller lacks that scope's
 * grant. `own`: my claims. `team`: my direct reports' claims. `all`: every
 * expense, company ones included.
 */
async function scopeFilter(scope, requestingUser) {
  if (scope === "all") {
    if (!can(requestingUser, "expenses", "view_all")) {
      throw new ApiError(403, "You do not have permission to see every expense");
    }
    return {};
  }
  if (scope === "team") {
    if (!can(requestingUser, "expenses", "view_team")) {
      throw new ApiError(403, "You do not have permission to see your team's expenses");
    }
    return { kind: "claim", employeeId: { $in: await directReportIds(requestingUser._id) } };
  }
  if (!can(requestingUser, "expenses", "view")) {
    throw new ApiError(403, "You do not have permission to see expenses");
  }
  return { kind: "claim", employeeId: requestingUser._id };
}

function dateRange(from, to) {
  const range = {};
  if (from) range.$gte = new Date(`${from}T00:00:00+05:30`);
  if (to) range.$lte = new Date(`${to}T23:59:59.999+05:30`);
  return Object.keys(range).length ? { date: range } : {};
}

export async function findExpenses(filters, requestingUser) {
  const scope = filters.scope || "own";
  const query = {
    ...(await scopeFilter(scope, requestingUser)),
    ...dateRange(filters.from, filters.to),
    isDeleted: { $ne: true },
  };
  if (filters.status) query.status = filters.status;
  if (filters.category) query.category = filters.category;
  if (filters.kind && scope === "all") query.kind = filters.kind;
  if (filters.customerId) query.customerId = toObjectId(filters.customerId);
  if (filters.projectId) query.projectId = toObjectId(filters.projectId);
  // One person's claims, inside the scope already chosen: a manager naming
  // someone outside their team gets nothing back (no claim has a null
  // employeeId). `own` ignores it.
  if (filters.employeeId && scope === "all") {
    query.employeeId = toObjectId(filters.employeeId);
  } else if (filters.employeeId && scope === "team") {
    const inTeam = query.employeeId.$in.some((id) => String(id) === String(filters.employeeId));
    query.employeeId = inTeam ? toObjectId(filters.employeeId) : null;
  }

  return Expense.find(query).sort({ date: -1, createdAt: -1 }).populate(POPULATE);
}

/** GET /expenses — the list plus totals for the same filters. */
export async function listExpenses(filters, requestingUser) {
  const records = await findExpenses(filters, requestingUser);
  const items = records.map(present);
  const sum = (status) => items.filter((item) => item.status === status).reduce((total, item) => total + item.amount, 0);

  return {
    items,
    total: items.length,
    totals: {
      approved: sum("approved"),
      pending: sum("pending"),
      rejected: sum("rejected"),
      owedBack: items
        .filter((item) => item.kind === "claim" && item.status === "approved" && !item.paidBackAt)
        .reduce((total, item) => total + item.amount, 0),
    },
  };
}

async function loadExpense(expenseId) {
  if (!mongoose.isValidObjectId(expenseId)) {
    throw new ApiError(404, "Expense not found");
  }
  const expense = await Expense.findOne({ _id: expenseId, isDeleted: { $ne: true } });
  if (!expense) {
    throw new ApiError(404, "Expense not found");
  }
  return expense;
}

/** Can this person see this one expense? 404 when not, so ids do not leak. */
async function ensureVisible(expense, requestingUser) {
  if (can(requestingUser, "expenses", "view_all")) return;
  const employeeId = expense.employeeId ? String(expense.employeeId._id || expense.employeeId) : null;
  if (employeeId && employeeId === String(requestingUser._id) && can(requestingUser, "expenses", "view")) return;
  if (employeeId && can(requestingUser, "expenses", "view_team")) {
    const employee = await User.findById(employeeId).select("managerId");
    if (employee && String(employee.managerId) === String(requestingUser._id)) return;
  }
  throw new ApiError(404, "Expense not found");
}

export async function getExpense(expenseId, requestingUser) {
  const expense = await loadExpense(expenseId);
  await ensureVisible(expense, requestingUser);
  await expense.populate(POPULATE);
  return present(expense);
}

/**
 * A manager decides only for their own direct reports, and nobody decides
 * their own claim — the admin neither (owner's rule, 15 Dec 2026, now that the
 * office can file one for anybody): another admin or the accountant does.
 */
async function ensureCanDecide(expense, requestingUser) {
  if (!can(requestingUser, "expenses", "approve")) {
    throw new ApiError(403, "You do not have permission to approve expenses");
  }
  if (expense.kind !== "claim") {
    throw new ApiError(400, "Only a staff claim needs approval.");
  }
  if (expense.status !== "pending") {
    throw new ApiError(409, `This claim was already ${expense.status}.`);
  }
  if (String(expense.employeeId) === String(requestingUser._id)) {
    throw new ApiError(403, "You cannot approve your own claim.");
  }
  // Whoever sees every claim (the accountant, 2026-12-11) decides any of
  // them; a team approver decides only their own team's.
  if (can(requestingUser, "expenses", "view_all")) return;
  const employee = await User.findById(expense.employeeId).select("managerId");
  if (!employee || String(employee.managerId) !== String(requestingUser._id)) {
    throw new ApiError(403, "You can only decide claims from your own team.");
  }
}

export async function approveExpense(expenseId, requestingUser) {
  const expense = await loadExpense(expenseId);
  await ensureCanDecide(expense, requestingUser);

  expense.status = "approved";
  expense.decidedBy = requestingUser._id;
  expense.decidedAt = new Date();
  await expense.save();

  await notifyDecision(expense, requestingUser);
  return getExpense(expense._id, requestingUser);
}

export async function rejectExpense(expenseId, { reason }, requestingUser) {
  const expense = await loadExpense(expenseId);
  await ensureCanDecide(expense, requestingUser);

  expense.status = "rejected";
  expense.decidedBy = requestingUser._id;
  expense.decidedAt = new Date();
  expense.rejectionReason = reason.trim();
  await expense.save();

  await notifyDecision(expense, requestingUser);
  return getExpense(expense._id, requestingUser);
}

/** POST /expenses/:id/paid-back — the office handed the money back. */
export async function markPaidBack(expenseId, requestingUser) {
  const expense = await loadExpense(expenseId);
  if (expense.kind !== "claim" || expense.status !== "approved") {
    throw new ApiError(400, "Only an approved claim can be marked paid back.");
  }
  if (expense.paidBackAt) {
    throw new ApiError(409, "This claim is already marked paid back.");
  }
  expense.paidBackAt = new Date();
  expense.paidBackBy = requestingUser._id;
  await expense.save();

  if (String(expense.employeeId) !== String(requestingUser._id)) {
    await createNotification(
      expense.employeeId,
      "expense_paid_back",
      `Your ${EXPENSE_CATEGORY_LABELS[expense.category]} claim of ₹${formatAmount(expense.amount)} was paid back`,
      { module: "expenses", id: expense._id }
    );
  }
  return getExpense(expense._id, requestingUser);
}

/**
 * DELETE /expenses/:id — soft. The claimant may withdraw their own claim while
 * it waits; anything else needs `expenses.delete`.
 */
export async function deleteExpense(expenseId, { reason }, requestingUser) {
  const expense = await loadExpense(expenseId);
  const ownPending =
    expense.kind === "claim" && expense.status === "pending" && String(expense.employeeId) === String(requestingUser._id);

  if (!ownPending && !can(requestingUser, "expenses", "delete")) {
    if (expense.kind === "claim" && String(expense.employeeId) === String(requestingUser._id)) {
      throw new ApiError(403, "This claim was already decided, so only an admin can remove it.");
    }
    throw new ApiError(403, "You do not have permission to delete expenses");
  }

  expense.isDeleted = true;
  expense.deletedAt = new Date();
  expense.deletedBy = requestingUser._id;
  expense.deletionReason = reason?.trim() || (ownPending ? "Withdrawn by the claimant" : null);
  await expense.save();
}

function formatAmount(amount) {
  return Number(amount).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

async function notifyClaimSubmitted(expense, employee, enteredBy) {
  const recipientIds = new Set();
  if (employee.managerId) recipientIds.add(String(employee.managerId));
  const admins = await User.find({ role: "admin" }).select("_id");
  admins.forEach((admin) => recipientIds.add(String(admin._id)));
  recipientIds.delete(String(employee._id));
  recipientIds.delete(String(enteredBy._id));

  if (String(enteredBy._id) !== String(employee._id)) {
    await createNotification(
      employee._id,
      "expense_filed_for_you",
      `${enteredBy.name} entered a claim for you: ₹${formatAmount(expense.amount)}, ${EXPENSE_CATEGORY_LABELS[expense.category]}`,
      { module: "expenses", id: expense._id }
    );
  }

  const message = `${employee.name} claimed ₹${formatAmount(expense.amount)} for ${EXPENSE_CATEGORY_LABELS[expense.category]}`;
  await Promise.all(
    [...recipientIds].map((userId) => createNotification(userId, "expense_claimed", message, { module: "expenses", id: expense._id }))
  );
}

async function notifyDecision(expense, decider) {
  if (String(expense.employeeId) === String(decider._id)) return;
  const approved = expense.status === "approved";
  const reason = !approved && expense.rejectionReason ? ` — ${expense.rejectionReason}` : "";
  const message = `Your ${EXPENSE_CATEGORY_LABELS[expense.category]} claim of ₹${formatAmount(expense.amount)} was ${approved ? "approved" : "rejected"}${reason}`;
  await createNotification(expense.employeeId, approved ? "expense_approved" : "expense_rejected", message, {
    module: "expenses",
    id: expense._id,
  });
}

/**
 * The owner's Money In vs Out (GET /expenses/summary). Money In = every
 * payment received (not deleted): project receipts PLUS the older payments
 * that have no project, which the breakdown shows as "Other payments"
 * (owner, 2026-12-12). Money Out = approved expenses linked to a project
 * (Part 3, 2026-12-11); older non-project expenses are not counted. Display
 * only: nothing is written to any payment or expense. Months are India months. Needs `expenses.view_all` AND
 * `payments.view`, because it shows both.
 */
export async function moneySummary({ from, to }, requestingUser) {
  if (!can(requestingUser, "expenses", "view_all") || !can(requestingUser, "payments", "view")) {
    throw new ApiError(403, "You do not have permission to see Money In vs Out");
  }

  const range = dateRange(from, to);
  const month = { $dateToString: { format: "%Y-%m", date: "$date", timezone: INDIA } };
  const outMatch = { ...range, isDeleted: { $ne: true }, status: "approved", projectId: { $ne: null } };
  // Every live payment, project or not (owner, 2026-12-12).
  const inMatch = { ...range, isDeleted: { $ne: true } };

  const [inByMonth, outByMonth, outByCategory, inByCustomer, outByCustomer, outByProject, inBySource] = await Promise.all([
    Payment.aggregate([{ $match: inMatch }, { $group: { _id: month, total: { $sum: "$amount" } } }]),
    Expense.aggregate([{ $match: outMatch }, { $group: { _id: month, total: { $sum: "$amount" } } }]),
    Expense.aggregate([{ $match: outMatch }, { $group: { _id: "$category", total: { $sum: "$amount" }, count: { $sum: 1 } } }]),
    Payment.aggregate([
      { $match: inMatch },
      { $group: { _id: { customerId: "$customerId", manual: "$manualClientName" }, total: { $sum: "$amount" } } },
    ]),
    Expense.aggregate([{ $match: { ...outMatch, customerId: { $ne: null } } }, { $group: { _id: "$customerId", total: { $sum: "$amount" } } }]),
    Expense.aggregate([{ $match: { ...outMatch, projectId: { $ne: null } } }, { $group: { _id: "$projectId", total: { $sum: "$amount" } } }]),
    Payment.aggregate([
      { $match: inMatch },
      { $group: { _id: { $cond: [{ $ifNull: ["$projectId", false] }, "project", "other"] }, total: { $sum: "$amount" } } },
    ]),
  ]);

  const months = new Map();
  const monthRow = (key) => {
    if (!months.has(key)) months.set(key, { month: key, moneyIn: 0, moneyOut: 0 });
    return months.get(key);
  };
  inByMonth.forEach((row) => (monthRow(row._id).moneyIn = row.total));
  outByMonth.forEach((row) => (monthRow(row._id).moneyOut = row.total));
  const byMonth = [...months.values()]
    .map((row) => ({ ...row, net: row.moneyIn - row.moneyOut }))
    .sort((a, b) => b.month.localeCompare(a.month));

  const byCategory = EXPENSE_CATEGORIES.map((category) => {
    const row = outByCategory.find((item) => item._id === category);
    return { category, label: EXPENSE_CATEGORY_LABELS[category], total: row?.total || 0, count: row?.count || 0 };
  });

  const customerIds = [
    ...inByCustomer.map((row) => row._id.customerId).filter(Boolean),
    ...outByCustomer.map((row) => row._id),
  ];
  const customers = await Customer.find({ _id: { $in: customerIds } }).select("companyName").lean();
  const customerName = (id) => customers.find((customer) => String(customer._id) === String(id))?.companyName || "Deleted customer";
  const perCustomer = new Map();
  const customerRow = (key, name) => {
    if (!perCustomer.has(key)) perCustomer.set(key, { customerId: key.startsWith("manual:") ? null : key, name, moneyIn: 0, moneyOut: 0 });
    return perCustomer.get(key);
  };
  inByCustomer.forEach((row) => {
    if (row._id.customerId) customerRow(String(row._id.customerId), customerName(row._id.customerId)).moneyIn += row.total;
    else customerRow(`manual:${row._id.manual || ""}`, row._id.manual ? `${row._id.manual} (no account)` : "No customer").moneyIn += row.total;
  });
  outByCustomer.forEach((row) => (customerRow(String(row._id), customerName(row._id)).moneyOut += row.total));
  const byCustomer = [...perCustomer.values()]
    .map((row) => ({ ...row, net: row.moneyIn - row.moneyOut }))
    .sort((a, b) => b.moneyIn + b.moneyOut - (a.moneyIn + a.moneyOut));

  const projects = await Project.find({ _id: { $in: outByProject.map((row) => row._id) } })
    .select("name customerId")
    .populate("customerId", "companyName")
    .lean();
  const byProject = outByProject
    .map((row) => {
      const project = projects.find((item) => String(item._id) === String(row._id));
      return {
        projectId: row._id,
        name: project?.name || "Deleted project",
        customerName: project?.customerId?.companyName || null,
        moneyOut: row.total,
      };
    })
    .sort((a, b) => b.moneyOut - a.moneyOut);

  const totalIn = byMonth.reduce((sum, row) => sum + row.moneyIn, 0);
  const totalOut = byMonth.reduce((sum, row) => sum + row.moneyOut, 0);

  const sourceTotal = (key) => inBySource.find((row) => row._id === key)?.total || 0;
  const moneyInBreakdown = { projectReceipts: sourceTotal("project"), otherPayments: sourceTotal("other") };

  return {
    from: from || null,
    to: to || null,
    totals: { moneyIn: totalIn, moneyOut: totalOut, net: totalIn - totalOut },
    moneyInBreakdown,
    byMonth,
    byCategory,
    byCustomer,
    byProject,
  };
}
