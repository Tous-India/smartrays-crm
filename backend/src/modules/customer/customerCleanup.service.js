import ApiError from "../../utils/ApiError.js";
import Customer from "./customer.model.js";
import Contact from "./contact.model.js";
import Contract from "./contract.model.js";
import Project from "../project/project.model.js";
import AMC from "../amc/amc.model.js";
import Payment from "../payment/payment.model.js";
import Lead from "../lead/lead.model.js";
import { recordAuditMany, leadLabel } from "../audit/audit.service.js";

/**
 * Hiding a customer TOGETHER with everything linked to it (owner, 15 Dec
 * 2026: clearing test records off production). Not on any route: an ordinary
 * customer delete still hides only the customer. Nothing is removed; every
 * record keeps the same `deletedAt` and reason, which is how restoring the
 * customer knows what went with it.
 */

const NOT_DELETED = { $ne: true };

const LINKED = [
  { key: "projects", model: Project, entityType: "project", label: (r) => r.name },
  { key: "contracts", model: Contract, entityType: "contract", label: (r) => `${r.label || r.type} contract` },
  { key: "contacts", model: Contact, entityType: "contact", label: (r) => r.name },
  { key: "amcs", model: AMC, entityType: "amc", label: () => "AMC" },
  // Payment has its own name for the reason.
  { key: "payments", model: Payment, entityType: "payment", label: (r) => `Payment of ${r.amount}`, reasonField: "deletionReason" },
];

/**
 * `expected` ({ customers: 19, projects: 15, ... }) is checked against what
 * was found BEFORE the first write. `at` lets an interrupted run be finished
 * with the same deletion time.
 */
export async function softDeleteCustomersWithLinked({ customerIds, leadIds = [], keepCustomerIds = [], reason, expected, at = new Date() }) {
  const why = (reason || "").trim();
  if (!why) throw new ApiError(400, "A reason is required");

  const keep = new Set(keepCustomerIds.map(String));
  if (customerIds.some((id) => keep.has(String(id)))) throw new ApiError(400, "The list contains a customer that must be kept");

  const plan = [];
  for (const entry of LINKED) {
    plan.push({ ...entry, rows: await entry.model.find({ customerId: { $in: customerIds }, isDeleted: NOT_DELETED }).lean() });
  }
  plan.push({ key: "leads", model: Lead, entityType: "lead", label: leadLabel, rows: await Lead.find({ _id: { $in: leadIds }, isDeleted: NOT_DELETED }).lean() });
  // Customers last: if the run is cut short they are still listed to rerun.
  plan.push({
    key: "customers",
    model: Customer,
    entityType: "customer",
    label: (r) => r.companyName,
    rows: await Customer.find({ _id: { $in: customerIds }, isDeleted: NOT_DELETED }).lean(),
  });

  for (const { key, rows } of plan) {
    if (expected && expected[key] !== undefined && expected[key] !== rows.length) {
      throw new ApiError(409, `${key}: expected ${expected[key]}, found ${rows.length}. Nothing was changed.`);
    }
  }

  const result = {};
  for (const { key, model, entityType, label, rows, reasonField = "deleteReason" } of plan) {
    const update = await model.updateMany(
      { _id: { $in: rows.map((row) => row._id) }, isDeleted: NOT_DELETED },
      { $set: { isDeleted: true, deletedAt: at, deletedBy: null, [reasonField]: why } }
    );
    result[key] = update.modifiedCount;
    await recordAuditMany(
      rows.map((row) => ({ actor: { name: why }, action: "bulk_deleted", entityType, entityId: row._id, entityLabel: label(row) }))
    );
  }
  return result;
}

/** Brings back the records hidden in the same cleanup as `customer`. */
export async function restoreLinkedRecords(customer, requestingUser) {
  for (const { model, entityType, label, reasonField = "deleteReason" } of LINKED) {
    const filter = { customerId: customer._id, isDeleted: true, deletedAt: customer.deletedAt, [reasonField]: customer.deleteReason };
    const rows = await model.find(filter).lean();
    if (rows.length === 0) continue;
    await model.updateMany(
      { _id: { $in: rows.map((row) => row._id) }, isDeleted: true },
      { $set: { isDeleted: false, [reasonField]: null, restoredAt: new Date(), restoredBy: requestingUser._id } }
    );
    await recordAuditMany(
      rows.map((row) => ({ actor: requestingUser, action: "restored", entityType, entityId: row._id, entityLabel: label(row) }))
    );
  }
}
