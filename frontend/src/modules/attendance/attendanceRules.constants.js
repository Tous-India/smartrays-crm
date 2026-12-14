import { BUILT_IN_DEPARTMENTS } from "../user/constants/orgOptions.constants";

// Owner's attendance rules (2026-12-11) — labels shared by the daily view,
// the monthly sheet and the lates list. The departments are the ONE shared
// list (user/constants/orgOptions.constants.js, 2026-12-14: + Finance, and
// "service" reads "Services").

export const DEPARTMENT_OPTIONS = BUILT_IN_DEPARTMENTS;

export const DEPARTMENT_LABELS = Object.fromEntries(DEPARTMENT_OPTIONS.map((option) => [option.value, option.label]));

export const WORK_TYPE_OPTIONS = [
  { value: "field", label: "Field — checks in anywhere with a photo" },
  { value: "office", label: "Office — checks in at the office" },
];

export const WORK_TYPE_LABELS = { field: "Field", office: "Office" };

// The count tabs, in the order the owner listed them.
export const DAY_TABS = [
  { key: "present", label: "Present" },
  { key: "late", label: "Late" },
  { key: "orange", label: "Orange" },
  { key: "absent", label: "Absent" },
  { key: "on_leave", label: "On leave" },
  { key: "suspicious", label: "Suspicious" },
  { key: "not_checked_in", label: "Not checked in" },
];

export const DAY_STATE_LABELS = {
  present: "Present",
  late: "Late",
  orange: "Late (orange)",
  absent: "Absent",
  on_leave: "On leave",
  half_day: "Half day",
  not_checked_in: "Not checked in",
  // Monthly sheet only: a Sunday nobody worked (audit, 2026-12-14).
  weekly_off: "Sunday off",
  future: "",
};

export const MARK_OPTIONS = [
  { value: "present", label: "Present" },
  { value: "half_day", label: "Half day" },
  { value: "absent", label: "Absent" },
  { value: "on_leave", label: "Leave" },
];

export const FLAG_LABELS = {
  mock_location: "Fake GPS",
  device_time_off: "Phone clock changed",
  poor_accuracy: "Poor location",
  new_device: "Different phone (possible reinstall)",
  shared_device: "Shared phone",
  photo_reused: "Same photo again",
  // The app's on-device face count (2026-12-11): flags only, never a block.
  no_face: "No face in the selfie",
  multiple_faces: "More than one face in the selfie",
  outside_office: "Outside office",
  late_no_reason: "No late reason",
  no_movement: "Did not move",
  slow_first_visit: "Slow to first customer",
  tracking_gaps: "Location gaps",
  location_off: "Location switched off",
  impossible_speed: "Impossible jump",
  early_checkout_no_reason: "No early reason",
};

/**
 * Which day-tab a row belongs to. Present / Late / Orange do not overlap:
 * Present is on time (a half day counts here too). Suspicious is on top of
 * the others — a suspicious late person shows under both.
 */
export function rowMatchesTab(row, tab) {
  if (tab === "all") return true;
  if (tab === "suspicious") return row.suspicious;
  if (tab === "present") return ["present", "half_day"].includes(row.state);
  return row.state === tab;
}

export function countRows(rows) {
  return Object.fromEntries(DAY_TABS.map((tab) => [tab.key, rows.filter((row) => rowMatchesTab(row, tab.key)).length]));
}

/**
 * Late band on the India clock (owner, 2026-12-11) — only to know whether to
 * ASK for a reason. The server decides the band from its own clock.
 */
export function isLateNow(now = new Date()) {
  // India is UTC+5:30 all year (no daylight saving), so plain arithmetic is exact.
  const indiaMinutes = (now.getUTCHours() * 60 + now.getUTCMinutes() + 330) % (24 * 60);
  return indiaMinutes > 10 * 60;
}
