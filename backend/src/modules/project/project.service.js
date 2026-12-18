import mongoose from "mongoose";
import ApiError from "../../utils/ApiError.js";
import { can } from "../../helpers/permission.helper.js";
import { createNotification } from "../notification/notification.service.js";
import Project from "./project.model.js";
import Payment from "../payment/payment.model.js";
import Expense from "../expense/expense.model.js";
import Customer from "../customer/customer.model.js";
import User from "../user/user.model.js";
import { EXPENSE_CATEGORIES, PAYMENT_MODES } from "../expense/expense.constants.js";
import { DEFAULT_GST, projectMoney } from "./projectMoney.js";
import { checkProof, cleanReference, storeProof, withProofs } from "../payment/paymentProof.js";
import { recordAudit, diffFields, snapshot } from "../audit/audit.service.js";
import { ANY_DELETE_STATE } from "../../utils/softDelete.plugin.js";
import { INCLUDE_DELETED_CUSTOMER, labelPopulatedCustomer } from "../customer/deletedCustomerLabel.js";

/**
 * Projects have no org-hierarchy "own team" concept the way Leads/Customers
 * do (via managerId) — a project's own team IS teamMemberIds/projectManagerId,
 * so that's the scoping boundary: admin sees everything, everyone else sees
 * only projects where they're the manager or a listed team member.
 *
 * Owner, Part 3 (2026-12-11): whoever handles money (payments.view, e.g. the
 * accountant) sees every project, and a project's sales person sees it too.
 */
function resolveProjectVisibilityFilter(requestingUser) {
  if (requestingUser.role === "admin" || can(requestingUser, "payments", "view")) {
    return {};
  }

  return {
    $or: [
      { projectManagerId: requestingUser._id },
      { teamMemberIds: requestingUser._id },
      { salesPersonId: requestingUser._id },
    ],
  };
}

/**
 * Project money (amounts, GST, receipts, expenses, profit) is for whoever
 * handles money (payments.view) or runs projects (projects.create) — the
 * same rule the Projects page uses to open at all. Anyone else who can see
 * a project (an employee on its team) gets the job without the money
 * (audit 15 Dec 2026: the API sent profit to team members).
 */
export function canSeeProjectMoney(requestingUser) {
  return (
    requestingUser.role === "admin" ||
    can(requestingUser, "payments", "view") ||
    can(requestingUser, "projects", "create")
  );
}

const MONEY_FIELDS = ["money", "receipts", "expenses", "baseAmount", "gst", "pendingDueDate", "dueReminderSentFor"];

/** The project as this person may see it. */
export function forViewer(project, requestingUser) {
  if (canSeeProjectMoney(requestingUser)) return project;
  const plain = typeof project?.toObject === "function" ? project.toObject() : { ...project };
  MONEY_FIELDS.forEach((field) => delete plain[field]);
  return plain;
}

const PEOPLE = "name";
const isId = (value) => mongoose.Types.ObjectId.isValid(String(value || ""));
const round2 = (value) => Math.round(value * 100) / 100;

/**
 * Receipts and expenses of many projects at once, grouped by project id. The
 * receipts still carry the proof's storage id: send them through withProofs.
 */
async function moneyRows(projectIds) {
  const [receipts, expenses] = await Promise.all([
    Payment.find({ projectId: { $in: projectIds }, isDeleted: { $ne: true } })
      .select("projectId amount date paymentMode referenceNo proofType notes recordedBy collectedBy +proofPublicId")
      .sort({ date: -1 })
      .lean(),
    Expense.find({ projectId: { $in: projectIds }, isDeleted: { $ne: true }, status: "approved" })
      .select("projectId amount date category paidTo paymentMode notes kind")
      .sort({ date: -1 })
      .lean(),
  ]);
  const group = (rows) => {
    const map = new Map();
    rows.forEach((row) => {
      const key = String(row.projectId);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(row);
    });
    return map;
  };
  return { receipts: group(receipts), expenses: group(expenses) };
}

function withMoney(project, rows, now = new Date()) {
  const key = String(project._id);
  return { ...project, money: projectMoney(project, rows.receipts.get(key) || [], rows.expenses.get(key) || [], now) };
}

/**
 * Filters (all optional): status (active | completed | paused, or "ongoing"
 * = active + paused), customerId, salesPersonId, projectManagerId, search
 * (project, customer or site) and overdue ("true").
 */
export async function listProjects(requestingUser, query = {}) {
  const filter = { ...resolveProjectVisibilityFilter(requestingUser) };
  if (query.status === "ongoing") filter.status = { $in: ["active", "paused"] };
  else if (["active", "completed", "paused"].includes(query.status)) filter.status = query.status;
  for (const field of ["customerId", "salesPersonId", "projectManagerId"]) {
    if (query[field] && isId(query[field])) filter[field] = query[field];
  }

  const found = await Project.find(filter)
    .populate(INCLUDE_DELETED_CUSTOMER)
    .populate("projectManagerId", PEOPLE)
    .populate("salesPersonId", PEOPLE)
    .sort({ createdAt: -1 })
    .lean();
  // A deleted customer's projects still list, named "… (Customer deleted)" (18 Dec 2026).
  const projects = found.map(labelPopulatedCustomer);
  const rows = await moneyRows(projects.map((project) => project._id));

  // The same two filters the table applies as you type, so its download matches.
  const words = String(query.search || "").trim().toLowerCase();
  const overdueOnly = String(query.overdue) === "true";
  const matches = (project) =>
    [project.name, project.customerId?.companyName, project.site].some((text) => String(text || "").toLowerCase().includes(words));
  return projects
    .map((project) => withMoney(project, rows))
    .filter((project) => (!words || matches(project)) && (!overdueOnly || project.money.overdue));
}

/**
 * 404 (not 403) for a project that exists but is outside scope, matching the
 * Leads/Customer/Location/User precedent — the route-level `projects.view`
 * gate is what turns away a caller with no grant at all; this only narrows
 * what a caller who DOES hold that grant can actually see.
 */
export async function getProjectById(projectId, requestingUser) {
  const filter = resolveProjectVisibilityFilter(requestingUser);
  const project = await Project.findOne({ _id: projectId, ...filter });

  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  return project;
}

/** One project with its receipts, expenses and money (the Projects tab). */
export async function getProjectDetail(projectId, requestingUser) {
  if (!isId(projectId)) throw new ApiError(404, "Project not found");
  const found = await Project.findOne({ _id: projectId, ...resolveProjectVisibilityFilter(requestingUser) })
    .populate(INCLUDE_DELETED_CUSTOMER)
    .populate("projectManagerId", PEOPLE)
    .populate("salesPersonId", PEOPLE)
    .populate("teamMemberIds", PEOPLE)
    .lean();
  if (!found) throw new ApiError(404, "Project not found");
  const project = labelPopulatedCustomer(found);

  const rows = await moneyRows([project._id]);
  const key = String(project._id);
  return {
    ...withMoney(project, rows),
    receipts: await withProofs(rows.receipts.get(key) || [], requestingUser),
    expenses: rows.expenses.get(key) || [],
  };
}

const STATUS_VALUES = ["active", "completed", "paused"];

function cleanGst(gst) {
  if (typeof gst !== "object" || gst === null || !["single", "split"].includes(gst.mode)) {
    throw new ApiError(400, "GST must be single (one rate) or split");
  }
  const pct = (value, name) => {
    if (value == null || value === "") return undefined;
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0 || number > 100) throw new ApiError(400, `${name} must be between 0 and 100`);
    return number;
  };
  if (gst.mode === "single") {
    const rate = pct(gst.rate, "GST rate");
    if (rate === undefined) throw new ApiError(400, "GST rate is required");
    return { mode: "single", rate };
  }
  return {
    mode: "split",
    splitLowPercent: pct(gst.splitLowPercent, "Split share") ?? DEFAULT_GST.splitLowPercent,
    lowRate: pct(gst.lowRate, "Low GST rate") ?? DEFAULT_GST.lowRate,
    highRate: pct(gst.highRate, "High GST rate") ?? DEFAULT_GST.highRate,
  };
}

async function checkUser(id, label) {
  if (!id) return null;
  if (!isId(id) || !(await User.exists({ _id: id }))) throw new ApiError(400, `${label} not found`);
  return id;
}

/** The fields a create or an edit may set, checked. Only fields that were sent. */
async function projectFields(body, { creating }) {
  const out = {};
  if (creating || body.name !== undefined) {
    if (!String(body.name || "").trim()) throw new ApiError(400, "Project name is required");
    out.name = String(body.name).trim();
  }
  if (body.site !== undefined) out.site = String(body.site || "").trim();
  if (body.notes !== undefined) out.notes = String(body.notes || "").trim();
  if (body.systemSizeKw !== undefined && body.systemSizeKw !== null && body.systemSizeKw !== "") {
    const size = Number(body.systemSizeKw);
    if (!Number.isFinite(size) || size < 0) throw new ApiError(400, "System size must be a positive number");
    out.systemSizeKw = size;
  }
  if (body.baseAmount !== undefined) {
    const amount = Number(body.baseAmount);
    if (body.baseAmount === null || body.baseAmount === "" || !Number.isFinite(amount) || amount < 0) {
      throw new ApiError(400, "Base amount must be a positive number");
    }
    out.baseAmount = amount;
  } else if (creating) {
    throw new ApiError(400, "Base amount (before GST) is required");
  }
  if (body.gst !== undefined) out.gst = cleanGst(body.gst);
  else if (creating) out.gst = { mode: "split", splitLowPercent: 70, lowRate: 5, highRate: 18 };
  if (body.status !== undefined) {
    if (!STATUS_VALUES.includes(body.status)) throw new ApiError(400, "Status must be active, paused or completed");
    out.status = body.status;
  }
  if (body.pendingDueDate !== undefined) {
    if (body.pendingDueDate === null || body.pendingDueDate === "") out.pendingDueDate = null;
    else {
      const due = new Date(body.pendingDueDate);
      if (Number.isNaN(due.getTime())) throw new ApiError(400, "Due date is not a valid date");
      out.pendingDueDate = due;
    }
  }
  if (creating || body.projectManagerId !== undefined) {
    if (!body.projectManagerId) throw new ApiError(400, "Project manager is required");
    out.projectManagerId = await checkUser(body.projectManagerId, "Project manager");
  }
  if (body.salesPersonId !== undefined) out.salesPersonId = await checkUser(body.salesPersonId, "Sales person");
  return out;
}

/**
 * Being put on a project is being given work (18 Dec 2026): the person is
 * told in the bell (and by push when their phone or browser is subscribed).
 * Never the person who made the change; never twice for one change.
 */
const PROJECT_ROLE_WORDS = {
  projectManagerId: "the project manager",
  salesPersonId: "the sales person",
  teamMemberIds: "on the team",
};
async function notifyProjectPeople(project, before, requestingUser) {
  const told = new Set([String(requestingUser._id)]);
  for (const field of ["projectManagerId", "salesPersonId"]) {
    const now = project[field] ? String(project[field]) : "";
    if (!now || now === (before[field] || "") || told.has(now)) continue;
    told.add(now);
    await createNotification(now, "project_assigned", `You are ${PROJECT_ROLE_WORDS[field]} for project "${project.name}"`, { module: "projects", id: project._id });
  }
}

export async function createProject(body, requestingUser) {
  if (!isId(body.customerId) || !(await Customer.exists({ _id: body.customerId }))) {
    throw new ApiError(400, "Customer not found");
  }
  const fields = await projectFields(body, { creating: true });

  const project = await Project.create({
    ...fields,
    customerId: body.customerId,
    // Projects from the Projects tab are one-time jobs (the owner's
    // "contract type: One-time"); AMC lives in its own tab.
    type: "onetime",
    createdBy: requestingUser._id,
  });
  await recordAudit({ actor: requestingUser, action: "created", entityType: "project", entityId: project._id, entityLabel: project.name });
  await notifyProjectPeople(project, {}, requestingUser);
  return getProjectDetail(project._id, requestingUser);
}

async function visibleProject(projectId, requestingUser) {
  if (!isId(projectId)) throw new ApiError(404, "Project not found");
  const project = await Project.findOne({ _id: projectId, ...resolveProjectVisibilityFilter(requestingUser) });
  if (!project) throw new ApiError(404, "Project not found");
  return project;
}

export async function updateProject(projectId, body, requestingUser) {
  const project = await visibleProject(projectId, requestingUser);
  const fields = await projectFields(body, { creating: false });

  // A new due date gets its own reminder.
  if (fields.pendingDueDate !== undefined && String(fields.pendingDueDate) !== String(project.pendingDueDate)) {
    project.dueReminderSentFor = null;
  }
  const before = snapshot(project);
  const peopleBefore = {
    projectManagerId: project.projectManagerId ? String(project.projectManagerId) : "",
    salesPersonId: project.salesPersonId ? String(project.salesPersonId) : "",
  };
  project.set(fields);
  await project.save();
  await notifyProjectPeople(project, peopleBefore, requestingUser);
  await recordAudit({
    actor: requestingUser,
    action: "updated",
    entityType: "project",
    entityId: project._id,
    entityLabel: project.name,
    changes: diffFields(before, snapshot(project), Object.keys(fields)),
  });
  return getProjectDetail(project._id, requestingUser);
}

function cleanAmountDate(body) {
  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0) throw new ApiError(400, "Amount must be more than 0");
  const date = body.date ? new Date(body.date) : new Date();
  if (Number.isNaN(date.getTime())) throw new ApiError(400, "Date is not a valid date");
  if (!PAYMENT_MODES.includes(body.paymentMode)) {
    throw new ApiError(400, `Mode must be one of: ${PAYMENT_MODES.join(", ")}`);
  }
  return { amount, date };
}

/**
 * `DELETE /projects/:id` (owner, 15 Dec 2026) — admin only (route). Hidden,
 * never removed. Its payments and expenses are money records of their own and
 * stay where they are.
 */
export async function deleteProject(projectId, requestingUser) {
  const project = await visibleProject(projectId, requestingUser);
  project.set({ isDeleted: true, deletedAt: new Date(), deletedBy: requestingUser._id, deleteReason: null });
  await project.save();
  await recordAudit({ actor: requestingUser, action: "deleted", entityType: "project", entityId: project._id, entityLabel: project.name });
}

/** `GET /projects/deleted` — admin only (route). Most recently deleted first. */
export async function listDeletedProjects() {
  return Project.find({ isDeleted: true })
    .sort({ deletedAt: -1 })
    // Named here so a deleted customer's project still says whose it was.
    .populate({ path: "customerId", select: "companyName", match: { isDeleted: ANY_DELETE_STATE } })
    .populate("deletedBy", "name email")
    .lean();
}

/** `POST /projects/:id/restore` — admin only (route). */
export async function restoreProject(projectId, requestingUser) {
  const project = isId(projectId) ? await Project.findOne({ _id: projectId, isDeleted: true }) : null;
  if (!project) throw new ApiError(404, "Deleted project not found");
  if (await Customer.exists({ _id: project.customerId, isDeleted: true })) {
    throw new ApiError(400, "This project's customer is deleted too. Restore the customer first.");
  }
  project.set({ isDeleted: false, deleteReason: null, restoredAt: new Date(), restoredBy: requestingUser._id });
  await project.save();
  await recordAudit({ actor: requestingUser, action: "restored", entityType: "project", entityId: project._id, entityLabel: project.name });
  return project;
}

/** The project a payment recorded on the Payments page is for, checked. */
export async function projectForPayment(projectId, customerId, amount, requestingUser) {
  const project = await visibleProject(projectId, requestingUser);
  if (String(project.customerId) !== String(customerId)) {
    throw new ApiError(400, "That project belongs to a different customer.");
  }
  await checkWithinPending(project, amount);
  return project;
}

async function checkWithinPending(project, amount) {
  // Never more than what is still pending (audit 15 Dec 2026: an extra zero
  // was saved, pending went to 0 and profit was overstated). A real change
  // in the deal is made by editing the project's amount first. A project
  // with no amount set at all (made from a contract) is not checked.
  const rows = await moneyRows([project._id]);
  const { pending } = withMoney(project.toObject(), rows).money;
  if (project.baseAmount != null && amount > pending + 0.005) {
    throw new ApiError(
      400,
      pending > 0
        ? `Only ${rupees(pending)} is pending on this project. If the deal changed, edit the project amount first.`
        : "Nothing is pending on this project. If the deal changed, edit the project amount first."
    );
  }
}

/**
 * Raising a recorded payment above what its project still has pending (owner,
 * 15 Dec 2026): a warning, not a block. The admin confirms and saves; anyone
 * else is told to ask the admin. Pending here is without this payment itself.
 */
export async function checkEditWithinPending(payment, amount, requestingUser, confirmed) {
  const isAdmin = requestingUser.role === "admin";
  if (!payment.projectId || (isAdmin && confirmed)) return;
  const project = await Project.findOne({ _id: payment.projectId });
  if (!project || project.baseAmount == null) return;

  const key = String(project._id);
  const rows = await moneyRows([project._id]);
  rows.receipts.set(key, (rows.receipts.get(key) || []).filter((row) => String(row._id) !== String(payment._id)));
  const { pending } = withMoney(project.toObject(), rows).money;
  if (amount <= pending + 0.005) return;
  throw new ApiError(
    409,
    isAdmin ? `More than pending ${rupees(pending)} — save anyway?` : `More than pending ${rupees(pending)}. Ask an admin to save it.`,
    [{ code: "OVER_PENDING", canConfirm: isAdmin, pending }]
  );
}

/** Money received for a project: a NEW Payment linked to the project. */
export async function addReceipt(projectId, body, requestingUser, file) {
  const project = await visibleProject(projectId, requestingUser);
  const { amount, date } = cleanAmountDate(body);
  const proof = checkProof(file);
  const referenceNo = cleanReference(body.referenceNo);
  const collectedBy = await checkUser(body.collectedBy, "Collected by");
  await checkWithinPending(project, amount);
  const stored = await storeProof(proof);

  const payment = await Payment.create({
    ...stored,
    referenceNo: referenceNo || undefined,
    collectedBy,
    customerId: project.customerId,
    projectId: project._id,
    paymentMode: body.paymentMode,
    date,
    amount,
    notes: body.notes ? String(body.notes).trim() : undefined,
    recordedBy: requestingUser._id,
  });
  await recordAudit({
    actor: requestingUser,
    action: "created",
    entityType: "payment",
    entityId: payment._id,
    entityLabel: `₹${amount} for ${project.name}`,
  });
  return getProjectDetail(project._id, requestingUser);
}

/** Money spent on a project: a NEW company Expense linked to the project. */
export async function addProjectExpense(projectId, body, requestingUser) {
  const project = await visibleProject(projectId, requestingUser);
  const { amount, date } = cleanAmountDate(body);
  if (!EXPENSE_CATEGORIES.includes(body.category)) throw new ApiError(400, "Pick a category");

  await Expense.create({
    kind: "company",
    date,
    amount,
    category: body.category,
    paidTo: body.paidTo ? String(body.paidTo).trim() : null,
    paymentMode: body.paymentMode,
    customerId: project.customerId,
    projectId: project._id,
    notes: body.notes ? String(body.notes).trim() : null,
    recordedBy: requestingUser._id,
    status: "approved",
    decidedBy: requestingUser._id,
    decidedAt: new Date(),
  });
  return getProjectDetail(project._id, requestingUser);
}

/**
 * Payments, customer-wise (owner, Part 3): every customer with their projects'
 * money added up, plus payments recorded on the customer before projects
 * existed ("earlier payments"), which keep showing exactly as they did.
 * salesPersonId / projectManagerId narrow it to customers with such a project.
 */
export async function customerMoney(requestingUser, query = {}) {
  const projects = await listProjects(requestingUser, query);
  const narrowed = Boolean(query.salesPersonId || query.projectManagerId);
  const customerFilter = narrowed
    ? { _id: { $in: projects.map((project) => project.customerId?._id).filter(Boolean) } }
    : {};
  const customers = await Customer.find(customerFilter).select("companyName").sort({ companyName: 1 }).lean();

  const earlier = await Payment.aggregate([
    {
      $match: {
        customerId: { $in: customers.map((customer) => customer._id) },
        projectId: { $in: [null] },
        isDeleted: { $ne: true },
      },
    },
    { $group: { _id: "$customerId", total: { $sum: "$amount" }, count: { $sum: 1 } } },
  ]);

  return customers.map((customer) => {
    const own = projects.filter((project) => String(project.customerId?._id) === String(customer._id));
    const sum = (field) => round2(own.reduce((total, project) => total + project.money[field], 0));
    const before = earlier.find((row) => String(row._id) === String(customer._id));
    return {
      customerId: customer._id,
      name: customer.companyName,
      projects: own.length,
      total: sum("total"),
      received: sum("received"),
      pending: sum("pending"),
      expenses: sum("expenses"),
      profit: sum("profit"),
      overdue: own.some((project) => project.money.overdue),
      earlierPayments: before?.total || 0,
      earlierPaymentCount: before?.count || 0,
    };
  });
}

function rupees(value) {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

/**
 * Daily (cron): a project with money still pending on or after its due date
 * tells the admins, the accountants and its project manager — once per due date.
 */
export async function runProjectDueReminders(now = new Date()) {
  const candidates = await Project.find({ pendingDueDate: { $ne: null, $lte: now }, status: { $ne: "completed" } }).lean();
  if (!candidates.length) return { checked: 0, sent: 0 };

  const rows = await moneyRows(candidates.map((project) => project._id));
  const moneyPeople = await User.find({ role: { $in: ["admin", "accountant"] }, isActive: { $ne: false } })
    .select("_id")
    .lean();
  const customers = await Customer.find({ _id: { $in: candidates.map((project) => project.customerId) } })
    .select("companyName")
    .lean();
  let sent = 0;

  for (const project of candidates) {
    if (project.dueReminderSentFor && String(project.dueReminderSentFor) === String(project.pendingDueDate)) continue;
    const info = withMoney(project, rows, now).money;
    if (!info.overdue) continue;

    const customer = customers.find((item) => String(item._id) === String(project.customerId))?.companyName || "a customer";
    const message = `Payment due: ${rupees(info.pending)} pending on ${project.name} (${customer}).`;
    const people = new Set([...moneyPeople.map((user) => String(user._id)), String(project.projectManagerId)]);
    for (const userId of people) {
      await createNotification(userId, "project_payment_due", message, { module: "projects", id: project._id });
    }
    await Project.updateOne({ _id: project._id }, { $set: { dueReminderSentFor: project.pendingDueDate } });
    sent += 1;
  }
  return { checked: candidates.length, sent };
}

/**
 * Team members addable by Manager/Admin only (§7.3) — interpreted here as
 * "this specific project's manager, or an admin," not "anyone holding the
 * manager role globally." Holding `projects.assign_team` is the route-level
 * gate; this ownership check is the additional per-project restriction, the
 * same "self OR admin" shape as user.service.js#updateUser.
 */
export async function updateProjectTeam(projectId, { action, userId }, requestingUser) {
  const project = await Project.findById(projectId);

  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  const isThisProjectsManager = String(project.projectManagerId) === String(requestingUser._id);
  const isAdmin = requestingUser.role === "admin";

  if (!isThisProjectsManager && !isAdmin) {
    throw new ApiError(403, "Only this project's manager or an admin can change its team");
  }

  if (action === "add") {
    const alreadyOnTeam = project.teamMemberIds.some((id) => String(id) === String(userId));

    if (!alreadyOnTeam) {
      project.teamMemberIds.push(userId);
      if (String(userId) !== String(requestingUser._id)) {
        await createNotification(userId, "project_assigned", `You are ${PROJECT_ROLE_WORDS.teamMemberIds} for project "${project.name}"`, { module: "projects", id: project._id });
      }
    }
  } else {
    project.teamMemberIds = project.teamMemberIds.filter((id) => String(id) !== String(userId));
  }

  await project.save();

  await recordAudit({
    actor: requestingUser,
    action: "updated",
    entityType: "project",
    entityId: project._id,
    entityLabel: project.name,
    changes: [{ field: "teamMemberIds" }],
  });

  return project;
}
