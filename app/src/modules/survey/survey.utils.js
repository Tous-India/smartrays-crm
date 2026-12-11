import hi from "../../i18n/hi";
import { markT } from "../../i18n";
import { toDateKey } from "../../utils/date.utils";

/**
 * The site survey form (2026-12-11): its words, its choices, its checks and
 * what it sends. The server stores plain values (on_grid, lead_acid, uhbvn…)
 * and checks everything again (siteSurvey.service.js); these checks are only
 * there so field staff see what is missing before they press Save.
 *
 * Every label on the form shows English AND Hindi at once ("Sanctioned load
 * / स्वीकृत लोड"), whatever language the phone is in — `both()`.
 */

/** "English / हिंदी" — one when the two are the same word (UHBVN). */
export function both(english) {
  const hindi = Object.prototype.hasOwnProperty.call(hi, english) ? hi[english] : null;
  return hindi && hindi !== english ? `${english} / ${hindi}` : english;
}

/** The two halves for a big two-line button. */
export function bothParts(english) {
  const hindi = Object.prototype.hasOwnProperty.call(hi, english) ? hi[english] : null;
  return { en: english, hi: hindi && hindi !== english ? hindi : null };
}

export const LABELS = {
  surveyDate: markT("Date of survey"),
  sanctionedLoadKw: markT("Sanctioned load (kW)"),
  systemType: markT("System type"),
  backupRequired: markT("Backup required?"),
  batteryType: markT("Battery"),
  criticalLoad: markT("Critical load (optional)"),
  customerName: markT("Customer name"),
  email: markT("Email (optional)"),
  mobile: markT("Mobile number"),
  mobile2: markT("Second mobile (optional)"),
  billingAddress: markT("Billing address"),
  shippingSameAsBilling: markT("Shipping address same as billing"),
  shippingAddress: markT("Shipping address"),
  areaAvailable: markT("Area available"),
  proposedCapacityKw: markT("Proposed capacity (kW)"),
  netMeterRequired: markT("Net meter required?"),
  discom: markT("Discom"),
  discomOther: markT("Discom name"),
  plantType: markT("Plant"),
  roofPhoto: markT("Roof photo"),
  specialInstruction: markT("Special instruction"),
};

export const SYSTEM_TYPES = [
  { value: "on_grid", label: markT("On-grid") },
  { value: "off_grid", label: markT("Off-grid") },
  { value: "hybrid", label: markT("Hybrid") },
];
export const BATTERY_TYPES = [
  { value: "lead_acid", label: markT("Lead acid") },
  { value: "lithium", label: markT("Lithium") },
];
export const DISCOMS = [
  { value: "uhbvn", label: markT("UHBVN") },
  { value: "dhbvn", label: markT("DHBVN") },
  { value: "other", label: markT("Others") },
];
export const PLANT_TYPES = [
  { value: "domestic", label: markT("Domestic") },
  { value: "commercial", label: markT("Commercial") },
  { value: "industrial", label: markT("Industrial") },
];
export const YES_NO = [
  { value: true, label: markT("Yes") },
  { value: false, label: markT("No") },
];

const CHOICE_LISTS = { systemType: SYSTEM_TYPES, batteryType: BATTERY_TYPES, discom: DISCOMS, plantType: PLANT_TYPES };

/** A stored value in both languages ("Hybrid / हाइब्रिड"); the raw value when unknown. */
export function choiceLabel(field, value) {
  const option = (CHOICE_LISTS[field] || []).find((item) => item.value === value);
  return option ? both(option.label) : value;
}

export const MESSAGES = {
  required: markT("Fill this in"),
  choose: markT("Choose one"),
  number: markT("Write a number, like 5 or 7.5"),
  mobile: markT("Write a mobile number of 10 digits"),
  email: markT("This email is not right"),
};

export function emptyForm({ name, phone, address } = {}) {
  return {
    surveyDate: new Date(),
    sanctionedLoadKw: "",
    systemType: null,
    backupRequired: null,
    batteryType: null,
    criticalLoad: "",
    customerName: name || "",
    email: "",
    mobile: phone || "",
    mobile2: "",
    billingAddress: address || "",
    shippingSameAsBilling: false,
    shippingAddress: "",
    areaAvailable: "",
    proposedCapacityKw: "",
    netMeterRequired: null,
    discom: null,
    discomOther: "",
    plantType: null,
    specialInstruction: "",
  };
}

const textOf = (value) => (value === null || value === undefined ? "" : String(value));

/** A saved survey (the server's shape) as the form's state. */
export function formFromSurvey(survey) {
  return {
    surveyDate: survey.surveyDate ? new Date(survey.surveyDate) : new Date(),
    sanctionedLoadKw: textOf(survey.sanctionedLoadKw),
    systemType: survey.systemType || null,
    backupRequired: survey.backupRequired ?? null,
    batteryType: survey.batteryType || null,
    criticalLoad: textOf(survey.criticalLoad),
    customerName: textOf(survey.customerName),
    email: textOf(survey.email),
    mobile: textOf(survey.mobile),
    mobile2: textOf(survey.mobile2),
    billingAddress: textOf(survey.billingAddress),
    shippingSameAsBilling: Boolean(survey.shippingSameAsBilling),
    shippingAddress: textOf(survey.shippingAddress),
    areaAvailable: textOf(survey.areaAvailable),
    proposedCapacityKw: textOf(survey.proposedCapacityKw),
    netMeterRequired: survey.netMeterRequired ?? null,
    discom: survey.discom || null,
    discomOther: textOf(survey.discomOther),
    plantType: survey.plantType || null,
    specialInstruction: textOf(survey.specialInstruction),
  };
}

const blank = (value) => value === null || value === undefined || String(value).trim() === "";
const isNumber = (value) => /^\d+(\.\d+)?$/.test(String(value).trim());
const digits = (value) => String(value).replace(/\D/g, "");
const isPhone = (value) => /^\+?[0-9][0-9\s-]{8,16}[0-9]$/.test(String(value).trim()) && digits(value).length >= 10 && digits(value).length <= 13;

/**
 * What is missing or wrong: `{ field: MESSAGES.x }` (English keys, shown
 * with both()). Empty when the form can be sent. The same rules as the
 * server's finalizeForm().
 */
export function validateSurvey(form) {
  const errors = {};
  if (!form.surveyDate) errors.surveyDate = MESSAGES.required;
  if (blank(form.sanctionedLoadKw)) errors.sanctionedLoadKw = MESSAGES.required;
  else if (!isNumber(form.sanctionedLoadKw)) errors.sanctionedLoadKw = MESSAGES.number;
  if (!form.systemType) errors.systemType = MESSAGES.choose;
  if (form.systemType === "hybrid") {
    if (form.backupRequired === null || form.backupRequired === undefined) errors.backupRequired = MESSAGES.choose;
    if (!form.batteryType) errors.batteryType = MESSAGES.choose;
  }
  if (blank(form.mobile)) errors.mobile = MESSAGES.required;
  else if (!isPhone(form.mobile)) errors.mobile = MESSAGES.mobile;
  if (!blank(form.mobile2) && !isPhone(form.mobile2)) errors.mobile2 = MESSAGES.mobile;
  if (!blank(form.email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(form.email).trim())) errors.email = MESSAGES.email;
  if (blank(form.billingAddress)) errors.billingAddress = MESSAGES.required;
  if (blank(form.proposedCapacityKw)) errors.proposedCapacityKw = MESSAGES.required;
  else if (!isNumber(form.proposedCapacityKw)) errors.proposedCapacityKw = MESSAGES.number;
  if (form.discom === "other" && blank(form.discomOther)) errors.discomOther = MESSAGES.required;
  return errors;
}

const trimmed = (value) => String(value ?? "").trim();

/**
 * The fields to send. Every field goes, so an edit that empties an optional
 * one clears it on the server (an empty value clears; null for a choice).
 * Hybrid-only answers go only for Hybrid; the shipping address only when it
 * is not "same as billing" (the server copies it then).
 */
export function surveyPayload(form) {
  const hybrid = form.systemType === "hybrid";
  return {
    surveyDate: toDateKey(form.surveyDate),
    sanctionedLoadKw: Number(trimmed(form.sanctionedLoadKw)),
    systemType: form.systemType,
    backupRequired: hybrid ? form.backupRequired : null,
    batteryType: hybrid ? form.batteryType : null,
    criticalLoad: hybrid ? trimmed(form.criticalLoad) : "",
    customerName: trimmed(form.customerName),
    email: trimmed(form.email),
    mobile: trimmed(form.mobile),
    mobile2: trimmed(form.mobile2),
    billingAddress: trimmed(form.billingAddress),
    shippingSameAsBilling: Boolean(form.shippingSameAsBilling),
    shippingAddress: form.shippingSameAsBilling ? "" : trimmed(form.shippingAddress),
    areaAvailable: trimmed(form.areaAvailable),
    proposedCapacityKw: Number(trimmed(form.proposedCapacityKw)),
    netMeterRequired: form.netMeterRequired,
    discom: form.discom,
    discomOther: form.discom === "other" ? trimmed(form.discomOther) : "",
    plantType: form.plantType,
    specialInstruction: trimmed(form.specialInstruction),
  };
}

/** Where the survey belongs, from a visit (`kind`/`target`, or the older `customer`). */
export function surveyTargetOfVisit(visit) {
  if (!visit) return null;
  const isLead = visit.kind === "lead" || Boolean(visit.lead?._id);
  const id = isLead ? visit.target?._id || visit.lead?._id : visit.target?._id || visit.customer?._id;
  if (!id) return null;
  return {
    leadId: isLead ? String(id) : undefined,
    customerId: isLead ? undefined : String(id),
    name: visit.target?.name || visit.customer?.companyName || null,
    phone: visit.target?.phone || visit.customer?.phone || null,
    address: visit.siteAddress || null,
  };
}
