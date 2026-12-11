import { formatDate } from "../../utils/date.utils";
import { t } from "../../i18n";

/**
 * The installed system and its warranty (owner, 2026-12-11), as the web
 * shows them (frontend customer/utils/systemWarranty.js): the warranty END
 * is never stored — it is commissioning date + warranty years, computed
 * where it is shown. Null unless both are filled in and the years are > 0.
 *
 * Panel warranty is HIDDEN everywhere (owner): no field reads or sends it.
 */
export function systemWarrantyEnd(commissioningDate, years) {
  const count = Number(years);
  if (!commissioningDate || years === null || years === undefined || years === "" || !Number.isFinite(count) || count <= 0) {
    return null;
  }
  const start = new Date(commissioningDate);
  if (Number.isNaN(start.getTime())) return null;
  const end = new Date(start);
  end.setFullYear(end.getFullYear() + count);
  return end;
}

/** "5 years · ends 15 Mar 2031", just the years, or null when not set. */
export function systemWarrantyText(customer) {
  const years = customer?.systemWarrantyYears;
  if (years === null || years === undefined) return null;
  const label = Number(years) === 1 ? t("1 year") : t("{count} years", { count: years });
  const end = systemWarrantyEnd(customer.commissioningDate, years);
  return end ? t("{years} · ends {date}", { years: label, date: formatDate(end) }) : label;
}

/** Whether the system warranty has ended (danger) or ends within 30 days (warning); null otherwise. */
export function systemWarrantyAlert(customer, now = new Date()) {
  const end = systemWarrantyEnd(customer?.commissioningDate, customer?.systemWarrantyYears);
  if (!end) return null;
  if (end < now) return { tone: "danger", label: t("Warranty ended") };
  if (end - now <= 30 * 86400000) return { tone: "warning", label: t("Warranty ends soon") };
  return null;
}

/**
 * The fields the phone's edit form shows — the everyday ones. Owner, project
 * manager, billing type, GSTIN, net metering and the rest stay on the web
 * ("Open in CRM"). Panel warranty is not here on purpose.
 */
export const EDIT_TEXT_FIELDS = [
  "companyName",
  "phone",
  "email",
  "siteAddress",
  "billingAddress",
  "systemDescription",
  "panelBrand",
  "panelModel",
  "inverterBrand",
  "inverterModel",
  "notes",
];

/** The form's starting values from the customer record (strings for text inputs). */
export function editFormFrom(customer = {}) {
  const form = {};
  EDIT_TEXT_FIELDS.forEach((field) => {
    form[field] = customer[field] ?? "";
  });
  form.installedCapacityKw = customer.installedCapacityKw === null || customer.installedCapacityKw === undefined ? "" : String(customer.installedCapacityKw);
  form.systemWarrantyYears = customer.systemWarrantyYears === null || customer.systemWarrantyYears === undefined ? "" : String(customer.systemWarrantyYears);
  form.commissioningDate = customer.commissioningDate ? new Date(customer.commissioningDate) : null;
  return form;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The same checks the server makes, in plain words; `{}` when the form is fine. */
export function validateEditForm(form) {
  const errors = {};
  if (!String(form.companyName || "").trim()) errors.companyName = t("Please enter the name.");
  if (form.email && !EMAIL_PATTERN.test(String(form.email).trim())) errors.email = t("Please enter a valid email.");
  if (String(form.installedCapacityKw || "").trim()) {
    const kw = Number(String(form.installedCapacityKw).trim());
    if (!Number.isFinite(kw) || kw < 0) errors.installedCapacityKw = t("Please enter a number, like 5 or 7.5.");
  }
  if (String(form.systemWarrantyYears || "").trim()) {
    const years = Number(String(form.systemWarrantyYears).trim());
    if (!Number.isInteger(years) || years < 0 || years > 50) errors.systemWarrantyYears = t("Whole years, from 0 to 50.");
  }
  return errors;
}

function sameDay(a, b) {
  if (!a && !b) return true;
  if (!a || !b) return false;
  const x = new Date(a);
  const y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
}

/**
 * Only what the person changed, in the server's shapes — so a save never
 * rewrites a field nobody touched. Emptied text becomes "" (cleared), an
 * emptied number or date becomes null.
 */
export function editChanges(customer = {}, form) {
  const start = editFormFrom(customer);
  const changes = {};
  EDIT_TEXT_FIELDS.forEach((field) => {
    const value = String(form[field] ?? "").trim();
    if (value !== String(start[field] ?? "").trim()) changes[field] = field === "email" && !value ? null : value;
  });
  ["installedCapacityKw", "systemWarrantyYears"].forEach((field) => {
    const value = String(form[field] ?? "").trim();
    if (value !== String(start[field] ?? "").trim()) changes[field] = value === "" ? null : Number(value);
  });
  if (!sameDay(form.commissioningDate, start.commissioningDate)) {
    const date = form.commissioningDate;
    // Local midnight of the picked day, as the web's date picker sends it.
    changes.commissioningDate = date ? new Date(date.getFullYear(), date.getMonth(), date.getDate()).toISOString() : null;
  }
  return changes;
}
