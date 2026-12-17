import { formatDateTime } from "../../../utils/date.utils";

/** How the audit log's stored values read on screen (14 Dec 2026). */

export const ENTITY_TYPE_OPTIONS = [
  { value: "lead", label: "Leads" },
  { value: "customer", label: "Customers" },
  { value: "project", label: "Projects" },
  { value: "payment", label: "Payments" },
  { value: "user", label: "Users" },
  { value: "contract", label: "Contracts" },
  { value: "contact", label: "Contacts" },
  { value: "amc", label: "AMCs" },
];

export const ENTITY_TYPE_LABELS = {
  lead: "Lead",
  customer: "Customer",
  project: "Project",
  payment: "Payment",
  user: "User",
  contract: "Contract",
  contact: "Contact",
  amc: "AMC",
};

export const ACTION_OPTIONS = [
  { value: "created", label: "Created" },
  { value: "updated", label: "Edited" },
  { value: "deleted", label: "Deleted" },
  { value: "bulk_deleted", label: "Bulk deleted" },
  { value: "restored", label: "Restored" },
];

export const ACTION_LABELS = Object.fromEntries(ACTION_OPTIONS.map((option) => [option.value, option.label]));

export const ACTION_COLORS = {
  created: "green",
  updated: "blue",
  deleted: "red",
  bulk_deleted: "magenta",
  restored: "gold",
};

const ROLE_LABELS = {
  admin: "Admin",
  manager: "Manager",
  sales_associate: "Sales",
  employee: "Executive",
  accountant: "Accountant",
  customer: "Customer",
};

export function roleLabel(role) {
  return ROLE_LABELS[role] || role || "";
}

// A few fields whose stored names don't read well split by case.
const FIELD_LABELS = {
  ownerId: "Owner",
  managerId: "Manager",
  projectManagerId: "Project manager",
  salesPersonId: "Sales person",
  collectedBy: "Collected by",
  customerId: "Customer",
  convertedCustomerId: "Converted to customer",
  teamMemberIds: "Team members",
  isHot: "Hot",
  isActive: "Active",
  gstin: "GSTIN",
  gst: "GST",
  baseAmount: "Base amount",
  systemSizeKw: "System size (kW)",
  estimatedCapacityKw: "Estimated capacity (kW)",
  installedCapacityKw: "Installed capacity (kW)",
};

/** `passwordHash` → "Password hash", `followUpDate` → "Follow up date". */
export function fieldLabel(field) {
  if (FIELD_LABELS[field]) return FIELD_LABELS[field];
  const words = String(field)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;

export function valueText(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string" && ISO_DATE.test(value)) return formatDateTime(value);
  return String(value);
}

/** One change as a line: "Name: Ravi Kumar → Ravi K", or "Password hash changed". */
export function changeText(change) {
  const name = fieldLabel(change.field);
  if (!("before" in change) && !("after" in change)) return `${name} changed`;
  return `${name}: ${valueText(change.before)} → ${valueText(change.after)}`;
}
