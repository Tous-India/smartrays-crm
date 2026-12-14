import Config from "react-native-config";
import { markT, t } from "../../i18n";
import { BUILT_IN_DEPARTMENTS } from "../../constants/orgOptions.constants";

/**
 * Words and small rules for Team & HR (2026-12-11, app parity B5), the same
 * as the web's attendanceRules.constants.js. Labels only — the server
 * decides every state, count and deduction.
 */

/** The count tabs, in the order the owner listed them (web DAY_TABS). */
export const DAY_TABS = [
  { key: "present", label: markT("Present") },
  { key: "late", label: markT("Late") },
  { key: "orange", label: markT("Orange") },
  { key: "absent", label: markT("Absent") },
  { key: "on_leave", label: markT("On leave") },
  { key: "suspicious", label: markT("Suspicious") },
  { key: "not_checked_in", label: markT("Not checked in") },
];

/** The colour of each tab and day state (the web's StatusTag tones). */
export const STATE_TONES = {
  present: "success",
  late: "danger",
  orange: "orange",
  absent: "danger",
  on_leave: "accent",
  half_day: "orange",
  suspicious: "danger",
  not_checked_in: "neutral",
  future: "neutral",
};

const STATE_LABELS = {
  present: markT("Present"),
  late: markT("Late"),
  orange: markT("Late (orange)"),
  absent: markT("Absent"),
  on_leave: markT("On leave"),
  half_day: markT("Half day"),
  not_checked_in: markT("Not checked in"),
};

export function stateLabel(state) {
  return STATE_LABELS[state] ? t(STATE_LABELS[state]) : state || "";
}

/**
 * Which tab a row belongs to — the web's rowMatchesTab. Present / Late /
 * Orange do not overlap (a half day counts as present); Suspicious sits on
 * top of the others.
 */
export function rowMatchesTab(row, tab) {
  if (tab === "all") return true;
  if (tab === "suspicious") return Boolean(row.suspicious);
  if (tab === "present") return ["present", "half_day"].includes(row.state);
  return row.state === tab;
}

export function countRows(rows) {
  return Object.fromEntries(DAY_TABS.map((tab) => [tab.key, rows.filter((row) => rowMatchesTab(row, tab.key)).length]));
}

/** What the admin can mark (web MARK_OPTIONS). */
export const MARK_OPTIONS = [
  { value: "present", label: markT("Present") },
  { value: "half_day", label: markT("Half day") },
  { value: "absent", label: markT("Absent") },
  { value: "on_leave", label: markT("Leave") },
];

/** Why a check-in looks wrong (web FLAG_LABELS). */
const FLAG_LABELS = {
  mock_location: markT("Fake GPS"),
  device_time_off: markT("Phone clock changed"),
  poor_accuracy: markT("Poor location"),
  new_device: markT("Different phone (possible reinstall)"),
  shared_device: markT("Shared phone"),
  photo_reused: markT("Same photo again"),
  no_face: markT("No face in photo"),
  outside_office: markT("Outside office"),
  late_no_reason: markT("No late reason"),
  no_movement: markT("Did not move"),
  slow_first_visit: markT("Slow to first customer"),
  tracking_gaps: markT("Location gaps"),
  location_off: markT("Location switched off"),
  impossible_speed: markT("Impossible jump"),
  early_checkout_no_reason: markT("No early reason"),
};

export function flagLabel(code) {
  return FLAG_LABELS[code] ? t(FLAG_LABELS[code]) : code;
}

// The shared department list (2026-12-14: + Finance, "service" reads "Services").
export const DEPARTMENT_OPTIONS = BUILT_IN_DEPARTMENTS;

export const WORK_TYPE_OPTIONS = [
  { value: "field", label: markT("Field") },
  { value: "office", label: markT("Office") },
];

const DEPARTMENT_LABELS = Object.fromEntries(DEPARTMENT_OPTIONS.map((option) => [option.value, option.label]));
const WORK_TYPE_LABELS = Object.fromEntries(WORK_TYPE_OPTIONS.map((option) => [option.value, option.label]));

// Departments the admin added on the web (GET /org-options, loaded by
// useDepartmentLabels): stored value -> the admin's label.
let addedDepartmentLabels = {};

/** Remember the server's department list; built-ins keep the app's own labels. */
export function setAddedDepartments(departments) {
  addedDepartmentLabels = Object.fromEntries(
    (departments || [])
      .filter((option) => option && !option.builtIn && option.value)
      .map((option) => [option.value, option.label || option.value])
  );
}

/** The departments the admin added, for pickers: [{ value, label }]. */
export function addedDepartmentOptions() {
  return Object.entries(addedDepartmentLabels).map(([value, label]) => ({ value, label }));
}

function humanise(value) {
  const words = String(value).replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * Always a LABEL (owner, 14 Dec): "Services" for "service", the admin's own
 * label for a department added on the web, and words (never the stored
 * value) while that list has not loaded yet.
 */
export function departmentLabel(value) {
  if (!value) return "";
  if (DEPARTMENT_LABELS[value]) return t(DEPARTMENT_LABELS[value]);
  return addedDepartmentLabels[value] || humanise(value);
}

export function workTypeLabel(value) {
  return WORK_TYPE_LABELS[value] ? t(WORK_TYPE_LABELS[value]) : "";
}

/** "Sales · Field" — empty parts left out, "—" when nothing is set. */
export function departmentLine(person) {
  return [departmentLabel(person?.department), workTypeLabel(person?.workType)].filter(Boolean).join(" · ") || "—";
}

/**
 * The roles an admin may create from the app — the web's create form offers
 * the same two (customers sign themselves up; the rest are set on the web).
 */
export const CREATE_ROLE_OPTIONS = [
  { value: "employee", label: markT("Executive") },
  { value: "manager", label: markT("Manager") },
];

/** "2026-12" moved by whole months. */
export function addMonths(monthKey, delta) {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Hours worked as "7.5", or "—". */
export function formatHours(hours) {
  return typeof hours === "number" && !Number.isNaN(hours) ? hours.toFixed(1) : "—";
}

/**
 * A CRM page on the web, for what does not fit a phone ("Open in CRM").
 * `null` when the build has no web address (the button is then not drawn).
 */
export function crmUrl(path) {
  const base = Config.WEB_APP_URL;
  return base ? `${base.replace(/\/+$/, "")}${path}` : null;
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 8;
