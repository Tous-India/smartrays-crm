import ExcelJS from "exceljs";
import { Readable } from "stream";
import ApiError from "../../utils/ApiError.js";
import { can } from "../../helpers/permission.helper.js";
import mongoose from "mongoose";
import Lead, {
  LEAD_STATUSES,
  CLIENT_TYPES,
  LEAD_NOT_DELETED,
  MAX_BULK_DELETE_LEADS,
  leadStatusLabel,
} from "./lead.model.js";
import LeadCall from "./leadCall.model.js";
import LeadSource from "./leadSource.model.js";
import User from "../user/user.model.js";
import { createCustomer } from "../customer/customer.service.js";
import Customer from "../customer/customer.model.js";
import { createNotification } from "../notification/notification.service.js";
import { recordAudit, recordAuditMany, diffFields, snapshot, leadLabel } from "../audit/audit.service.js";

/**
 * "Push notification when a lead is assigned to you" (leads-customer-
 * functional-spec.md) — fires whenever a lead's `ownerId` is set to someone
 * OTHER than whoever just made the change (assigning a lead to yourself, or
 * creating your own lead, needs no notification telling you what you just
 * did). Used by both `createLead` (initial assignment) and `updateLead`
 * (reassignment) below, so there's exactly one implementation of this rule.
 * Never awaited by its caller for its own sake — `createNotification` itself
 * already never throws on a push failure, so this only ever fails the same
 * way the database write it depends on would.
 */
async function notifyLeadAssignment(lead, requestingUser) {
  if (String(lead.ownerId) === String(requestingUser._id)) {
    return;
  }

  await createNotification(
    lead.ownerId,
    "lead_assigned",
    `You've been assigned a lead: ${lead.name}${lead.companyName ? ` (${lead.companyName})` : ""}`,
    { module: "leads", id: lead._id }
  );
}

/**
 * "Lead created" notification (§7.29, 2026-07-31) — a distinct broadcast
 * from `notifyLeadAssignment` above: that one is a personal "you were
 * assigned this" ping (skipped when you assigned it to yourself); this one
 * is "a new lead entered the pipeline at all," always sent to every admin
 * (deliberately including one who created it themselves — an admin still
 * benefits from the same "new lead" feed everyone else sees, unlike the
 * self-assignment case, which really would be telling someone what they
 * just did) plus the lead's owner, deduplicated so an admin who also
 * happens to be the owner gets exactly one `lead_created` notification, not
 * two. Shared by both `createLead` (manual add) and
 * `createLeadFromWebsiteIntake` below — neither reuses the other, so this
 * is called from both rather than assuming one funnels through the other.
 */
async function notifyLeadCreation(lead) {
  const admins = await User.find({ role: "admin" }).select("_id");
  const recipientIds = new Set(admins.map((admin) => String(admin._id)));

  if (lead.ownerId) {
    recipientIds.add(String(lead.ownerId));
  }

  const message = `New lead created: ${lead.name}${lead.companyName ? ` (${lead.companyName})` : ""}`;

  await Promise.all(
    [...recipientIds].map((userId) =>
      createNotification(userId, "lead_created", message, { module: "leads", id: lead._id })
    )
  );
}

const DEFAULT_LEAD_SOURCES = [
  "Website",
  "Meta Ads",
  "Google Ads",
  "Referral",
  "BNI",
  "Cold Call",
  "Walk-in",
  "LinkedIn",
  "Clutch",
  "Other",
];

/**
 * Builds the Mongo filter fragment that restricts which leads a user can see,
 * per .context/final-plan.md §5/§11.9: admin sees everything, a manager sees
 * leads owned by their direct reports (and themselves), everyone else sees
 * only their own.
 *
 * Exported for `report/analytics.service.js` to reuse directly, rather than
 * a second copy of this exact ownership rule for the Leads analytics
 * endpoints — this codebase's established convention is reusing a target
 * module's own scoping/fetch logic (already how `report.service.js`'s
 * existing export dispatcher calls straight into `listLeads` etc.).
 *
 * Soft-deleted leads (14 Dec 2026) are outside EVERY user's scope, the
 * admin's included, so the filter always carries `isDeleted: { $ne: true }`
 * — every caller (list, count, detail, export, reports, analytics, visits,
 * site surveys) hides a deleted lead without having to remember to. The
 * admin's "Deleted leads" view (`listDeletedLeads`) and `restoreLead` are
 * the only reads that deliberately do not go through this.
 */
export async function resolveOwnershipFilter(requestingUser) {
  if (requestingUser.role === "admin") {
    return { ...LEAD_NOT_DELETED };
  }

  // Without leads.view (18 Dec 2026: anyone can be made a lead's owner) a
  // person sees only the leads they own.
  if (requestingUser.role === "manager" && can(requestingUser, "leads", "view")) {
    const teamMembers = await User.find({ managerId: requestingUser._id }).select("_id");
    const visibleOwnerIds = teamMembers.map((member) => member._id);
    visibleOwnerIds.push(requestingUser._id);
    return { ownerId: { $in: visibleOwnerIds }, ...LEAD_NOT_DELETED };
  }

  return { ownerId: requestingUser._id, ...LEAD_NOT_DELETED };
}

/**
 * Fetches a lead only if it is within the requesting user's scope. Returns a
 * 404 (not a 403) for out-of-scope leads so an out-of-scope user can't tell
 * the difference between "doesn't exist" and "exists but isn't yours".
 */
async function getLeadInScope(leadId, requestingUser) {
  const ownershipFilter = await resolveOwnershipFilter(requestingUser);
  const lead = await Lead.findOne({ _id: leadId, ...ownershipFilter });

  if (!lead) {
    throw new ApiError(404, "Lead not found");
  }

  return lead;
}

/**
 * Sales associates can only ever create leads owned by themselves, no matter
 * what ownerId they send. Admins/managers may assign a lead to anyone.
 */
function resolveOwnerIdForCreate(requestedOwnerId, requestingUser) {
  if (requestingUser.role === "sales_associate") {
    return requestingUser._id;
  }

  return requestedOwnerId || requestingUser._id;
}

export async function createLead(payload, requestingUser) {
  const ownerId = resolveOwnerIdForCreate(payload.ownerId, requestingUser);

  const lead = await Lead.create({
    name: payload.name,
    email: payload.email || null,
    phone: payload.phone,
    companyName: payload.companyName,
    source: payload.source,
    status: payload.status || "new",
    businessStage: payload.businessStage || "new",
    ownerId,
    budget: payload.budget ?? null,
    followUpDate: payload.followUpDate || null,
    followUpNote: payload.followUpNote || null,
    notes: payload.notes,
    lostReason: payload.status === "lost" ? payload.lostReason : null,
    clientType: payload.clientType,
    siteAddress: payload.siteAddress || null,
    monthlyElectricityBill: payload.monthlyElectricityBill ?? null,
    estimatedUnitsConsumed: payload.estimatedUnitsConsumed ?? null,
    estimatedCapacityKw: payload.estimatedCapacityKw ?? null,
    roofType: payload.roofType || null,
    connectionType: payload.connectionType || null,
    subsidyApplicable: payload.subsidyApplicable ?? false,
    siteSurveyStatus: payload.siteSurveyStatus || "not_scheduled",
    siteSurveyDate: payload.siteSurveyDate || null,
  });

  await recordAudit({ actor: requestingUser, action: "created", entityType: "lead", entityId: lead._id, entityLabel: leadLabel(lead) });

  await notifyLeadAssignment(lead, requestingUser);
  await notifyLeadCreation(lead);

  return lead;
}

/**
 * Shared by `listLeads` and `getLeadCount` below — the same ownership/
 * search/follow-up/status/owner/client-type filter, built once so the
 * count endpoint (sidebar badge, §7.26) can't drift out of sync with what
 * the list view itself actually shows.
 */
async function buildLeadFilter(filters, requestingUser) {
  const ownershipFilter = await resolveOwnershipFilter(requestingUser);
  const searchFilter = buildSearchFilter(filters.search);
  const followUpFilter = buildFollowUpFilter(filters.followUp);
  const statusFilter = filters.status ? { status: filters.status } : {};
  const ownerFilter = filters.owner ? { ownerId: filters.owner } : {};
  const clientTypeFilter = filters.clientType ? { clientType: filters.clientType } : {};
  // Hot leads still in play (audit 15 Dec 2026): the dashboard's hot count.
  const hotFilter = filters.hot === "true" || filters.hot === true ? { isHot: true, ...OPEN_LEAD } : {};

  return {
    $and: [ownershipFilter, searchFilter, followUpFilter, statusFilter, ownerFilter, clientTypeFilter, hotFilter],
  };
}

export async function listLeads(filters, requestingUser) {
  const combinedFilter = await buildLeadFilter(filters, requestingUser);

  const leads = await Lead.find(combinedFilter).sort({ createdAt: -1 });

  return leads;
}

/**
 * `GET /leads/count` (§7.26, sidebar badge) — a lightweight
 * `countDocuments`, not a full `find()` the frontend would otherwise have
 * to fetch in its entirety just to read `.length`. Same ownership scoping
 * as `listLeads` (admin sees org-wide, manager sees their team, everyone
 * else sees only their own), via the same `buildLeadFilter` helper — this
 * count can never disagree with what `GET /leads?status=new` itself would
 * return for the same caller.
 */
export async function getLeadCount(filters, requestingUser) {
  const combinedFilter = await buildLeadFilter(filters, requestingUser);

  return Lead.countDocuments(combinedFilter);
}

function buildSearchFilter(search) {
  if (!search) {
    return {};
  }

  const pattern = new RegExp(escapeRegExp(search), "i");

  return {
    $or: [{ name: pattern }, { companyName: pattern }, { email: pattern }, { phone: pattern }],
  };
}

// Prevents a search string containing regex special characters (e.g. "(", "*")
// from throwing or matching unexpected records.
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// A lead still in play: not Won, not Not eligible ("lost"). A closed lead
// keeps whatever follow-up date it last had, and must not show as a call to
// make (audit 15 Dec 2026: the dashboard listed Won leads as overdue).
const OPEN_LEAD = { status: { $nin: ["won", "lost"] } };

const DAY_MS = 24 * 60 * 60 * 1000;
const INDIA_OFFSET_MS = 330 * 60 * 1000; // UTC+5:30, no daylight saving

/** Midnight at the start of today in India, as an instant (the server runs in UTC). */
function startOfIndiaToday(now = new Date()) {
  return new Date(Math.floor((now.getTime() + INDIA_OFFSET_MS) / DAY_MS) * DAY_MS - INDIA_OFFSET_MS);
}

/**
 * "this_week" is a rolling 7-day window starting today, not the calendar
 * Mon–Sun week — simpler to reason about and matches "upcoming" intent.
 * Days are India days, and today/overdue/this_week list open leads only.
 */
function buildFollowUpFilter(followUp) {
  if (!followUp) {
    return {};
  }

  const startOfToday = startOfIndiaToday();
  const startOfTomorrow = new Date(startOfToday.getTime() + DAY_MS);
  const oneWeekFromNow = new Date(startOfToday.getTime() + 7 * DAY_MS);

  if (followUp === "today") {
    return { followUpDate: { $gte: startOfToday, $lt: startOfTomorrow }, ...OPEN_LEAD };
  }

  if (followUp === "overdue") {
    return { followUpDate: { $lt: startOfToday }, ...OPEN_LEAD };
  }

  if (followUp === "this_week") {
    return { followUpDate: { $gte: startOfToday, $lt: oneWeekFromNow }, ...OPEN_LEAD };
  }

  if (followUp === "none") {
    return { followUpDate: null };
  }

  return {};
}

export async function getLeadDetail(leadId, requestingUser) {
  return getLeadInScope(leadId, requestingUser);
}

export async function updateLead(leadId, payload, requestingUser) {
  const lead = await getLeadInScope(leadId, requestingUser);

  const nextStatus = payload.status !== undefined ? payload.status : lead.status;
  const nextLostReason = payload.lostReason !== undefined ? payload.lostReason : lead.lostReason;

  if (nextStatus === "lost" && !nextLostReason) {
    throw new ApiError(400, "A reason is required when a lead is marked Not eligible");
  }

  const updatableFields = [
    "name",
    "email",
    "phone",
    "companyName",
    "source",
    "status",
    "businessStage",
    "budget",
    "followUpDate",
    "followUpNote",
    "notes",
    "lostReason",
    "clientType",
    "siteAddress",
    "monthlyElectricityBill",
    "estimatedUnitsConsumed",
    "estimatedCapacityKw",
    "roofType",
    "connectionType",
    "subsidyApplicable",
    "siteSurveyStatus",
    "siteSurveyDate",
  ];

  // Reassigning a lead's owner ("Assign owner") is a manager/admin action —
  // a sales associate editing their own lead cannot hand it off to someone else.
  if (requestingUser.role !== "sales_associate") {
    updatableFields.push("ownerId");
  }

  const before = snapshot(lead);
  const previousOwnerId = String(lead.ownerId);
  const previousFollowUpTime = lead.followUpDate ? lead.followUpDate.getTime() : null;

  updatableFields.forEach((field) => {
    if (payload[field] !== undefined) {
      lead[field] = payload[field];
    }
  });

  // A rescheduled follow-up "re-arms" both reminders — otherwise a lead
  // reminded for its old followUpDate would silently never get reminded
  // again after being pushed to a new date, since the SentAt guards would
  // still be set from the previous one. See lead.model.js for the fields.
  const nextFollowUpTime = lead.followUpDate ? lead.followUpDate.getTime() : null;
  if (payload.followUpDate !== undefined && nextFollowUpTime !== previousFollowUpTime) {
    lead.followUpReminder24hSentAt = null;
    lead.followUpReminder15mSentAt = null;
  }

  await lead.save();

  await recordAudit({
    actor: requestingUser,
    action: "updated",
    entityType: "lead",
    entityId: lead._id,
    entityLabel: leadLabel(lead),
    changes: diffFields(before, snapshot(lead), [...updatableFields, "ownerId"].filter((f, i, all) => all.indexOf(f) === i)),
  });

  if (payload.ownerId !== undefined && String(lead.ownerId) !== previousOwnerId) {
    await notifyLeadAssignment(lead, requestingUser);
  }

  return lead;
}

/**
 * A soft delete (14 Dec 2026): the lead stays in the database, flagged and
 * stamped with who deleted it and when, hidden from every read and
 * restorable by the admin (`restoreLead` below). Same permission rule as
 * before — `leads.delete` on the route, the caller's own Leads scope here.
 */
export async function deleteLead(leadId, requestingUser) {
  const lead = await getLeadInScope(leadId, requestingUser);

  lead.isDeleted = true;
  lead.deletedAt = new Date();
  lead.deletedBy = requestingUser._id;
  await lead.save();

  await recordAudit({ actor: requestingUser, action: "deleted", entityType: "lead", entityId: lead._id, entityLabel: leadLabel(lead) });
}

/**
 * `POST /leads/bulk-delete` (14 Dec 2026) — admin only (the route uses
 * `requireAdmin`, whatever the permission template says). At most
 * `MAX_BULK_DELETE_LEADS` ids, no repeats, and `confirmCount` must equal
 * the number of ids: the number the admin typed into the confirm box, so a
 * request can never delete more leads than the person meant. One
 * `updateMany` soft-deletes them all; leads already deleted are left as
 * they were (their original deletedAt/deletedBy are kept).
 */
export async function bulkDeleteLeads({ ids, confirmCount } = {}, requestingUser) {
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new ApiError(400, "Send the ids of the leads to delete");
  }

  if (ids.length > MAX_BULK_DELETE_LEADS) {
    throw new ApiError(
      400,
      `You can delete up to ${MAX_BULK_DELETE_LEADS} leads at a time — ${ids.length} were sent`
    );
  }

  if (ids.some((id) => typeof id !== "string" || !mongoose.isValidObjectId(id))) {
    throw new ApiError(400, "One or more lead ids are not valid");
  }

  if (new Set(ids).size !== ids.length) {
    throw new ApiError(400, "The same lead was sent more than once");
  }

  if (typeof confirmCount !== "number" || confirmCount !== ids.length) {
    throw new ApiError(
      400,
      `To confirm, type the number of leads being deleted (${ids.length})`
    );
  }

  // Named first, so the audit log can say which leads went (by name).
  const doomed = await Lead.find({ _id: { $in: ids }, ...LEAD_NOT_DELETED }).select("name companyName").lean();

  const result = await Lead.updateMany(
    { _id: { $in: doomed.map((lead) => lead._id) }, ...LEAD_NOT_DELETED },
    { $set: { isDeleted: true, deletedAt: new Date(), deletedBy: requestingUser._id } }
  );

  await recordAuditMany(
    doomed.map((lead) => ({
      actor: requestingUser,
      action: "bulk_deleted",
      entityType: "lead",
      entityId: lead._id,
      entityLabel: leadLabel(lead),
    }))
  );

  return { deletedCount: result.modifiedCount };
}

/**
 * `GET /leads/deleted` (14 Dec 2026) — admin only. Every soft-deleted lead,
 * most recently deleted first, with the deleter's name.
 */
export async function listDeletedLeads() {
  return Lead.find({ isDeleted: true })
    .populate("deletedBy", "name")
    .sort({ deletedAt: -1 });
}

/**
 * `POST /leads/:id/restore` (14 Dec 2026) — admin only. Clears the delete
 * flags and records who restored it and when. A lead that is not deleted
 * (or does not exist) is a 404.
 */
export async function restoreLead(leadId, requestingUser) {
  if (!mongoose.isValidObjectId(leadId)) {
    throw new ApiError(404, "Deleted lead not found");
  }

  const lead = await Lead.findOne({ _id: leadId, isDeleted: true });

  if (!lead) {
    throw new ApiError(404, "Deleted lead not found");
  }

  lead.isDeleted = false;
  lead.deletedAt = null;
  lead.deletedBy = null;
  lead.deleteReason = null;
  lead.restoredAt = new Date();
  lead.restoredBy = requestingUser._id;
  await lead.save();

  await recordAudit({ actor: requestingUser, action: "restored", entityType: "lead", entityId: lead._id, entityLabel: leadLabel(lead) });

  return lead;
}

export async function changeLeadStatus(leadId, { status, lostReason }, requestingUser) {
  const lead = await getLeadInScope(leadId, requestingUser);

  if (status === "lost" && !lostReason) {
    throw new ApiError(400, "A reason is required when marking a lead Not eligible");
  }

  const before = snapshot(lead);
  lead.status = status;

  if (status === "lost") {
    lead.lostReason = lostReason;
  }

  await lead.save();

  await recordAudit({
    actor: requestingUser,
    action: "updated",
    entityType: "lead",
    entityId: lead._id,
    entityLabel: leadLabel(lead),
    changes: diffFields(before, snapshot(lead), ["status", "lostReason"]),
  });

  return lead;
}

export async function toggleHotFlag(leadId, requestingUser) {
  const lead = await getLeadInScope(leadId, requestingUser);

  lead.isHot = !lead.isHot;

  await lead.save();

  await recordAudit({
    actor: requestingUser,
    action: "updated",
    entityType: "lead",
    entityId: lead._id,
    entityLabel: leadLabel(lead),
    changes: [{ field: "isHot", before: !lead.isHot, after: lead.isHot }],
  });

  return lead;
}

export async function logLeadCall(leadId, callData, requestingUser) {
  await getLeadInScope(leadId, requestingUser);

  const call = await LeadCall.create({
    leadId,
    calledAt: callData.calledAt,
    durationSeconds: callData.durationSeconds || 0,
    outcome: callData.outcome,
    notes: callData.notes,
  });

  return call;
}

export async function getLeadCallHistory(leadId, requestingUser) {
  await getLeadInScope(leadId, requestingUser);

  const calls = await LeadCall.find({ leadId }).sort({ calledAt: -1 });

  return calls;
}

/**
 * Creates a real Customer from this lead's data (§7.2/leads-customer-
 * functional-spec.md "From Lead Conversion"): companyName/email/phone/source
 * are pre-filled from the lead but overridable via `payload` — the caller
 * is expected to have added the fields a Lead has no equivalent for
 * (projectManagerId, billing details, etc.) before calling this. Sets
 * `convertedCustomerId` on the lead — the closest thing this system has to
 * "archiving" it, since Lead has no separate archived flag and its status
 * enum is unchanged by conversion (the caller marks it "won" beforehand, as
 * its own explicit action, not something this function forces).
 *
 * `clientType`/`siteAddress`/`roofType`/`connectionType`/`estimatedCapacityKw`
 * are always carried over from the lead itself (same fallback pattern as
 * companyName/email/etc. above) — these are exactly the 5 fields this task
 * specifies get copied at conversion time. Every other solar field on
 * Customer (installedCapacityKw, warranty dates, netMeteringStatus, etc.) has
 * no Lead-side equivalent and is deliberately left unset here, filled in
 * later via a normal Customer edit.
 */
export async function convertLeadToCustomer(leadId, payload, requestingUser) {
  const lead = await getLeadInScope(leadId, requestingUser);

  // Once only (audit 15 Dec 2026: a second press made a second customer).
  // A customer that has since been deleted does not count, so the lead can
  // be converted again.
  if (lead.convertedCustomerId) {
    const existing = await Customer.findById(lead.convertedCustomerId).select("companyName");
    if (existing) {
      throw new ApiError(409, `This lead was already converted to customer "${existing.companyName}"`);
    }
  }

  const customer = await createCustomer(
    {
      companyName: payload.companyName || lead.companyName || lead.name,
      email: payload.email !== undefined ? payload.email : lead.email,
      phone: payload.phone !== undefined ? payload.phone : lead.phone,
      source: payload.source !== undefined ? payload.source : lead.source,
      ownerId: payload.ownerId || lead.ownerId,
      projectManagerId: payload.projectManagerId,
      billingType: payload.billingType,
      billingName: payload.billingName,
      billingAddress: payload.billingAddress,
      billingState: payload.billingState,
      gstin: payload.gstin,
      website: payload.website,
      industry: payload.industry,
      notes: payload.notes,
      clientType: payload.clientType !== undefined ? payload.clientType : lead.clientType,
      siteAddress: payload.siteAddress !== undefined ? payload.siteAddress : lead.siteAddress,
      roofType: payload.roofType !== undefined ? payload.roofType : lead.roofType,
      connectionType: payload.connectionType !== undefined ? payload.connectionType : lead.connectionType,
      estimatedCapacityKw:
        payload.estimatedCapacityKw !== undefined ? payload.estimatedCapacityKw : lead.estimatedCapacityKw,
    },
    requestingUser
  );

  lead.convertedCustomerId = customer._id;
  await lead.save();

  await recordAudit({
    actor: requestingUser,
    action: "updated",
    entityType: "lead",
    entityId: lead._id,
    entityLabel: leadLabel(lead),
    changes: [{ field: "convertedCustomerId", before: null, after: String(customer._id) }],
  });

  return customer;
}

export async function listLeadSources() {
  const existingCount = await LeadSource.countDocuments();

  if (existingCount === 0) {
    const seedDocs = DEFAULT_LEAD_SOURCES.map((name) => ({ name }));
    await LeadSource.insertMany(seedDocs);
  }

  return LeadSource.find().sort({ name: 1 });
}

const COLUMN_ALIASES = {
  name: ["name"],
  email: ["email"],
  phone: ["phone"],
  companyName: ["companyname", "company name", "company"],
  source: ["source"],
  status: ["status"],
  budget: ["budget"],
};

// Normalizes for comparison — case/whitespace shouldn't decide whether two
// rows count as "the same" lead (an email typed in different case, or a
// phone number with stray whitespace from a spreadsheet export, is still a
// duplicate).
function normalizeForDupeCheck(value) {
  return value ? value.trim().toLowerCase() : "";
}

/**
 * Bulk-creates leads from an uploaded CSV or Excel file. The first row is
 * treated as a header row; column names are matched case-insensitively
 * against the aliases above. Every imported lead is owned by the importing
 * user — mapping an "Owner" column to a different user is not supported yet.
 *
 * Duplicate check: a row matching an existing lead's email OR phone
 * (checked org-wide, not just the importer's own leads — a duplicate could
 * have been created by anyone) is skipped rather than imported.
 * Deliberately NOT companyName — multiple genuine, distinct contacts can
 * legitimately share the same company. Checked against both already-saved
 * leads AND rows already accepted earlier in this same file, so two rows in
 * one upload sharing an email/phone don't both get created — only the
 * first is kept. Only non-empty values are compared.
 *
 * Each skipped row is tagged `type: "invalid"` (missing name / bad status)
 * or `type: "duplicate"` (with `matchedField` and, when it matched an
 * already-saved lead rather than an earlier row in this same file,
 * `existingLeadId`/`existingLeadName` so the admin can look it up) — see
 * backend/README.md's Leads Import section for the full contract.
 */
export async function importLeadsFromFile(fileBuffer, originalFileName, requestingUser) {
  const rows = await parseLeadRows(fileBuffer, originalFileName);

  // Deleted leads are not duplicates: re-importing a deleted contact makes
  // a fresh lead (the deleted one stays restorable by the admin).
  const existingLeads = await Lead.find({ ...LEAD_NOT_DELETED }, "email phone name");
  const leadByEmail = new Map();
  const leadByPhone = new Map();

  existingLeads.forEach((lead) => {
    const email = normalizeForDupeCheck(lead.email);
    const phone = normalizeForDupeCheck(lead.phone);

    if (email) leadByEmail.set(email, lead);
    if (phone) leadByPhone.set(phone, lead);
  });

  const validLeads = [];
  const skipped = [];

  rows.forEach((row, index) => {
    const rowNumber = index + 2; // +1 for the header row, +1 to make it 1-indexed

    if (!row.name || !row.name.trim()) {
      skipped.push({ row: rowNumber, type: "invalid", reason: "Missing name" });
      return;
    }

    if (row.status && !LEAD_STATUSES.includes(row.status)) {
      skipped.push({ row: rowNumber, type: "invalid", reason: `Invalid status: ${row.status}` });
      return;
    }

    const email = normalizeForDupeCheck(row.email);
    const phone = normalizeForDupeCheck(row.phone);

    const emailMatch = email && leadByEmail.get(email);
    const phoneMatch = !emailMatch && phone && leadByPhone.get(phone);
    const match = emailMatch || phoneMatch;

    if (match) {
      const matchedField = emailMatch ? "email" : "phone";
      const matchedValue = emailMatch ? row.email : row.phone;
      // Rows already accepted earlier in this same file aren't saved yet (the
      // real insert happens once, after every row is processed), so they
      // have no Mongo _id to reference — point back at that row number
      // instead of an existing-lead id/name in that case.
      const reason = match.row
        ? `Duplicate: ${matchedField} "${matchedValue}" matches row ${match.row} earlier in this file`
        : `Duplicate: ${matchedField} "${matchedValue}" matches existing lead "${match.name}" (${match._id})`;

      skipped.push({
        row: rowNumber,
        type: "duplicate",
        reason,
        matchedField,
        ...(match.row ? {} : { existingLeadId: String(match._id), existingLeadName: match.name }),
      });
      return;
    }

    const newLeadRef = { row: rowNumber, name: row.name };
    if (email) leadByEmail.set(email, newLeadRef);
    if (phone) leadByPhone.set(phone, newLeadRef);

    validLeads.push({
      name: row.name,
      email: row.email || null,
      phone: row.phone,
      companyName: row.companyName,
      source: row.source,
      status: row.status || "new",
      budget: row.budget ? Number(row.budget) : null,
      ownerId: requestingUser._id,
      // The CSV/Excel column set (see COLUMN_ALIASES above) has no client-type
      // column, but `clientType` is a required schema field — "residential"
      // is the most common case for a bulk-imported lead with no other
      // signal, and it's always editable afterward like any other field.
      clientType: "residential",
    });
  });

  const createdLeads = validLeads.length > 0 ? await Lead.insertMany(validLeads) : [];

  await recordAuditMany(
    createdLeads.map((lead) => ({
      actor: requestingUser,
      action: "created",
      entityType: "lead",
      entityId: lead._id,
      entityLabel: leadLabel(lead),
    }))
  );

  const duplicateCount = skipped.filter((entry) => entry.type === "duplicate").length;
  const failedCount = skipped.filter((entry) => entry.type === "invalid").length;

  return {
    importedCount: createdLeads.length,
    duplicateCount,
    failedCount,
    skippedCount: skipped.length,
    skipped,
  };
}

async function parseLeadRows(fileBuffer, originalFileName) {
  const workbook = new ExcelJS.Workbook();
  const isCsv = originalFileName?.toLowerCase().endsWith(".csv");

  if (isCsv) {
    // Wrapping in an array makes Readable.from emit the buffer as one chunk —
    // passing a Buffer directly would iterate it byte-by-byte instead.
    await workbook.csv.read(Readable.from([fileBuffer]));
  } else {
    await workbook.xlsx.load(fileBuffer);
  }

  const worksheet = workbook.worksheets[0];

  if (!worksheet) {
    throw new ApiError(400, "The uploaded file has no readable sheet");
  }

  const headerRow = worksheet.getRow(1);
  const columnIndexByField = mapColumnsToFields(headerRow);

  const rows = [];

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) {
      return;
    }

    const rowData = {};

    Object.entries(columnIndexByField).forEach(([field, columnIndex]) => {
      const cellValue = row.getCell(columnIndex).value;
      rowData[field] =
        cellValue !== null && cellValue !== undefined ? String(cellValue).trim() : "";
    });

    rows.push(rowData);
  });

  return rows;
}

function mapColumnsToFields(headerRow) {
  const columnIndexByField = {};

  headerRow.eachCell((cell, colNumber) => {
    const headerText = String(cell.value || "")
      .trim()
      .toLowerCase();

    Object.entries(COLUMN_ALIASES).forEach(([field, aliases]) => {
      if (aliases.includes(headerText)) {
        columnIndexByField[field] = colNumber;
      }
    });
  });

  return columnIndexByField;
}

/**
 * Exports the current filtered lead list as an Excel workbook buffer.
 * Cloudinary isn't wired up yet (deferred to Phase 2/3), so this streams the
 * file directly instead of going through the shared reports pipeline planned
 * for Phase 8 (.context/final-plan.md §7.11).
 */
const CLIENT_TYPE_LABELS = { residential: "Residential", commercial: "Commercial", industrial: "Industrial" };

/** India date-time as text: ExcelJS writes a Date in UTC, a day early for evening IST times. */
function indiaDateTime(date) {
  return date
    ? new Date(date).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })
    : null;
}

export async function exportLeadsToExcel(filters, requestingUser) {
  const leads = await listLeads(filters, requestingUser);
  await Lead.populate(leads, { path: "ownerId", select: "name" });

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("Leads");

  // Owner, client type, site, hot, follow-up note and the Not eligible
  // reason added in the 15 Dec 2026 audit — what the office works from.
  worksheet.columns = [
    { header: "Name", key: "name", width: 25 },
    { header: "Company", key: "companyName", width: 25 },
    { header: "Email", key: "email", width: 25 },
    { header: "Phone", key: "phone", width: 18 },
    { header: "Source", key: "source", width: 18 },
    { header: "Status", key: "status", width: 16 },
    { header: "Owner", key: "owner", width: 20 },
    { header: "Client Type", key: "clientType", width: 14 },
    { header: "Site Address", key: "siteAddress", width: 30 },
    { header: "Capacity (kW)", key: "estimatedCapacityKw", width: 12 },
    { header: "Hot", key: "hot", width: 8 },
    { header: "Business Stage", key: "businessStage", width: 16 },
    { header: "Budget", key: "budget", width: 14 },
    { header: "Follow Up Date", key: "followUpDate", width: 22 },
    { header: "Follow-up Note", key: "followUpNote", width: 30 },
    { header: "Not eligible reason", key: "lostReason", width: 30 },
    { header: "Created At", key: "createdAt", width: 22 },
  ];

  leads.forEach((lead) => {
    worksheet.addRow({
      name: lead.name,
      companyName: lead.companyName,
      email: lead.email,
      phone: lead.phone,
      source: lead.source,
      status: leadStatusLabel(lead.status),
      owner: lead.ownerId?.name || "[Deleted User]",
      clientType: CLIENT_TYPE_LABELS[lead.clientType] || lead.clientType || null,
      siteAddress: lead.siteAddress,
      estimatedCapacityKw: lead.estimatedCapacityKw,
      hot: lead.isHot ? "Yes" : "No",
      businessStage: lead.businessStage,
      budget: lead.budget,
      followUpDate: indiaDateTime(lead.followUpDate),
      followUpNote: lead.followUpNote,
      lostReason: lead.status === "lost" ? lead.lostReason : null,
      createdAt: indiaDateTime(lead.createdAt),
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();

  return buffer;
}

const REMINDER_EXCLUDED_STATUSES = ["won", "lost"];

/**
 * "Push for upcoming follow-ups: 24h and 15min before, via cron"
 * (leads-customer-functional-spec.md / final-plan.md §7.1). Called by
 * `src/cron/leadFollowUpReminderCron.js` on a 5-minute tick — deliberately a
 * "due within the window and not yet sent" check rather than an exact-match
 * window, so a cron restart or a delayed tick can never cause a reminder to
 * be silently skipped: once `followUpDate` falls inside the next 24h (or
 * 15m), it stays a match on every subsequent tick until the
 * `followUpReminder*SentAt` guard is set, at which point it stops matching
 * for good (see lead.model.js for those fields, and `updateLead` above for
 * how a rescheduled follow-up resets them). A follow-up that's already
 * fully passed (server was down through the whole window) never gets a
 * reminder at all — this is a "before it's due" nudge, not an
 * after-the-fact one; the existing `followUp=overdue` filter already
 * surfaces those. `won`/`lost` leads are excluded — there's nothing left to
 * follow up on.
 */
export async function sendDueFollowUpReminders(referenceDate = new Date()) {
  const [sent24h, sent15m] = await Promise.all([
    sendRemindersForWindow({
      referenceDate,
      windowMs: 24 * 60 * 60 * 1000,
      sentAtField: "followUpReminder24hSentAt",
      windowLabel: "24 hours",
    }),
    sendRemindersForWindow({
      referenceDate,
      windowMs: 15 * 60 * 1000,
      sentAtField: "followUpReminder15mSentAt",
      windowLabel: "15 minutes",
    }),
  ]);

  return { reminders24h: sent24h, reminders15m: sent15m };
}

async function sendRemindersForWindow({ referenceDate, windowMs, sentAtField, windowLabel }) {
  const dueLeads = await Lead.find({
    followUpDate: { $gt: referenceDate, $lte: new Date(referenceDate.getTime() + windowMs) },
    [sentAtField]: null,
    status: { $nin: REMINDER_EXCLUDED_STATUSES },
    ...LEAD_NOT_DELETED,
  });

  for (const lead of dueLeads) {
    await createNotification(
      lead.ownerId,
      "lead_follow_up_due",
      `Follow-up due in ${windowLabel} for ${lead.name}${lead.companyName ? ` (${lead.companyName})` : ""}`,
      { module: "leads", id: lead._id }
    );

    lead[sentAtField] = referenceDate;
    await lead.save();
  }

  return dueLeads.length;
}

// --- Website lead-intake webhook (§7.25) ---------------------------------

// Wrapper/meta keys a webhook integration (Forminator's included) commonly
// sends alongside the actual form fields — excluded before keyword-matching
// below so e.g. `form_name` (the FORM's name, not the submitter's) never
// gets mistaken for a "name" field just because it contains that substring.
const INTAKE_META_KEYS = new Set([
  "form_id",
  "form_name",
  "entry_id",
  "form_url",
  "page_url",
  "submission_id",
  "date_created",
  "ip",
  "user_agent",
  "referer",
  "referrer",
  // Confirmed from a real, live Forminator submission on the actual
  // "Smartrays contact" form (2026-07-31) — the guessed names above turned
  // out not to match Forminator's real export shape at all; kept alongside
  // them rather than replacing them, since a differently-configured form
  // could still send either set.
  "referer_url",
  "_wp_http_referer",
  "page_id",
  "form_type",
  "current_url",
  "render_id",
  "form_uid",
  "_forminator_user_ip",
  "form_title",
  "entry_time",
]);

// The PRIMARY, confirmed-correct field mapping for the real "Smartrays
// contact" Forminator form (captured 2026-07-31 from an actual live
// submission) — checked by exact key before the keyword-based best-effort
// matching below, not a guess. The keyword matching remains in place, and
// is still tried whenever one of these exact keys is missing, as the
// defensive fallback for any OTHER Forminator form on this site that
// numbers its fields differently (e.g. `name_2`).
const PRIMARY_INTAKE_FIELD_KEYS = {
  name: "name_1",
  email: "email_1",
  phone: "phone_1",
  message: "textarea_1",
};

/**
 * Forminator's webhook add-on (and similar WordPress form plugins) don't
 * all share one fixed payload shape — some post a flat object of
 * `field-id: value` pairs at the root, some nest it under `data`, and
 * Forminator's own raw entry export shape is a `fields: [{name, value}]`
 * array. Normalizes all three into one flat `{ fieldKey: value }` object so
 * the keyword-matching below doesn't need to know which shape arrived.
 */
function flattenWebsiteIntakePayload(rawPayload) {
  if (!rawPayload || typeof rawPayload !== "object") {
    return {};
  }

  if (Array.isArray(rawPayload.fields)) {
    const flat = {};
    rawPayload.fields.forEach((field) => {
      const key = field?.name || field?.id;
      if (key) {
        flat[key] = field.value;
      }
    });
    return flat;
  }

  if (rawPayload.data && typeof rawPayload.data === "object" && !Array.isArray(rawPayload.data)) {
    return rawPayload.data;
  }

  return rawPayload;
}

/**
 * Best-effort field mapping: there is no fixed, known set of field ids for
 * the actual WordPress form (Forminator auto-generates ids like `name-1`,
 * `email-1`, `textarea-1` per form, and they differ per site/form), so this
 * matches on whichever key *contains* one of the given keywords rather than
 * an exact id. `excludeKeys` lets an earlier, more specific match (e.g.
 * "company") claim a key so a later, broader search (e.g. "name") can't
 * also match it — see the extraction order below.
 */
function extractIntakeField(flatFields, keywords, excludeKeys) {
  const entry = Object.entries(flatFields).find(([key, value]) => {
    if (excludeKeys.has(key)) return false;
    if (INTAKE_META_KEYS.has(key.toLowerCase())) return false;
    if (value === undefined || value === null || value === "") return false;

    const lowerKey = key.toLowerCase();
    return keywords.some((keyword) => lowerKey.includes(keyword));
  });

  return entry || null;
}

/**
 * Tries the exact, confirmed-correct `PRIMARY_INTAKE_FIELD_KEYS` entry
 * first; only falls back to the best-effort keyword search above when that
 * exact key is missing/empty (a different Forminator form on this site
 * numbering its fields differently). `viaPrimary` tells the caller whether
 * this value came from the confirmed mapping or a fallback guess — used
 * below to decide whether the safety-net raw-JSON dump is still needed.
 */
function extractPrimaryOrFallbackField(flatFields, primaryKey, keywords, usedKeys) {
  if (primaryKey && !usedKeys.has(primaryKey)) {
    const rawValue = flatFields[primaryKey];
    if (rawValue !== undefined && rawValue !== null && rawValue !== "") {
      usedKeys.add(primaryKey);
      return { entry: [primaryKey, rawValue], viaPrimary: true };
    }
  }

  const entry = extractIntakeField(flatFields, keywords, usedKeys);
  if (entry) usedKeys.add(entry[0]);
  return { entry, viaPrimary: false };
}

/**
 * `POST /leads/website-intake` (§7.25) — creates a Lead from a public,
 * unauthenticated WordPress/Forminator form submission (see
 * lead.routes.js#verifyWebsiteIntakeToken for the shared-secret gate this
 * sits behind). There is no `requestingUser` here, unlike every other lead-
 * creation path, so two things `createLead` normally gets for free have to
 * be decided explicitly:
 *
 * - `ownerId`: assigned to the longest-tenured admin account. Mirrors this
 *   codebase's existing "no explicit owner → assign to the highest-
 *   authority actor available" rule (`resolveOwnerIdForCreate` above
 *   defaults non-sales-associate creators to themselves) — here there's no
 *   creator at all, so an admin is the natural fallback, and whoever holds
 *   that role can reassign it from the Leads table like any other lead.
 * - `clientType`: **left genuinely unset** (2026-07-31 — corrects an earlier
 *   defaulted-to-"residential" version of this function that contradicted
 *   this confirmed decision, made possible only because `clientType` used
 *   to be `required: true` at the schema level; it no longer is, see
 *   lead.model.js) when the submitted form has no recognizable client-type
 *   signal — whoever qualifies the lead (admin/manager, via the normal Edit
 *   Lead flow) fills it in, rather than the system guessing. A caller that
 *   does send a recognizable client-type value still gets it set directly
 *   (matched the same best-effort way as the other fields).
 *
 * Field mapping for name/email/phone/message tries the exact, confirmed
 * `PRIMARY_INTAKE_FIELD_KEYS` first (`name_1`/`email_1`/`phone_1`/
 * `textarea_1` — captured from a real, live submission on the actual
 * "Smartrays contact" form, 2026-07-31) and only falls back to best-effort
 * keyword matching (see `extractIntakeField` above) when one of those exact
 * keys is missing, for any OTHER Forminator form on this site that numbers
 * its fields differently. `companyName`/`clientType` have no confirmed
 * primary key yet, so they still go through keyword matching unconditionally.
 * To make sure nothing is ever silently lost when a field genuinely had to
 * be guessed, the full raw payload is still appended to `notes` as JSON in
 * that case — but NOT when every one of name/email/phone/message that had
 * a value came from the confirmed primary mapping, since there's nothing
 * uncertain left to guard against.
 */
/** Last 10 digits of a phone number ("+91 98765 00011" → "9876500011"), or null. */
function phoneKey(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : null;
}

/**
 * An open lead (not Won, not Not eligible, not deleted, not converted) with
 * this phone — compared on the last 10 digits, so "+91 98765 00011" and
 * "9876500011" match — or this email, any case. The oldest one.
 */
async function findOpenLeadForContact({ phone, email }) {
  const or = [];
  const key = phoneKey(phone);
  if (key) or.push({ phone: new RegExp(`${key.split("").join("\\D*")}\\D*$`) });
  if (email) or.push({ email: new RegExp(`^${escapeRegExp(email.trim())}$`, "i") });
  if (or.length === 0) return null;

  return Lead.findOne({ ...LEAD_NOT_DELETED, ...OPEN_LEAD, convertedCustomerId: null, $or: or }).sort({ createdAt: 1 });
}

export async function createLeadFromWebsiteIntake(rawPayload) {
  const flatFields = flattenWebsiteIntakePayload(rawPayload);
  const usedKeys = new Set();

  const companyEntry = extractIntakeField(flatFields, ["company", "business"], usedKeys);
  if (companyEntry) usedKeys.add(companyEntry[0]);

  const { entry: emailEntry, viaPrimary: emailViaPrimary } = extractPrimaryOrFallbackField(
    flatFields,
    PRIMARY_INTAKE_FIELD_KEYS.email,
    ["email"],
    usedKeys
  );

  const { entry: phoneEntry, viaPrimary: phoneViaPrimary } = extractPrimaryOrFallbackField(
    flatFields,
    PRIMARY_INTAKE_FIELD_KEYS.phone,
    ["phone", "mobile", "whatsapp"],
    usedKeys
  );

  const clientTypeEntry = extractIntakeField(flatFields, ["client-type", "clienttype", "property-type"], usedKeys);
  if (clientTypeEntry) usedKeys.add(clientTypeEntry[0]);

  const { entry: messageEntry, viaPrimary: messageViaPrimary } = extractPrimaryOrFallbackField(
    flatFields,
    PRIMARY_INTAKE_FIELD_KEYS.message,
    ["message", "textarea", "comment", "note", "query", "requirement"],
    usedKeys
  );

  // Checked last so "company"/"business"/etc. keys already claimed above
  // are excluded from matching here too (both directions rely on
  // `usedKeys` — order between company/email/phone/message doesn't matter
  // to each other, only that name is resolved after all of them).
  const { entry: nameEntry, viaPrimary: nameViaPrimary } = extractPrimaryOrFallbackField(
    flatFields,
    PRIMARY_INTAKE_FIELD_KEYS.name,
    ["name"],
    usedKeys
  );

  const name = nameEntry ? String(nameEntry[1]).trim() : null;
  const phone = phoneEntry ? String(phoneEntry[1]).trim() : null;
  const email = emailEntry ? String(emailEntry[1]).trim() : null;

  // A guess actually happened only when a field resolved to a real value
  // via the keyword fallback, not the confirmed primary key — a field with
  // no value at all (simply absent from this form) isn't a "guess."
  const anyCoreFieldWasGuessed = [
    [nameEntry, nameViaPrimary],
    [emailEntry, emailViaPrimary],
    [phoneEntry, phoneViaPrimary],
    [messageEntry, messageViaPrimary],
  ].some(([entry, viaPrimary]) => entry && !viaPrimary);

  if (!name || !(phone || email)) {
    throw new ApiError(
      400,
      "Unable to find a name and a phone or email in the submitted form"
    );
  }

  // The same person writing in again while their lead is still open
  // (audit 15 Dec 2026: two identical leads, two salespeople calling one
  // customer). The enquiry is added to that lead's notes and its owner is
  // told; no second lead. A Won, Not eligible or deleted lead does not
  // count — a returning customer starts a fresh enquiry.
  const repeatOf = await findOpenLeadForContact({ phone, email });
  if (repeatOf) {
    const message = messageEntry ? String(messageEntry[1]).trim() : "";
    const stamp = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
    const entry = `Repeat website enquiry (${stamp}) from ${name}${message ? `: ${message}` : ""}`;
    repeatOf.notes = repeatOf.notes ? `${repeatOf.notes}\n\n---\n${entry}` : entry;
    await repeatOf.save();
    await createNotification(repeatOf.ownerId, "lead_assigned", `${repeatOf.name} wrote in again from the website`, {
      module: "leads",
      id: repeatOf._id,
    });
    repeatOf.$locals.repeatEnquiry = true;
    return repeatOf;
  }

  const owner = await User.findOne({ role: "admin" }).sort({ createdAt: 1 });
  if (!owner) {
    throw new ApiError(500, "No admin account exists to own website-submitted leads");
  }

  // Left genuinely unset (not defaulted to "residential" or anything else)
  // when the submitted form has no recognizable client-type signal — a
  // confirmed design decision, not an oversight: whoever qualifies the
  // lead (admin/manager, via the normal Edit Lead flow) fills this in,
  // rather than the system guessing. `clientType` is schema-optional
  // specifically to allow this — see lead.model.js's own comment.
  const rawClientType = clientTypeEntry ? String(clientTypeEntry[1]).trim().toLowerCase() : null;
  const clientType = CLIENT_TYPES.includes(rawClientType) ? rawClientType : undefined;

  const notesParts = [];
  if (messageEntry) {
    notesParts.push(String(messageEntry[1]).trim());
  }
  // Safety-net raw-JSON dump, skipped when every core field that had a
  // value came from the confirmed primary mapping — see the docblock above.
  if (anyCoreFieldWasGuessed) {
    notesParts.push(`Raw website form submission:\n${JSON.stringify(rawPayload, null, 2)}`);
  }

  const lead = await Lead.create({
    name,
    email,
    phone,
    companyName: companyEntry ? String(companyEntry[1]).trim() : undefined,
    source: "Website",
    ownerId: owner._id,
    clientType,
    notes: notesParts.join("\n\n---\n"),
  });

  await createNotification(
    owner._id,
    "lead_assigned",
    `New website lead: ${lead.name}${lead.companyName ? ` (${lead.companyName})` : ""}`,
    { module: "leads", id: lead._id }
  );
  await notifyLeadCreation(lead);

  return lead;
}

// The public complaint form's "New requirement" choice (2026-10-23).
export const COMPLAINT_FORM_LEAD_SOURCE = "Website complaint form";

const PREFERRED_TIME_LABELS = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  anytime: "Any time",
};

/**
 * A "New requirement" (new installation, extra panels…) sent through the
 * public complaint form becomes a lead for sales, not a complaint. Owned by
 * the longest-tenured admin, the same rule as `createLeadFromWebsiteIntake`,
 * with the same notifications. The source is added to the editable source
 * list on first use, so it can be filtered on like any other.
 */
export async function createLeadFromComplaintForm({ name, phone, address, companyName, description, callbackTime, location }) {
  const owner = await User.findOne({ role: "admin" }).sort({ createdAt: 1 });
  if (!owner) {
    throw new ApiError(500, "No admin account exists to own website-submitted leads");
  }

  await LeadSource.updateOne(
    { name: COMPLAINT_FORM_LEAD_SOURCE },
    { $setOnInsert: { name: COMPLAINT_FORM_LEAD_SOURCE, isActive: true } },
    { upsert: true }
  );

  const notes = [description];
  if (callbackTime) notes.push(`Preferred time to call: ${PREFERRED_TIME_LABELS[callbackTime] || callbackTime}`);
  if (location) notes.push(`Location: https://www.google.com/maps?q=${location.lat},${location.lng}`);

  const lead = await Lead.create({
    name,
    phone,
    companyName: companyName || undefined,
    source: COMPLAINT_FORM_LEAD_SOURCE,
    ownerId: owner._id,
    siteAddress: address,
    notes: notes.join("\n"),
  });

  await createNotification(owner._id, "lead_assigned", `New requirement from the complaint form: ${lead.name}`, {
    module: "leads",
    id: lead._id,
  });
  await notifyLeadCreation(lead);

  return lead;
}
