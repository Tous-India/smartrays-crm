import mongoose from "mongoose";
import ApiError from "../../utils/ApiError.js";
import { can } from "../../helpers/permission.helper.js";
import { uploadSurveyRoofPhoto, signedSurveyRoofPhotoUrl } from "../../services/cloudinary.service.js";
import { detectImageType } from "../ticket/publicComplaint.service.js";
import { resolveOwnershipFilter as resolveLeadOwnershipFilter } from "../lead/lead.service.js";
import { resolveOwnershipFilter as resolveCustomerOwnershipFilter } from "../customer/customer.service.js";
import Lead, { LEAD_NOT_DELETED } from "../lead/lead.model.js";
import Customer from "../customer/customer.model.js";
import Visit from "../visit/visit.model.js";
import Service from "../service/service.model.js";
import User from "../user/user.model.js";
import SiteSurvey, { SYSTEM_TYPES, BATTERY_TYPES, DISCOMS, PLANT_TYPES } from "./siteSurvey.model.js";

/**
 * Site surveys (11 Dec 2026, owner's brief part 5) — /api/v1/site-surveys.
 *
 * WHO MAY DO WHAT. No permission keys of their own; a survey belongs to a
 * lead or a customer, so it follows them:
 *   view         whoever can view that lead/customer (leads.view or
 *                customers.view AND the record inside their usual scope),
 *                plus the field staff who did a visit there
 *   create/edit  the admin; a manager who can view that lead/customer; the
 *                field staff who did a visit there (they were assigned to a
 *                visit for that lead/customer)
 * Out of reach is a 404, never a 403, so nobody learns a record exists.
 *
 * READ ONLY towards leads and customers: this file never writes to either.
 */

const PHOTO_MAX_BYTES = 8 * 1024 * 1024;
const TEXT_MAX = 1000;

// ---------- who may see / change what ----------

async function findTarget(kind, id) {
  if (!mongoose.isValidObjectId(id)) return null;
  // A deleted lead (14 Dec 2026 soft delete) is out of reach for everyone, the admin included.
  if (kind === "lead") return Lead.findOne({ _id: id, ...LEAD_NOT_DELETED }).select("name companyName phone email siteAddress ownerId").lean();
  return Customer.findById(id).select("companyName phone email siteAddress billingAddress ownerId").lean();
}

/** Inside the caller's usual Leads / Customers scope, with that module's view right. */
async function canViewInScope(kind, targetId, user) {
  if (kind === "lead") {
    if (!can(user, "leads", "view")) return false;
    return Boolean(await Lead.exists({ _id: targetId, ...(await resolveLeadOwnershipFilter(user)) }));
  }
  if (!can(user, "customers", "view")) return false;
  return Boolean(await Customer.exists({ _id: targetId, ...(await resolveCustomerOwnershipFilter(user)) }));
}

/** Was this person sent on a visit to this lead/customer? */
async function didVisit(kind, targetId, user) {
  const visits = await Visit.find({ [kind === "lead" ? "leadId" : "customerId"]: targetId }).select("serviceId").lean();
  if (visits.length === 0) return false;
  return Boolean(await Service.exists({ _id: { $in: visits.map((visit) => visit.serviceId) }, assignedToId: user._id }));
}

async function accessFor(kind, targetId, user) {
  if (user.role === "admin") return { view: true, edit: true };
  const [inScope, visited] = await Promise.all([canViewInScope(kind, targetId, user), didVisit(kind, targetId, user)]);
  return { view: inScope || visited, edit: visited || (user.role === "manager" && inScope) };
}

function kindOf(survey) {
  return survey.leadId ? "lead" : "customer";
}

function targetIdOf(survey) {
  return survey.leadId || survey.customerId;
}

// ---------- the form's rules ----------

const isBlank = (value) => value === undefined || value === null || (typeof value === "string" && value.trim() === "");

function text(value, max = TEXT_MAX) {
  if (isBlank(value)) return undefined;
  return String(value).trim().slice(0, max);
}

function toBool(value, field) {
  if (isBlank(value)) return undefined;
  if (value === true || value === "true" || value === "yes" || value === "1") return true;
  if (value === false || value === "false" || value === "no" || value === "0") return false;
  throw new ApiError(400, `${field} must be Yes or No.`);
}

function toNumber(value, field) {
  if (isBlank(value)) return undefined;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) {
    throw new ApiError(400, `${field} must be a number (0 or more).`);
  }
  return number;
}

function toChoice(value, allowed, field) {
  if (isBlank(value)) return undefined;
  if (!allowed.includes(value)) {
    throw new ApiError(400, `${field} must be one of: ${allowed.join(", ")}.`);
  }
  return value;
}

function toDate(value, field) {
  if (isBlank(value)) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new ApiError(400, `${field} is not a valid date.`);
  return date;
}

const PHONE_PATTERN = /^\+?[0-9][0-9\s-]{8,16}[0-9]$/;
function toPhone(value, field) {
  const phone = text(value, 20);
  if (phone === undefined) return undefined;
  const digits = phone.replace(/\D/g, "");
  if (!PHONE_PATTERN.test(phone) || digits.length < 10 || digits.length > 13) {
    throw new ApiError(400, `${field} must be a phone number of at least 10 digits.`);
  }
  return phone;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function toEmail(value) {
  const email = text(value, 200);
  if (email === undefined) return undefined;
  if (!EMAIL_PATTERN.test(email)) throw new ApiError(400, "Email is not valid.");
  return email.toLowerCase();
}

/** The form fields people may send. Everything else in the body is ignored. */
const FORM_FIELDS = [
  "surveyDate",
  "sanctionedLoadKw",
  "systemType",
  "backupRequired",
  "batteryType",
  "criticalLoad",
  "customerName",
  "email",
  "mobile",
  "mobile2",
  "billingAddress",
  "shippingSameAsBilling",
  "shippingAddress",
  "areaAvailable",
  "proposedCapacityKw",
  "netMeterRequired",
  "discom",
  "discomOther",
  "plantType",
  "specialInstruction",
];

function parseFields(body) {
  const read = {
    surveyDate: () => toDate(body.surveyDate, "Date of survey"),
    sanctionedLoadKw: () => toNumber(body.sanctionedLoadKw, "Sanctioned load"),
    systemType: () => toChoice(body.systemType, SYSTEM_TYPES, "System type"),
    backupRequired: () => toBool(body.backupRequired, "Backup required"),
    batteryType: () => toChoice(body.batteryType, BATTERY_TYPES, "Battery"),
    criticalLoad: () => text(body.criticalLoad, 200),
    customerName: () => text(body.customerName, 200),
    email: () => toEmail(body.email),
    mobile: () => toPhone(body.mobile, "Mobile"),
    mobile2: () => toPhone(body.mobile2, "Mobile 2"),
    billingAddress: () => text(body.billingAddress),
    shippingSameAsBilling: () => toBool(body.shippingSameAsBilling, "Same as billing"),
    shippingAddress: () => text(body.shippingAddress),
    areaAvailable: () => text(body.areaAvailable, 200),
    proposedCapacityKw: () => toNumber(body.proposedCapacityKw, "Proposed capacity"),
    netMeterRequired: () => toBool(body.netMeterRequired, "Net meter required"),
    discom: () => toChoice(body.discom, DISCOMS, "Discom"),
    discomOther: () => text(body.discomOther, 200),
    plantType: () => toChoice(body.plantType, PLANT_TYPES, "Plant"),
    specialInstruction: () => text(body.specialInstruction),
  };

  const fields = {};
  for (const name of FORM_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, name)) {
      fields[name] = read[name]();
    }
  }
  return fields;
}

const REQUIRED = [
  ["surveyDate", "Date of survey"],
  ["sanctionedLoadKw", "Sanctioned load"],
  ["systemType", "System type"],
  ["mobile", "Mobile"],
  ["billingAddress", "Billing address"],
  ["proposedCapacityKw", "Proposed capacity"],
];

/**
 * The whole form, after merging an edit onto what was saved: required
 * fields present, Hybrid-only fields kept only for Hybrid (and the two
 * Hybrid questions answered), shipping copied when "same as billing", and
 * the Discom name only for "Others".
 */
function finalizeForm(form) {
  const missing = REQUIRED.filter(([name]) => isBlank(form[name])).map(([, label]) => label);
  if (missing.length > 0) {
    throw new ApiError(400, `Please fill in: ${missing.join(", ")}.`);
  }

  if (form.systemType === "hybrid") {
    if (form.backupRequired === undefined || form.backupRequired === null) {
      throw new ApiError(400, "For a Hybrid system, say whether backup is required.");
    }
    if (!form.batteryType) {
      throw new ApiError(400, "For a Hybrid system, choose the battery: Lead acid or Lithium.");
    }
  } else {
    form.backupRequired = undefined;
    form.batteryType = undefined;
    form.criticalLoad = undefined;
  }

  if (form.shippingSameAsBilling) {
    form.shippingAddress = form.billingAddress;
  }

  if (form.discom === "other") {
    if (isBlank(form.discomOther)) throw new ApiError(400, "Write the name of the Discom.");
  } else {
    form.discomOther = undefined;
  }

  return form;
}

async function checkVisit(visitId, kind, targetId) {
  if (isBlank(visitId)) return undefined;
  if (!mongoose.isValidObjectId(visitId)) throw new ApiError(400, "That visit was not found.");
  const visit = await Visit.findById(visitId).select("leadId customerId").lean();
  const sameTarget = visit && String(kind === "lead" ? visit.leadId : visit.customerId) === String(targetId);
  if (!sameTarget) {
    throw new ApiError(400, `That visit is not for this ${kind === "lead" ? "lead" : "customer"}.`);
  }
  return visit._id;
}

function checkPhoto(file) {
  if (!file?.buffer) return null;
  if (file.size > PHOTO_MAX_BYTES) throw new ApiError(400, "That photo is too large.");
  const type = detectImageType(file.buffer);
  if (!type) throw new ApiError(400, "Only photos (JPG, PNG or WebP) can be added.");
  return type;
}

// ---------- what the screens get ----------

async function present(survey, user, access) {
  const kind = kindOf(survey);
  const [target, people] = await Promise.all([
    findTarget(kind, targetIdOf(survey)),
    User.find({ _id: { $in: [survey.createdById, survey.updatedById].filter(Boolean) } }).select("name").lean(),
  ]);
  const nameOf = (id) => people.find((person) => String(person._id) === String(id))?.name ?? null;
  const resolvedAccess = access || (await accessFor(kind, targetIdOf(survey), user));

  return {
    _id: survey._id,
    kind,
    leadId: survey.leadId || null,
    customerId: survey.customerId || null,
    visitId: survey.visitId || null,
    target: { kind, _id: targetIdOf(survey), name: target ? (kind === "lead" ? target.companyName || target.name : target.companyName) : null },
    surveyDate: survey.surveyDate,
    sanctionedLoadKw: survey.sanctionedLoadKw,
    systemType: survey.systemType,
    backupRequired: survey.backupRequired ?? null,
    batteryType: survey.batteryType || null,
    criticalLoad: survey.criticalLoad || null,
    customerName: survey.customerName || null,
    email: survey.email || null,
    mobile: survey.mobile,
    mobile2: survey.mobile2 || null,
    billingAddress: survey.billingAddress,
    shippingSameAsBilling: Boolean(survey.shippingSameAsBilling),
    shippingAddress: survey.shippingAddress || null,
    areaAvailable: survey.areaAvailable || null,
    proposedCapacityKw: survey.proposedCapacityKw,
    netMeterRequired: survey.netMeterRequired ?? null,
    discom: survey.discom || null,
    discomOther: survey.discomOther || null,
    plantType: survey.plantType || null,
    specialInstruction: survey.specialInstruction || null,
    roofPhoto: survey.roofPhoto?.publicId
      ? { url: signedSurveyRoofPhotoUrl(survey.roofPhoto.publicId), uploadedAt: survey.roofPhoto.uploadedAt }
      : null,
    createdBy: { _id: survey.createdById, name: nameOf(survey.createdById) },
    updatedBy: survey.updatedById ? { _id: survey.updatedById, name: nameOf(survey.updatedById) } : null,
    createdAt: survey.createdAt,
    updatedAt: survey.updatedAt,
    canEdit: resolvedAccess.edit,
  };
}

async function loadSurvey(surveyId, user) {
  if (!mongoose.isValidObjectId(surveyId)) throw new ApiError(404, "Survey not found");
  const survey = await SiteSurvey.findById(surveyId);
  if (!survey) throw new ApiError(404, "Survey not found");
  const access = await accessFor(kindOf(survey), targetIdOf(survey), user);
  if (!access.view) throw new ApiError(404, "Survey not found");
  return { survey, access };
}

/** Exactly one of leadId / customerId. */
function readTarget(body) {
  const hasLead = !isBlank(body.leadId);
  const hasCustomer = !isBlank(body.customerId);
  if (hasLead === hasCustomer) {
    throw new ApiError(400, "A survey is for a lead or a customer — send exactly one of leadId or customerId.");
  }
  return hasLead ? { kind: "lead", id: body.leadId } : { kind: "customer", id: body.customerId };
}

// ---------- endpoints ----------

/** GET /site-surveys?leadId= | ?customerId= | ?visitId= — newest survey first. */
export async function listSiteSurveys(query, user) {
  const filters = ["leadId", "customerId", "visitId"].filter((name) => !isBlank(query[name]));
  if (filters.length !== 1) {
    throw new ApiError(400, "Send exactly one of leadId, customerId or visitId.");
  }

  let kind;
  let targetId;
  let extra = {};
  if (filters[0] === "visitId") {
    const visit = mongoose.isValidObjectId(query.visitId) ? await Visit.findById(query.visitId).select("leadId customerId").lean() : null;
    if (!visit) throw new ApiError(404, "Visit not found");
    kind = visit.leadId ? "lead" : "customer";
    targetId = visit.leadId || visit.customerId;
    extra = { visitId: visit._id };
  } else {
    kind = filters[0] === "leadId" ? "lead" : "customer";
    targetId = query[filters[0]];
  }

  const target = await findTarget(kind, targetId);
  const access = target ? await accessFor(kind, target._id, user) : { view: false };
  if (!access.view) throw new ApiError(404, kind === "lead" ? "Lead not found" : "Customer not found");

  const surveys = await SiteSurvey.find({ [kind === "lead" ? "leadId" : "customerId"]: target._id, ...extra }).sort({ surveyDate: -1, createdAt: -1 });
  return Promise.all(surveys.map((survey) => present(survey, user, access)));
}

/** GET /site-surveys/:id */
export async function getSiteSurvey(surveyId, user) {
  const { survey, access } = await loadSurvey(surveyId, user);
  return present(survey, user, access);
}

/** POST /site-surveys — JSON, or multipart with an optional `roofPhoto` file. */
export async function createSiteSurvey(body, file, user) {
  const { kind, id } = readTarget(body);
  const target = await findTarget(kind, id);
  const access = target ? await accessFor(kind, target._id, user) : { view: false, edit: false };
  if (!access.view) throw new ApiError(404, kind === "lead" ? "Lead not found" : "Customer not found");
  if (!access.edit) {
    throw new ApiError(403, "Only the person who did the visit, a manager or the admin can fill in a survey.");
  }

  const form = finalizeForm(parseFields(body));
  const visitId = await checkVisit(body.visitId, kind, target._id);
  const photoType = checkPhoto(file);

  // The upload last, once everything else is known to be fine.
  const roofPhoto = photoType ? { publicId: (await uploadSurveyRoofPhoto(file.buffer, photoType)).publicId, uploadedAt: new Date() } : undefined;

  const survey = await SiteSurvey.create({
    ...form,
    [kind === "lead" ? "leadId" : "customerId"]: target._id,
    ...(visitId ? { visitId } : {}),
    ...(roofPhoto ? { roofPhoto } : {}),
    createdById: user._id,
  });

  return present(survey, user, access);
}

/**
 * PATCH /site-surveys/:id — only the fields sent change (a field sent empty
 * is cleared, unless it is required). Which lead/customer it belongs to
 * never changes. Multipart with `roofPhoto` replaces the photo.
 */
export async function updateSiteSurvey(surveyId, body, file, user) {
  const { survey, access } = await loadSurvey(surveyId, user);
  if (!access.edit) {
    throw new ApiError(403, "Only the person who did the visit, a manager or the admin can change a survey.");
  }

  const kind = kindOf(survey);
  if ((!isBlank(body.leadId) && String(body.leadId) !== String(survey.leadId)) || (!isBlank(body.customerId) && String(body.customerId) !== String(survey.customerId))) {
    throw new ApiError(400, "A survey stays with the lead or customer it was made for.");
  }

  const saved = Object.fromEntries(FORM_FIELDS.map((name) => [name, survey[name] ?? undefined]));
  const form = finalizeForm({ ...saved, ...parseFields(body) });
  const photoType = checkPhoto(file);

  if (Object.prototype.hasOwnProperty.call(body, "visitId")) {
    survey.visitId = await checkVisit(body.visitId, kind, targetIdOf(survey));
  }

  for (const name of FORM_FIELDS) {
    survey[name] = form[name];
  }
  if (photoType) {
    const { publicId } = await uploadSurveyRoofPhoto(file.buffer, photoType);
    survey.roofPhoto = { publicId, uploadedAt: new Date() };
  }
  survey.updatedById = user._id;
  await survey.save();

  return present(survey, user, access);
}

/** DELETE /site-surveys/:id/roof-photo — takes the photo off the survey. */
export async function removeSiteSurveyRoofPhoto(surveyId, user) {
  const { survey, access } = await loadSurvey(surveyId, user);
  if (!access.edit) {
    throw new ApiError(403, "Only the person who did the visit, a manager or the admin can change a survey.");
  }
  survey.roofPhoto = undefined;
  survey.updatedById = user._id;
  await survey.save();
  return present(survey, user, access);
}

/** For the lead detailed report: every survey on these leads, oldest first. */
export async function surveysForLeads(leadIds) {
  return SiteSurvey.find({ leadId: { $in: leadIds } }).sort({ surveyDate: 1 }).lean();
}
