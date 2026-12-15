import mongoose from "mongoose";
import ApiError from "../../utils/ApiError.js";
import { can } from "../../helpers/permission.helper.js";
import { encryptCredential, decryptCredential } from "../../services/credentialEncryption.service.js";
import Customer from "./customer.model.js";
import Contact from "./contact.model.js";
import Contract from "./contract.model.js";
import Credential from "./credential.model.js";
import Invoice from "./invoice.model.js";
import CustomerActivity from "./customerActivity.model.js";
import Project from "../project/project.model.js";
import User from "../user/user.model.js";
import { restoreLinkedRecords } from "./customerCleanup.service.js";
import { listPaymentsForCustomer } from "../payment/payment.service.js";
import { recordAudit, diffFields, snapshot } from "../audit/audit.service.js";

/**
 * Builds the Mongo filter fragment that restricts which customers a user can
 * see, the identical pattern to Leads (.context/final-plan.md §5/§11.9):
 * admin sees everything, a manager sees customers owned by their direct
 * reports (and themselves), everyone else sees only their own.
 *
 * Exported for `report/analytics.service.js` (Customers analytics reuses
 * this directly; Contract-value analytics reuses `getVisibleCustomerIds`
 * below instead, since Contract has no `ownerId` of its own — same
 * reasoning AMC's existing scoping already established).
 */
export async function resolveOwnershipFilter(requestingUser) {
  // The accountant (owner, Part 3, 2026-12-11) handles every customer's money,
  // so sees every customer; editing still needs customers.edit, which the
  // accountant does not hold.
  if (requestingUser.role === "admin" || requestingUser.role === "accountant") {
    return {};
  }

  if (requestingUser.role === "manager") {
    const teamMembers = await User.find({ managerId: requestingUser._id }).select("_id");
    const visibleOwnerIds = teamMembers.map((member) => member._id);
    visibleOwnerIds.push(requestingUser._id);
    // 2026-10-23 (owner's decision): a manager also sees the customers their
    // team — or they — PROJECT-MANAGE, not only those they own. Otherwise the
    // installation manager, whose team are the project managers, saw none.
    return { $or: [{ ownerId: { $in: visibleOwnerIds } }, { projectManagerId: { $in: visibleOwnerIds } }] };
  }

  return { ownerId: requestingUser._id };
}

/**
 * Exposes the same ownership-based visibility this module already computes
 * for GET /customers, as a reusable Customer-id list — used by AMC (§7.10)
 * to scope AMC records via their underlying Customer's ownership, since AMC
 * itself has no separate `ownerId` field of its own. Admin gets `null`
 * (meaning "no filter, sees everything") rather than every id in the
 * database, since the caller only needs to distinguish "unrestricted" from
 * "restricted to this set".
 */
export async function getVisibleCustomerIds(requestingUser) {
  if (requestingUser.role === "admin") {
    return null;
  }

  const ownershipFilter = await resolveOwnershipFilter(requestingUser);
  const customers = await Customer.find(ownershipFilter).select("_id");

  return customers.map((customer) => customer._id);
}

/**
 * A `customerId` filter fragment for records that hang off a customer but
 * have no owner of their own (AMC, Contract) — the caller's visible customers,
 * and never a soft-deleted one (14 Dec 2026).
 *
 * For a non-admin, `getVisibleCustomerIds` already reads through the
 * soft-delete plugin, so deleted customers are simply not in the `$in` list.
 * An admin gets no `$in` list at all (`null` = unrestricted), so the deleted
 * customers are excluded explicitly with `$nin` instead — without this, an
 * admin's AMC list and contract-value report still counted them.
 */
export async function resolveCustomerIdScopeFilter(requestingUser) {
  const visibleCustomerIds = await getVisibleCustomerIds(requestingUser);

  if (visibleCustomerIds) {
    return { customerId: { $in: visibleCustomerIds } };
  }

  const deletedCustomerIds = await Customer.distinct("_id", { isDeleted: true });

  return deletedCustomerIds.length > 0 ? { customerId: { $nin: deletedCustomerIds } } : {};
}

/**
 * Fetches a customer only if it is within the requesting user's scope.
 * Returns a 404 (not 403) for out-of-scope customers, matching the Leads/
 * Location/User precedent for not leaking whether a record exists.
 */
async function getCustomerInScope(customerId, requestingUser) {
  const ownershipFilter = await resolveOwnershipFilter(requestingUser);
  const customer = await Customer.findOne({ _id: customerId, ...ownershipFilter });

  if (!customer) {
    throw new ApiError(404, "Customer not found");
  }

  return customer;
}

/**
 * Sales associates can only ever create customers owned by themselves, no
 * matter what ownerId they send — identical rule to Leads.
 */
function resolveOwnerIdForCreate(requestedOwnerId, requestingUser) {
  if (requestingUser.role === "sales_associate") {
    return requestingUser._id;
  }

  return requestedOwnerId || requestingUser._id;
}

// Plain words for the activity log (owner walk-through, 11 Dec 2026): the log
// used to read "Contract added: onetime". Only the text of new entries changes.
const CONTRACT_TYPE_WORDS = { monthly: "Monthly", onetime: "One-time", yearly: "Yearly" };
// Names the auto-created project, e.g. "Gupta Rooftop — Commercial plant".
// "Other" says nothing useful, so it falls back to the note or the type.
const PLANT_TYPE_WORDS = { residential: "Residential plant", commercial: "Commercial plant", industrial: "Industrial plant" };

async function recordActivity(customerId, action, description, performedBy) {
  await CustomerActivity.create({ customerId, action, description, performedBy });
}

export async function createCustomer(payload, requestingUser) {
  const ownerId = resolveOwnerIdForCreate(payload.ownerId, requestingUser);

  const customer = await Customer.create({
    companyName: payload.companyName,
    billingType: payload.billingType || null,
    billingName: payload.billingName,
    billingAddress: payload.billingAddress,
    billingState: payload.billingState,
    gstin: payload.gstin,
    phone: payload.phone,
    email: payload.email || null,
    website: payload.website,
    industry: payload.industry,
    ownerId,
    projectManagerId: payload.projectManagerId,
    source: payload.source,
    customerStatus: payload.customerStatus || "active",
    signedUpAt: payload.signedUpAt || new Date(),
    notes: payload.notes,
    clientType: payload.clientType || null,
    siteAddress: payload.siteAddress || null,
    roofType: payload.roofType || null,
    connectionType: payload.connectionType || null,
    estimatedCapacityKw: payload.estimatedCapacityKw ?? null,
    installedCapacityKw: payload.installedCapacityKw ?? null,
    commissioningDate: payload.commissioningDate || null,
    panelBrand: payload.panelBrand || null,
    panelModel: payload.panelModel || null,
    inverterBrand: payload.inverterBrand || null,
    inverterModel: payload.inverterModel || null,
    panelWarrantyExpiry: payload.panelWarrantyExpiry || null,
    inverterWarrantyExpiry: payload.inverterWarrantyExpiry || null,
    workmanshipWarrantyExpiry: payload.workmanshipWarrantyExpiry || null,
    netMeteringStatus: payload.netMeteringStatus || "not_applied",
    subsidyClaimStatus: payload.subsidyClaimStatus || "not_applicable",
    // Optional (2026-12-11): left out entirely when not given, so no empty
    // value is written for them.
    systemDescription: payload.systemDescription || undefined,
    systemWarrantyYears: payload.systemWarrantyYears ?? undefined,
  });

  await recordActivity(customer._id, "created", "Customer created", requestingUser._id);
  await recordAudit({ actor: requestingUser, action: "created", entityType: "customer", entityId: customer._id, entityLabel: customer.companyName });

  return customer;
}

/**
 * Attaches each customer's primary contact (`{ name, phone }`, or `null` if
 * none is flagged `isPrimary`) via one extra query against every returned
 * customer's id, not one query per row — the same N+1 mistake already found
 * and fixed on the Leads table. `Contact`/`Customer` have no populate/virtual
 * wiring between them (a plain reverse one-to-many), so this is a manual
 * `$in` query + in-memory Map join rather than a `.populate()` call.
 * `isPrimary` isn't enforced unique per customer at the model layer (see
 * `createContact`/`updateContact` — no "unset every other contact's
 * isPrimary" step exists), so if more than one is somehow flagged primary,
 * whichever sorts first (oldest first) wins — deterministic, not arbitrary.
 */
async function attachPrimaryContacts(customers) {
  const customerIds = customers.map((customer) => customer._id);

  const primaryContacts = await Contact.find({ customerId: { $in: customerIds }, isPrimary: true })
    .sort({ createdAt: 1 })
    .select("customerId name phone")
    .lean();

  const primaryContactByCustomerId = new Map();
  primaryContacts.forEach((contact) => {
    const key = String(contact.customerId);
    if (!primaryContactByCustomerId.has(key)) {
      primaryContactByCustomerId.set(key, { name: contact.name, phone: contact.phone || null });
    }
  });

  return customers.map((customer) => ({
    ...customer.toObject(),
    primaryContact: primaryContactByCustomerId.get(String(customer._id)) || null,
  }));
}

export async function listCustomers(filters, requestingUser) {
  const ownershipFilter = await resolveOwnershipFilter(requestingUser);
  const searchFilter = buildSearchFilter(filters.search);
  const statusFilter = filters.status ? { customerStatus: filters.status } : {};
  const ownerFilter = filters.owner ? { ownerId: filters.owner } : {};

  const combinedFilter = {
    $and: [ownershipFilter, searchFilter, statusFilter, ownerFilter],
  };

  const customers = await Customer.find(combinedFilter).sort({ createdAt: -1 });

  return attachPrimaryContacts(customers);
}

function buildSearchFilter(search) {
  if (!search) {
    return {};
  }

  const pattern = new RegExp(escapeRegExp(search), "i");

  return { $or: [{ companyName: pattern }, { email: pattern }, { phone: pattern }] };
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function getCustomerById(customerId, requestingUser) {
  return getCustomerInScope(customerId, requestingUser);
}

const CUSTOMER_UPDATABLE_FIELDS = [
  "companyName",
  "billingType",
  "billingName",
  "billingAddress",
  "billingState",
  "gstin",
  "phone",
  "email",
  "website",
  "industry",
  "projectManagerId",
  "source",
  "customerStatus",
  "signedUpAt",
  "notes",
  "clientType",
  "siteAddress",
  "roofType",
  "connectionType",
  "estimatedCapacityKw",
  "installedCapacityKw",
  "commissioningDate",
  "panelBrand",
  "panelModel",
  "inverterBrand",
  "inverterModel",
  "panelWarrantyExpiry",
  "inverterWarrantyExpiry",
  "workmanshipWarrantyExpiry",
  "netMeteringStatus",
  "subsidyClaimStatus",
  "systemDescription",
  "systemWarrantyYears",
];

/**
 * Reassigning a customer's owner ("Assign owner") is a manager/admin action —
 * a sales associate editing their own customer cannot hand it off to someone
 * else, the identical rule to Leads' updateLead.
 */
export async function updateCustomer(customerId, payload, requestingUser) {
  const customer = await getCustomerInScope(customerId, requestingUser);

  const updatableFields = [...CUSTOMER_UPDATABLE_FIELDS];

  if (requestingUser.role !== "sales_associate") {
    updatableFields.push("ownerId");
  }

  const wasInactive = customer.customerStatus === "inactive";
  const before = snapshot(customer);

  updatableFields.forEach((field) => {
    if (payload[field] !== undefined) {
      customer[field] = payload[field];
    }
  });

  await customer.save();

  await recordAudit({
    actor: requestingUser,
    action: "updated",
    entityType: "customer",
    entityId: customer._id,
    entityLabel: customer.companyName,
    changes: diffFields(before, snapshot(customer), [...CUSTOMER_UPDATABLE_FIELDS, "ownerId"].filter((f, i, all) => all.indexOf(f) === i)),
  });

  // Cascade only fires on the active→inactive transition, never repeats on
  // an already-inactive customer being saved again.
  if (!wasInactive && customer.customerStatus === "inactive") {
    await completeActiveProjectsForCustomer(customer._id);
    await recordActivity(customer._id, "deactivated", "Customer deactivated", requestingUser._id);
  } else if (wasInactive && customer.customerStatus === "active") {
    await recordActivity(customer._id, "reactivated", "Customer reactivated", requestingUser._id);
  } else {
    await recordActivity(customer._id, "edited", "Customer updated", requestingUser._id);
  }

  return customer;
}

/**
 * Setting customerStatus to inactive completes every active project for this
 * customer (.context/final-plan.md §7.2/leads-customer-functional-spec.md) —
 * does not touch already-completed or paused projects.
 */
async function completeActiveProjectsForCustomer(customerId) {
  await Project.updateMany({ customerId, status: "active" }, { $set: { status: "completed" } });
}

/**
 * Soft delete (14 Dec 2026, after the 10 Dec production bulk delete of every
 * lead). The customer document is kept and marked `isDeleted`, with who and
 * when, and a "deleted" row goes into the customer's activity log; the
 * soft-delete plugin (customer.model.js) then hides it from every read. An
 * admin can list it (`listDeletedCustomers`) and bring it back
 * (`restoreCustomer`).
 *
 * Deliberately NO cascade: contacts, contracts, credentials, projects,
 * invoices and payments are all left exactly as they are, so a restore puts
 * the customer back whole. (Previously this was `customer.deleteOne()`, which
 * removed the customer outright and left those records orphaned.)
 */
export async function deleteCustomer(customerId, requestingUser, { context = "", auditAction = "deleted" } = {}) {
  const customer = await getCustomerInScope(customerId, requestingUser);

  customer.isDeleted = true;
  customer.deletedAt = new Date();
  customer.deletedBy = requestingUser._id;
  await customer.save();

  await recordActivity(
    customer._id,
    "deleted",
    `Customer deleted: ${customer.companyName}${context ? ` (${context})` : ""}`,
    requestingUser._id
  );

  await recordAudit({ actor: requestingUser, action: auditAction, entityType: "customer", entityId: customer._id, entityLabel: customer.companyName });
}

/** `GET /customers/deleted` — admin only (route). Most recently deleted first. */
export async function listDeletedCustomers() {
  return Customer.find({ isDeleted: true })
    .sort({ deletedAt: -1 })
    .populate("deletedBy", "name email");
}

/**
 * `POST /customers/:id/restore` — admin only (route). 404 unless the customer
 * exists AND is currently deleted, so a typo'd id or a double click never
 * "restores" a live customer. An ordinary delete never touched any related
 * record; one made by customerCleanup.service.js did, and those come back too.
 */
export async function restoreCustomer(customerId, requestingUser) {
  if (!mongoose.isValidObjectId(customerId)) {
    throw new ApiError(404, "Deleted customer not found");
  }

  const customer = await Customer.findOne({ _id: customerId, isDeleted: true });

  if (!customer) {
    throw new ApiError(404, "Deleted customer not found");
  }

  // A customer hidden by the cleanup took its records with it: bring back
  // exactly those (an ordinary delete hides only the customer).
  if (customer.deleteReason) await restoreLinkedRecords(customer, requestingUser);

  customer.isDeleted = false;
  customer.deleteReason = null;
  customer.restoredAt = new Date();
  customer.restoredBy = requestingUser._id;
  await customer.save();

  await recordActivity(customer._id, "restored", `Customer restored: ${customer.companyName}`, requestingUser._id);
  await recordAudit({ actor: requestingUser, action: "restored", entityType: "customer", entityId: customer._id, entityLabel: customer.companyName });

  return customer;
}

const BULK_ACTIONS = ["activate", "deactivate", "delete"];

// Bulk delete guard rails (14 Dec 2026). On 10 Dec every lead on production
// was deleted in one go from a "select all → Delete" toolbar; customers had
// the identical toolbar. A bulk delete is now admin-only, capped, and needs
// the admin to type how many they are deleting.
export const BULK_DELETE_MAX = 20;

function assertBulkDeleteAllowed(ids, confirmCount, requestingUser) {
  // A plain role check, not can(): the sales associate template grants
  // customers.delete (single delete stays available to them), and that grant
  // must NOT carry over to deleting many at once.
  if (requestingUser.role !== "admin") {
    throw new ApiError(403, "Only an admin can delete customers in bulk");
  }

  if (ids.length > BULK_DELETE_MAX) {
    throw new ApiError(
      400,
      `You can delete at most ${BULK_DELETE_MAX} customers at a time — ${ids.length} were selected`
    );
  }

  // Strictly a number equal to ids.length — the web modal sends what the
  // admin typed, so a mismatch means they did not confirm what was selected.
  if (typeof confirmCount !== "number" || confirmCount !== ids.length) {
    throw new ApiError(
      400,
      `confirmCount must equal the number of customers being deleted (${ids.length})`
    );
  }
}

/**
 * Bulk activate/deactivate/delete. The permission required depends on which
 * action was requested (delete needs customers.delete, the other two need
 * customers.edit) — this can't be expressed as a single route-level
 * authorize() call the way single-action endpoints can, so it's checked here
 * instead. Reuses updateCustomer/deleteCustomer per id, so scoping (404 for
 * an out-of-scope id) and the deactivation cascade both apply exactly as they
 * do for the single-record endpoints — no separate copy of that logic.
 * `delete` additionally goes through `assertBulkDeleteAllowed` above.
 */
export async function bulkUpdateCustomers({ ids, action, confirmCount }, requestingUser) {
  if (!BULK_ACTIONS.includes(action)) {
    throw new ApiError(400, `action must be one of: ${BULK_ACTIONS.join(", ")}`);
  }

  if (!Array.isArray(ids) || ids.length === 0) {
    throw new ApiError(400, "ids must be a non-empty array");
  }

  const requiredPermission = action === "delete" ? "delete" : "edit";

  if (!can(requestingUser, "customers", requiredPermission)) {
    throw new ApiError(403, "You do not have permission to perform this action");
  }

  if (action === "delete") {
    assertBulkDeleteAllowed(ids, confirmCount, requestingUser);
  }

  const results = [];

  for (const id of ids) {
    try {
      if (action === "activate") {
        await updateCustomer(id, { customerStatus: "active" }, requestingUser);
      } else if (action === "deactivate") {
        await updateCustomer(id, { customerStatus: "inactive" }, requestingUser);
      } else {
        await deleteCustomer(id, requestingUser, { context: `bulk delete of ${ids.length}`, auditAction: "bulk_deleted" });
      }

      results.push({ id, success: true });
    } catch (error) {
      results.push({ id, success: false, reason: error.message });
    }
  }

  return results;
}

// --- Payments (read-only, this customer's own) ------------------------

/**
 * `GET /customers/:id/payments` (§7.70). Gated on `customers.view` and the
 * ordinary customer ownership scope — NOT on `payments.view`, which is
 * admin-tier by template. Seeing the money a customer you are allowed to see
 * has paid is part of seeing that customer; the global Payments page, which
 * lists everyone's, stays behind `payments.*` as before.
 */
export async function listCustomerPayments(customerId, requestingUser) {
  await getCustomerInScope(customerId, requestingUser);

  return listPaymentsForCustomer(customerId, requestingUser);
}

// --- Contacts ---------------------------------------------------------

export async function listContacts(customerId, requestingUser) {
  await getCustomerInScope(customerId, requestingUser);

  return Contact.find({ customerId }).sort({ isPrimary: -1, name: 1 });
}

export async function createContact(customerId, payload, requestingUser) {
  await getCustomerInScope(customerId, requestingUser);

  return Contact.create({
    customerId,
    name: payload.name,
    email: payload.email || null,
    phone: payload.phone,
    designation: payload.designation,
    isPrimary: payload.isPrimary || false,
  });
}

export async function updateContact(customerId, contactId, payload, requestingUser) {
  await getCustomerInScope(customerId, requestingUser);

  const contact = await Contact.findOne({ _id: contactId, customerId });

  if (!contact) {
    throw new ApiError(404, "Contact not found");
  }

  ["name", "email", "phone", "designation", "isPrimary"].forEach((field) => {
    if (payload[field] !== undefined) {
      contact[field] = payload[field];
    }
  });

  await contact.save();

  return contact;
}

export async function deleteContact(customerId, contactId, requestingUser) {
  await getCustomerInScope(customerId, requestingUser);

  const contact = await Contact.findOne({ _id: contactId, customerId });

  if (!contact) {
    throw new ApiError(404, "Contact not found");
  }

  await contact.deleteOne();
}

// --- Contracts (+ project/invoice automation) --------------------------

export async function listContracts(customerId, requestingUser) {
  await getCustomerInScope(customerId, requestingUser);

  return Contract.find({ customerId }).sort({ createdAt: -1 });
}

/**
 * Adding a `monthly` contract auto-creates a recurring Project + draft
 * Invoice; adding a `onetime` contract auto-creates a onetime Project + draft
 * Invoice (.context/final-plan.md §6.3/§6.4, leads-customer-functional-spec.md
 * CUSTOMER MODULE). `yearly` contracts have no automation defined in either
 * source document — deliberately a no-op here, not an oversight.
 */
export async function createContract(customerId, payload, requestingUser) {
  const customer = await getCustomerInScope(customerId, requestingUser);

  const contract = await Contract.create({
    customerId,
    type: payload.type,
    amount: payload.amount ?? null,
    label: payload.label,
    plantType: payload.plantType ?? undefined,
    renewalDate: payload.renewalDate || null,
    termYears: payload.termYears ?? null,
    startDate: payload.startDate || null,
  });

  await applyContractCreatedAutomation(customer, contract);
  await recordActivity(customerId, "contract_added", `Contract added: ${CONTRACT_TYPE_WORDS[contract.type] || contract.type}`, requestingUser._id);

  return contract;
}

async function applyContractCreatedAutomation(customer, contract) {
  if (contract.type === "monthly") {
    await createProjectAndInvoiceForContract(customer, contract, "recurring");
  } else if (contract.type === "onetime") {
    await createProjectAndInvoiceForContract(customer, contract, "onetime");
  }
}

async function createProjectAndInvoiceForContract(customer, contract, projectType) {
  await Project.create({
    name: `${customer.companyName} — ${PLANT_TYPE_WORDS[contract.plantType] || contract.label || CONTRACT_TYPE_WORDS[contract.type] || contract.type}`,
    customerId: customer._id,
    projectManagerId: customer.projectManagerId,
    teamMemberIds: [],
    type: projectType,
    status: "active",
    linkedContractId: contract._id,
    // What the customer already knows (audit 15 Dec 2026): who sold it, the
    // site and the size, so the job shows under its sales person and reads
    // like a job. The amount is left for the office to set.
    salesPersonId: customer.ownerId || undefined,
    site: customer.siteAddress || undefined,
    systemSizeKw: customer.installedCapacityKw ?? customer.estimatedCapacityKw ?? undefined,
  });

  // Placeholder Invoice only (§6.3) — full invoicing (numbering, recurring
  // generation, ledger, payment tracking) is Phase 7. This is just enough of
  // a record for the automation chain to write to.
  await Invoice.create({
    customerId: customer._id,
    contractId: contract._id,
    type: "proforma",
    amount: contract.amount,
    balance: contract.amount,
    status: "draft",
  });
}

export async function updateContract(customerId, contractId, payload, requestingUser) {
  await getCustomerInScope(customerId, requestingUser);

  const contract = await Contract.findOne({ _id: contractId, customerId });

  if (!contract) {
    throw new ApiError(404, "Contract not found");
  }

  ["type", "amount", "label", "plantType", "renewalDate", "termYears", "startDate"].forEach((field) => {
    if (payload[field] !== undefined) {
      contract[field] = payload[field];
    }
  });

  await contract.save();

  return contract;
}

/**
 * Deleting a contract completes its linked project and cancels any
 * not-yet-settled linked invoice (§6.3/leads-customer-functional-spec.md:
 * "Deleting a contract completes the linked project and pauses recurring
 * profile" — there's no separate recurring-profile model in this build, so
 * "pauses" maps onto completing the Project and cancelling the draft/sent
 * Invoice instead).
 */
export async function deleteContract(customerId, contractId, requestingUser) {
  await getCustomerInScope(customerId, requestingUser);

  const contract = await Contract.findOne({ _id: contractId, customerId });

  if (!contract) {
    throw new ApiError(404, "Contract not found");
  }

  await completeLinkedProjectAndCancelInvoice(contract._id);
  await contract.deleteOne();

  await recordActivity(customerId, "contract_removed", `Contract removed: ${CONTRACT_TYPE_WORDS[contract.type] || contract.type}`, requestingUser._id);
}

async function completeLinkedProjectAndCancelInvoice(contractId) {
  await Project.updateMany(
    { linkedContractId: contractId, status: { $ne: "completed" } },
    { $set: { status: "completed" } }
  );

  await Invoice.updateMany(
    { contractId, status: { $nin: ["paid", "cancelled"] } },
    { $set: { status: "cancelled" } }
  );
}

// --- Credentials --------------------------------------------------------

/**
 * passwordEncrypted/passwordIv are `select: false` on the schema, so this
 * (and every other Credential query below except revealCredential) never
 * returns them — no ciphertext, let alone plaintext, on list/detail.
 */
export async function listCredentials(customerId, requestingUser) {
  await getCustomerInScope(customerId, requestingUser);

  return Credential.find({ customerId }).sort({ service: 1 });
}

export async function createCredential(customerId, payload, requestingUser) {
  await getCustomerInScope(customerId, requestingUser);

  const { passwordEncrypted, passwordIv } = encryptCredential(payload.password);

  const credential = await Credential.create({
    customerId,
    service: payload.service,
    username: payload.username,
    passwordEncrypted,
    passwordIv,
    url: payload.url,
    notes: payload.notes,
  });

  // Re-fetch: the in-memory document just returned by .create() still holds
  // the encrypted fields we set above (select:false only applies to fresh
  // queries) — re-querying gets the same sanitized shape every other fetch
  // returns.
  return Credential.findById(credential._id);
}

export async function updateCredential(customerId, credentialId, payload, requestingUser) {
  await getCustomerInScope(customerId, requestingUser);

  const credential = await Credential.findOne({ _id: credentialId, customerId });

  if (!credential) {
    throw new ApiError(404, "Credential not found");
  }

  ["service", "username", "url", "notes"].forEach((field) => {
    if (payload[field] !== undefined) {
      credential[field] = payload[field];
    }
  });

  if (payload.password !== undefined) {
    const encrypted = encryptCredential(payload.password);
    credential.passwordEncrypted = encrypted.passwordEncrypted;
    credential.passwordIv = encrypted.passwordIv;
  }

  await credential.save();

  return Credential.findById(credential._id);
}

export async function deleteCredential(customerId, credentialId, requestingUser) {
  await getCustomerInScope(customerId, requestingUser);

  const credential = await Credential.findOne({ _id: credentialId, customerId });

  if (!credential) {
    throw new ApiError(404, "Credential not found");
  }

  await credential.deleteOne();
}

/**
 * The only place plaintext ever leaves the service layer (§7.2). Every
 * reveal is written to the customer's activity log for audit purposes.
 */
export async function revealCredential(customerId, credentialId, requestingUser) {
  await getCustomerInScope(customerId, requestingUser);

  const credential = await Credential.findOne({ _id: credentialId, customerId }).select(
    "+passwordEncrypted +passwordIv"
  );

  if (!credential) {
    throw new ApiError(404, "Credential not found");
  }

  const password = decryptCredential({
    passwordEncrypted: credential.passwordEncrypted,
    passwordIv: credential.passwordIv,
  });

  await recordActivity(
    customerId,
    "credential_revealed",
    `Credential revealed: ${credential.service}`,
    requestingUser._id
  );

  return { password };
}

// --- Activity log ---------------------------------------------------------

export async function listActivity(customerId, requestingUser) {
  await getCustomerInScope(customerId, requestingUser);

  return CustomerActivity.find({ customerId }).sort({ createdAt: -1 });
}

// --- Customer Portal self-signup support (§7.8) ---------------------------

/**
 * Resolves which `Customer` a self-signup email belongs to, via a
 * domain match against known emails — the verification mechanism for
 * `POST /auth/customer/signup` (user.service.js#createCustomerSelfSignupUser).
 * `Contact.email` is checked first (a company realistically has several real
 * people's addresses on file, so it has the higher hit-rate); `Customer.email`
 * — a single company-level address — is checked only as a fallback when no
 * `Contact` matches. Returns the matching `Customer`'s `_id`, or `null` if
 * neither matches at all. If multiple `Customer`s somehow share a domain
 * (two records for the same real company, or an accidentally shared
 * free-mail domain), the first match found wins — a stated v1 simplification,
 * not exhaustively deduplicated; an admin can always relink a mis-matched
 * signup manually afterward via `PATCH /users/:id`.
 */
export async function resolveCustomerIdByEmailDomain(email) {
  const domain = extractEmailDomain(email);

  if (!domain) {
    return null;
  }

  const domainPattern = new RegExp(`@${escapeRegExp(domain)}$`, "i");

  // Contacts are never deleted with their customer (soft delete keeps them),
  // so a contact match only counts if its customer is still live — the first
  // matching contact (natural order, as before) whose customer is.
  const matchingContacts = await Contact.find({ email: domainPattern }).select("customerId").lean();

  if (matchingContacts.length > 0) {
    const liveCustomerIds = new Set(
      (await Customer.find({ _id: { $in: matchingContacts.map((contact) => contact.customerId) } }).select("_id").lean()).map(
        (customer) => String(customer._id)
      )
    );
    const liveContact = matchingContacts.find((contact) => liveCustomerIds.has(String(contact.customerId)));

    if (liveContact) {
      return liveContact.customerId;
    }
  }

  const matchingCustomer = await Customer.findOne({ email: domainPattern });

  return matchingCustomer ? matchingCustomer._id : null;
}

function extractEmailDomain(email) {
  const atIndex = email.lastIndexOf("@");

  if (atIndex === -1) {
    return null;
  }

  return email.slice(atIndex + 1).toLowerCase();
}
