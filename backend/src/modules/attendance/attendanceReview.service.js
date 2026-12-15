import ApiError from "../../utils/ApiError.js";
import { can } from "../../helpers/permission.helper.js";
import { createNotification } from "../notification/notification.service.js";
import Attendance from "./attendance.model.js";
import AttendanceSettings, { getAttendanceSettings } from "./attendanceSettings.model.js";
import User from "../user/user.model.js";
import { STAFF_ONLY } from "../user/staffOnly.js";
import Leave from "../leave/leave.model.js";
import CompOff from "../leave/compOff.model.js";
import { compOffYear } from "../leave/leave.service.js";
import LocationPing from "../location/location.model.js";
import Visit from "../visit/visit.model.js";
import { LocationStatusEvent } from "../location/liveStatus.model.js";
import { FLAG_CODES, lateDeductionDays, workedHours } from "./attendanceRules.js";
import { movementFlags } from "./movementFlags.js";
import { BUILT_IN_DEPARTMENTS } from "../orgOption/orgOption.constants.js";
import {
  applyVisibilityRules,
  breakDurationMs,
  resolveDirectReportIds,
  startOfDay,
  viewerVisibility,
} from "./attendance.service.js";

/**
 * The admin side of the owner's attendance rules (2026-12-11): reasons,
 * Confirm / Ignore for lates, Ignore / Half day for early check-outs,
 * "marked by admin", the Suspicious review, the one-page daily view and the
 * monthly sheet. Rules themselves live in attendanceRules.js.
 */

const ADMIN_MARK_STATUSES = ["present", "half_day", "absent", "on_leave"];

/** "YYYY-MM-DD" → the stored attendance day (the same form check-in writes). */
export function dayFromKey(key) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(key || ""))) {
    throw new ApiError(400, "date must be YYYY-MM-DD");
  }

  const [year, month, day] = key.split("-").map(Number);

  return new Date(year, month - 1, day);
}

function monthRange(month) {
  if (!/^\d{4}-\d{2}$/.test(String(month || ""))) {
    throw new ApiError(400, "month must be YYYY-MM");
  }

  const [year, monthNumber] = month.split("-").map(Number);

  return { year, monthNumber, start: new Date(year, monthNumber - 1, 1), end: new Date(year, monthNumber, 1) };
}

async function loadOwnRecord(recordId, user) {
  const record = await Attendance.findById(recordId);

  if (!record || String(record.employeeId) !== String(user._id)) {
    throw new ApiError(404, "Attendance record not found");
  }

  return record;
}

async function loadRecordForAdmin(recordId) {
  const record = await Attendance.findById(recordId);

  if (!record) {
    throw new ApiError(404, "Attendance record not found");
  }

  return record;
}

async function adminIds() {
  return (await User.find({ role: "admin", isActive: true }).select("_id")).map((admin) => String(admin._id));
}

async function notifyAdmins(type, message, record) {
  const ids = await adminIds();
  await Promise.all(ids.map((id) => createNotification(id, type, message, { module: "attendance", id: record._id })));
}

const dayLabel = (date) => new Date(date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });

// --- Employee: give the reason afterwards -------------------------------------

export async function giveLateReason(recordId, reason, user) {
  const text = String(reason || "").trim();

  if (!text) {
    throw new ApiError(400, "Please write the reason");
  }

  const record = await loadOwnRecord(recordId, user);

  if (!record.late || record.late.level === "on_time") {
    throw new ApiError(409, "This check-in was on time — no reason is needed.");
  }

  if (record.late.decision) {
    throw new ApiError(409, "The admin has already decided on this late check-in.");
  }

  record.late.reason = text;
  record.late.reasonAt = new Date();
  record.flags = (record.flags || []).filter((flag) => flag.code !== FLAG_CODES.LATE_NO_REASON);
  await record.save();

  await notifyAdmins("attendance_late", `${user.name} gave a reason for checking in late on ${dayLabel(record.date)}: ${text}`, record);

  return record;
}

export async function giveEarlyReason(recordId, reason, user) {
  const text = String(reason || "").trim();

  if (!text) {
    throw new ApiError(400, "Please write the reason");
  }

  const record = await loadOwnRecord(recordId, user);

  if (!record.earlyCheckOut) {
    throw new ApiError(409, "This day was a full day — no reason is needed.");
  }

  if (record.earlyCheckOut.decision) {
    throw new ApiError(409, "The admin has already decided on this early check-out.");
  }

  record.earlyCheckOut.reason = text;
  record.earlyCheckOut.reasonAt = new Date();
  await record.save();

  await notifyAdmins(
    "attendance_early_checkout",
    `${user.name} checked out early on ${dayLabel(record.date)} (${record.earlyCheckOut.hours} h): ${text}`,
    record
  );

  return record;
}

// --- Admin decisions ---------------------------------------------------------

async function tellEmployee(record, message) {
  await createNotification(record.employeeId, "attendance_decision", message, { module: "attendance", id: record._id });
}

/** Sunday on the India calendar, for an attendance day (stored as that day's start). */
export function isIndiaSunday(date) {
  return new Date(new Date(date).getTime() + 330 * 60 * 1000).getUTCDay() === 0;
}

/**
 * Sunday worked → 1 comp-off (owner, 2026-12-11), credited only when the
 * admin approves that Sunday's attendance. Once per record.
 */
export async function approveSunday(recordId, admin) {
  const record = await Attendance.findById(recordId);

  if (!record) {
    throw new ApiError(404, "Attendance record not found");
  }

  if (!isIndiaSunday(record.date)) {
    throw new ApiError(400, "A comp-off is earned only for a Sunday's work.");
  }

  if (!record.checkIn?.time && record.adminMark?.status !== "present") {
    throw new ApiError(400, "Nobody worked this Sunday: there is no check-in.");
  }

  if (await CompOff.exists({ attendanceId: record._id })) {
    throw new ApiError(409, "This Sunday already gave a comp-off.");
  }

  const credit = await CompOff.create({ employeeId: record.employeeId, workedDate: record.date, attendanceId: record._id, approvedBy: admin._id });

  await tellEmployee(
    record,
    `Your Sunday work on ${dayLabel(record.date)} was approved: 1 comp-off added. Use it by ${compOffYear(record.date).lapsesOn}.`
  );

  return credit;
}

/** Confirm (counts toward the monthly late deduction) or Ignore (genuine reason). */
export async function decideLate(recordId, decision, admin) {
  if (!["confirmed", "ignored"].includes(decision)) {
    throw new ApiError(400, "decision must be confirmed or ignored");
  }

  const record = await loadRecordForAdmin(recordId);

  if (!record.late || record.late.level === "on_time") {
    throw new ApiError(409, "This check-in was not late.");
  }

  record.late.decision = decision;
  record.late.decidedBy = admin._id;
  record.late.decidedAt = new Date();
  await record.save();

  await tellEmployee(
    record,
    decision === "confirmed"
      ? `Your late check-in on ${dayLabel(record.date)} was counted as late.`
      : `Your late check-in on ${dayLabel(record.date)} was excused.`
  );

  return record;
}

/** Ignore, or make the day a half day (½ day deducted). */
export async function decideEarly(recordId, decision, admin) {
  if (!["ignored", "half_day"].includes(decision)) {
    throw new ApiError(400, "decision must be ignored or half_day");
  }

  const record = await loadRecordForAdmin(recordId);

  if (!record.earlyCheckOut) {
    throw new ApiError(409, "This day was not an early check-out.");
  }

  record.earlyCheckOut.decision = decision;
  record.earlyCheckOut.decidedBy = admin._id;
  record.earlyCheckOut.decidedAt = new Date();
  await record.save();

  await tellEmployee(
    record,
    decision === "half_day"
      ? `Your early check-out on ${dayLabel(record.date)} was made a half day.`
      : `Your early check-out on ${dayLabel(record.date)} was excused.`
  );

  return record;
}

/** Genuine or fake — evidence only; a "fake" decision changes no pay by itself. */
export async function reviewSuspicion(recordId, { decision, note }, admin) {
  if (!["genuine", "fake"].includes(decision)) {
    throw new ApiError(400, "decision must be genuine or fake");
  }

  const text = String(note || "").trim();

  if (decision === "fake" && !text) {
    throw new ApiError(400, "Please write a note saying what was wrong");
  }

  const record = await loadRecordForAdmin(recordId);
  record.suspicionReview = { decision, note: text, by: admin._id, at: new Date() };
  await record.save();

  return record;
}

/**
 * "Marked by admin" — present / half day / absent / leave for anyone, with a
 * note. Replaces the automatic 2-day charge. A day that already has a real
 * check-in keeps its check-in evidence untouched; the mark sits on top and is
 * what payroll reads.
 */
export async function markByAdmin({ employeeId, date, status, note }, admin) {
  if (!ADMIN_MARK_STATUSES.includes(status)) {
    throw new ApiError(400, `status must be one of: ${ADMIN_MARK_STATUSES.join(", ")}`);
  }

  const text = String(note || "").trim();

  if (!text) {
    throw new ApiError(400, "A note is required when marking attendance");
  }

  const employee = await User.findById(employeeId).select("_id name role");

  if (!employee || employee.role === "admin" || employee.role === "customer") {
    throw new ApiError(404, "Employee not found");
  }

  const day = dayFromKey(date);

  if (day > startOfDay(new Date())) {
    throw new ApiError(400, "A future day cannot be marked");
  }

  const now = new Date();
  const mark = { status, note: text, by: admin._id, at: now };
  const history = { status, reason: text, at: now, by: admin._id };
  let record = await Attendance.findOne({ employeeId, date: day });

  if (record) {
    record.adminMark = mark;
    record.status = status;
    record.isManuallyAdjusted = true;
    record.adjustedBy = admin._id;
    record.adjustmentReason = text;
    record.adjustmentHistory.push(history);
    await record.save();
  } else {
    record = await Attendance.create({
      employeeId,
      date: day,
      status,
      checkIn: { time: null },
      checkOut: { time: null },
      adminMark: mark,
      isManuallyAdjusted: true,
      adjustedBy: admin._id,
      adjustmentReason: text,
      adjustmentHistory: [history],
    });
  }

  await tellEmployee(record, `Your attendance on ${dayLabel(day)} was marked ${status.replace("_", " ")} by the admin: ${text}`);

  return record;
}

// --- Settings and the one-phone rule ----------------------------------------------

export async function readSettings() {
  return getAttendanceSettings();
}

export async function updateSettings({ office }, admin) {
  let value = null;

  if (office) {
    const lat = Number(office.lat);
    const lng = Number(office.lng);
    const radiusMeters = Number(office.radiusMeters);

    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      throw new ApiError(400, "Office location must be a valid latitude and longitude");
    }

    if (!Number.isFinite(radiusMeters) || radiusMeters < 25 || radiusMeters > 5000) {
      throw new ApiError(400, "Office radius must be between 25 and 5000 metres");
    }

    value = { lat, lng, radiusMeters, label: String(office.label || "").trim().slice(0, 120) };
  }

  return AttendanceSettings.findOneAndUpdate(
    { key: "company" },
    { $set: { office: value, updatedBy: admin._id } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();
}

/** Clears the registered phone; the next check-in registers the new one. */
/**
 * "Reset phone": the next phone this person checks in from becomes theirs, and
 * their open "Different phone" flags are cleared (owner, 2026-12-11 — a
 * reinstall looks like a new phone). Cleared flags stay stored as evidence.
 */
export async function resetDevice(userId, admin) {
  const user = await User.findByIdAndUpdate(userId, { $set: { boundDeviceId: null, boundDeviceAt: null } }, { new: true }).select(
    "_id name boundDeviceId"
  );

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const cleared = await Attendance.updateMany(
    { employeeId: user._id, flags: { $elemMatch: { code: FLAG_CODES.NEW_DEVICE, clearedAt: { $exists: false } } } },
    {
      $set: {
        "flags.$[phone].clearedAt": new Date(),
        "flags.$[phone].clearedBy": admin?._id,
        "flags.$[phone].clearedNote": "Phone reset by the admin",
      },
    },
    { arrayFilters: [{ "phone.code": FLAG_CODES.NEW_DEVICE, "phone.clearedAt": { $exists: false } }] }
  );

  return { _id: user._id, name: user.name, boundDeviceId: null, clearedFlags: cleared.modifiedCount };
}

/** The flags still counting: a flag the admin cleared is kept but no longer shown. */
function activeFlags(record) {
  return (record?.flags || []).filter((flag) => !flag.clearedAt);
}

// --- The daily view -------------------------------------------------------------

export const DAY_STATES = ["present", "late", "orange", "absent", "on_leave", "half_day", "not_checked_in"];

async function staffInScope(requestingUser, { department } = {}) {
  const filter = { isActive: true, role: { $nin: ["admin", "customer"] }, ...STAFF_ONLY };

  if (!can(requestingUser, "attendance", "view_all")) {
    filter._id = { $in: await resolveDirectReportIds(requestingUser) };
  }

  if (department) {
    filter.department = department;
  }

  return User.find(filter).select("_id name role department workType designation boundDeviceId").sort({ name: 1 }).lean();
}

/** One word for the day, used for the count tabs and the calendar colour. */
export function dayState(record, leave) {
  if (record?.adminMark?.status) {
    return record.adminMark.status;
  }

  if (record?.checkIn?.time) {
    if (record.earlyCheckOut?.decision === "half_day") return "half_day";
    if (record.late?.level === "red") return "late";
    if (record.late?.level === "orange") return "orange";
    return "present";
  }

  if (record?.status && record.status !== "present") {
    return record.status;
  }

  if (leave) {
    return leave.isHalfDay ? "half_day" : "on_leave";
  }

  return "not_checked_in";
}

/**
 * A missing reason is settled once the admin has decided that late or early
 * check-out (owner, 15 Dec 2026), so it no longer makes the row suspicious.
 */
function isSuspicious(flags, record) {
  const open = flags.filter(
    (flag) =>
      !(flag.code === "late_no_reason" && record?.late?.decision) &&
      !(flag.code === "early_checkout_no_reason" && record?.earlyCheckOut?.decision)
  );
  return open.length > 0 && record?.suspicionReview?.decision !== "genuine";
}

/**
 * Everyone in scope for one day: one row each, with the counts for the tabs.
 * The movement checks run here, over that day's points and visits, so they are
 * always current and never stored.
 */
export async function getDayView({ date, department }, requestingUser) {
  const day = dayFromKey(date);
  const nextDay = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
  const staff = await staffInScope(requestingUser, { department });
  const ids = staff.map((person) => person._id);

  const [records, allLeaves] = await Promise.all([
    Attendance.find({ employeeId: { $in: ids }, date: day }).select("+checkIn.photoPublicId +checkOut.photoPublicId"),
    Leave.find({ employeeId: { $in: ids }, status: "approved", startDate: { $lt: nextDay }, endDate: { $gte: day } }).lean(),
  ]);
  // A short leave is a couple of hours inside the day: shown on the row, it
  // does not make the person "On leave" (Part 2, 2026-12-11).
  const leaves = allLeaves.filter((leave) => leave.type !== "short_leave");
  const shortLeaveBy = new Map(allLeaves.filter((leave) => leave.type === "short_leave").map((leave) => [String(leave.employeeId), leave]));
  const sunday = isIndiaSunday(day);
  const creditedIds = sunday
    ? new Set((await CompOff.find({ attendanceId: { $in: records.map((record) => record._id) } }).select("attendanceId").lean()).map((credit) => String(credit.attendanceId)))
    : new Set();

  const checkedIn = records.filter((record) => record.checkIn?.time);
  const windowStart = checkedIn.length ? new Date(Math.min(...checkedIn.map((record) => new Date(record.checkIn.time).getTime()))) : day;
  const windowEnd = new Date(Math.max(nextDay.getTime() + 12 * 3600 * 1000, Date.now()));
  const checkedInIds = checkedIn.map((record) => record.employeeId);

  const [pings, visits, events] = checkedIn.length
    ? await Promise.all([
        LocationPing.find({ employeeId: { $in: checkedInIds }, capturedAt: { $gte: windowStart, $lte: windowEnd } })
          .select("employeeId coords capturedAt")
          .lean(),
        Visit.find({ createdById: { $in: checkedInIds }, "arrival.at": { $gte: windowStart, $lte: windowEnd } })
          .populate("customerId", "companyName")
          .select("createdById arrival site customerId")
          .lean(),
        LocationStatusEvent.find({ employeeId: { $in: checkedInIds }, at: { $gte: windowStart, $lte: windowEnd } }).lean(),
      ])
    : [[], [], []];

  const group = (items, field) =>
    items.reduce((map, item) => map.set(String(item[field]), [...(map.get(String(item[field])) || []), item]), new Map());
  const pingsBy = group(pings, "employeeId");
  const visitsBy = group(visits, "createdById");
  const eventsBy = group(events, "employeeId");
  const recordBy = new Map(records.map((record) => [String(record.employeeId), record]));
  const leaveBy = new Map(leaves.map((leave) => [String(leave.employeeId), leave]));
  const visibility = viewerVisibility(requestingUser);
  const now = new Date();

  const rows = staff.map((person) => {
    const key = String(person._id);
    const record = recordBy.get(key) || null;
    const leave = leaveBy.get(key) || null;
    const movement = record?.checkIn?.time
      ? movementFlags({
          record,
          pings: pingsBy.get(key) || [],
          visits: (visitsBy.get(key) || []).map((visit) => ({ ...visit, customerName: visit.customerId?.companyName })),
          events: eventsBy.get(key) || [],
          now,
          workType: person.workType || "field",
        })
      : [];
    const flags = [...activeFlags(record).map((flag) => (flag.toObject ? flag.toObject() : flag)), ...movement];
    const hours = record?.checkIn?.time
      ? workedHours(record.checkIn.time, record.checkOut?.time || now, breakDurationMs(record))
      : null;

    return {
      employee: {
        _id: person._id,
        name: person.name,
        role: person.role,
        department: person.department || null,
        workType: person.workType || "field",
        designation: person.designation || "",
        // Whether there is a registered phone to reset (never the id itself).
        hasPhone: Boolean(person.boundDeviceId),
      },
      state: dayState(record, leave),
      suspicious: isSuspicious(flags, record),
      record: record ? applyVisibilityRules(record, visibility) : null,
      hours: hours == null ? null : Math.round(hours * 100) / 100,
      stillOpen: Boolean(record?.checkIn?.time && !record?.checkOut?.time),
      flags,
      leave: leave ? { _id: leave._id, type: leave.type, isHalfDay: Boolean(leave.isHalfDay), reason: leave.reason || "" } : null,
      shortLeave: shortLeaveBy.has(key)
        ? { from: shortLeaveBy.get(key).shortLeaveFrom, hours: shortLeaveBy.get(key).shortLeaveHours, reason: shortLeaveBy.get(key).reason || "" }
        : null,
      // A worked Sunday the admin can turn into a comp-off.
      sundayWorked: sunday && Boolean(record?.checkIn?.time || record?.adminMark?.status === "present"),
      compOffCredited: Boolean(record && creditedIds.has(String(record._id))),
    };
  });

  const counts = DAY_STATES.reduce((total, state) => ({ ...total, [state]: 0 }), { suspicious: 0 });
  rows.forEach((row) => {
    counts[row.state] = (counts[row.state] || 0) + 1;
    if (row.suspicious) counts.suspicious += 1;
  });
  // "Present" in the tabs means at work today, late or not.
  counts.atWork = rows.filter((row) => ["present", "late", "orange", "half_day"].includes(row.state) && row.record?.checkIn?.time).length;

  return { date, counts, rows };
}

// --- The monthly sheet for one person ---------------------------------------------

export async function getMonthSheet({ employeeId, month }, requestingUser) {
  const { year, monthNumber, start, end } = monthRange(month);
  const staff = await staffInScope(requestingUser);
  const person = staff.find((candidate) => String(candidate._id) === String(employeeId));

  if (!person) {
    throw new ApiError(404, "Employee not found");
  }

  const [records, leaves] = await Promise.all([
    Attendance.find({ employeeId, date: { $gte: start, $lt: end } }).lean(),
    Leave.find({ employeeId, status: "approved", type: { $ne: "short_leave" }, startDate: { $lt: end }, endDate: { $gte: start } }).lean(),
  ]);

  const recordByDay = new Map(records.map((record) => [new Date(record.date).getDate(), record]));
  const days = [];
  const today = startOfDay(new Date());

  for (let dayNumber = 1; dayNumber <= new Date(year, monthNumber, 0).getDate(); dayNumber += 1) {
    const day = new Date(year, monthNumber - 1, dayNumber);
    const record = recordByDay.get(dayNumber) || null;
    const leave = leaves.find((candidate) => startOfDay(new Date(candidate.startDate)) <= day && startOfDay(new Date(candidate.endDate)) >= day) || null;
    const future = day > today;
    const state = dayState(record, leave);

    days.push({
      day: dayNumber,
      weekday: day.getDay(),
      // Sunday is the weekly off (working one earns a comp-off): a Sunday with
      // nothing on it is not a missed day (audit, 2026-12-14).
      state: future ? "future" : state === "not_checked_in" && day.getDay() === 0 ? "weekly_off" : state,
      checkIn: record?.checkIn?.time || null,
      checkOut: record?.checkOut?.time || null,
      hours: record?.workingHours ?? null,
      lateReason: record?.late?.reason || "",
      lateDecision: record?.late?.decision || null,
      flagCount: activeFlags(record).length,
      markedByAdmin: Boolean(record?.adminMark),
      note: record?.adminMark?.note || "",
    });
  }

  const confirmedLates = records.filter((record) => record.late?.decision === "confirmed").length;
  const summary = days.reduce((total, day) => ({ ...total, [day.state]: (total[day.state] || 0) + 1 }), {});

  return {
    employee: { _id: person._id, name: person.name, department: person.department || null, workType: person.workType || "field" },
    month,
    days,
    summary,
    confirmedLates,
    lateDeductionDays: lateDeductionDays(confirmedLates),
  };
}

// --- Lates for the month (Confirm / Ignore list) -----------------------------------

export async function getLateReview({ month }, requestingUser) {
  const { start, end } = monthRange(month);
  const staff = await staffInScope(requestingUser);
  const nameBy = new Map(staff.map((person) => [String(person._id), person.name]));

  const records = await Attendance.find({
    employeeId: { $in: staff.map((person) => person._id) },
    date: { $gte: start, $lt: end },
    $or: [{ "late.level": { $in: ["orange", "red"] } }, { earlyCheckOut: { $exists: true } }],
  })
    .sort({ date: 1 })
    .lean();

  const people = new Map();

  records.forEach((record) => {
    const key = String(record.employeeId);
    const entry = people.get(key) || { employeeId: key, name: nameBy.get(key), lates: [], earlyCheckOuts: [] };

    if (record.late && record.late.level !== "on_time") {
      entry.lates.push({ recordId: record._id, date: record.date, checkIn: record.checkIn?.time, ...record.late });
    }

    if (record.earlyCheckOut) {
      entry.earlyCheckOuts.push({ recordId: record._id, date: record.date, checkOut: record.checkOut?.time, ...record.earlyCheckOut });
    }

    people.set(key, entry);
  });

  return [...people.values()].map((entry) => {
    const confirmed = entry.lates.filter((late) => late.decision === "confirmed").length;

    return {
      ...entry,
      confirmedLates: confirmed,
      waiting: entry.lates.filter((late) => !late.decision).length + entry.earlyCheckOuts.filter((early) => !early.decision).length,
      lateDeductionDays: lateDeductionDays(confirmed),
    };
  });
}

// --- Downloads: Excel and PDF for a day, a month, an employee, a department ---

const STATE_LABELS = {
  present: "Present",
  late: "Late",
  orange: "Late (orange)",
  absent: "Absent",
  on_leave: "On leave",
  half_day: "Half day",
  not_checked_in: "Not checked in",
  weekly_off: "Sunday (off)",
  future: "",
};

// The one shared department list (2026-12-14: "service" reads "Services",
// + Finance). A department the admin added shows its stored value.
const DEPARTMENT_LABELS = Object.fromEntries(BUILT_IN_DEPARTMENTS.map((option) => [option.value, option.label]));

const clock = (value) =>
  value ? new Date(value).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" }) : "";

/**
 * Builds the table for one download. `scope` is day | month | employee; a
 * `department` narrows day and month. Returns { title, subtitle, columns, rows }
 * for report.service.js's Excel and PDF writers.
 */
export async function buildAttendanceExport({ scope, date, month, employeeId, department }, requestingUser) {
  const departmentText = department ? ` · ${DEPARTMENT_LABELS[department] || department}` : "";

  if (scope === "day") {
    const view = await getDayView({ date, department }, requestingUser);

    return {
      title: "Attendance — day",
      subtitle: `${date}${departmentText}`,
      columns: [
        { header: "Name", key: "name", width: 3 },
        { header: "Department", key: "department", width: 2 },
        { header: "Type", key: "workType", width: 1.2 },
        { header: "Status", key: "state", width: 2 },
        { header: "In", key: "in", width: 1.3 },
        { header: "Out", key: "out", width: 1.3 },
        { header: "Hours", key: "hours", width: 1.1 },
        { header: "Late reason", key: "reason", width: 3 },
        { header: "Flags", key: "flags", width: 3 },
      ],
      rows: view.rows.map((row) => ({
        name: row.employee.name,
        department: DEPARTMENT_LABELS[row.employee.department] || row.employee.department || "",
        workType: row.employee.workType === "office" ? "Office" : "Field",
        state: `${STATE_LABELS[row.state] || row.state}${row.record?.adminMark ? " (marked by admin)" : ""}`,
        in: clock(row.record?.checkIn?.time),
        out: clock(row.record?.checkOut?.time),
        hours: row.hours == null ? "" : row.hours.toFixed(2),
        reason: row.record?.late?.reason || row.record?.adminMark?.note || "",
        flags: row.flags.map((flag) => flag.detail).join(" | "),
      })),
    };
  }

  if (scope === "employee") {
    const sheet = await getMonthSheet({ employeeId, month }, requestingUser);

    return {
      title: `Attendance — ${sheet.employee.name}`,
      subtitle: `${month} · confirmed lates ${sheet.confirmedLates} · late deduction ${sheet.lateDeductionDays} day(s)`,
      columns: [
        { header: "Day", key: "day", width: 1 },
        { header: "Status", key: "state", width: 2.2 },
        { header: "In", key: "in", width: 1.3 },
        { header: "Out", key: "out", width: 1.3 },
        { header: "Hours", key: "hours", width: 1.1 },
        { header: "Late", key: "late", width: 1.5 },
        { header: "Reason / note", key: "note", width: 3.5 },
      ],
      rows: sheet.days
        .filter((day) => day.state !== "future")
        .map((day) => ({
          day: day.day,
          state: `${STATE_LABELS[day.state] || day.state}${day.markedByAdmin ? " (marked by admin)" : ""}`,
          in: clock(day.checkIn),
          out: clock(day.checkOut),
          hours: day.hours == null ? "" : Number(day.hours).toFixed(2),
          late: day.lateDecision === "confirmed" ? "Confirmed" : day.lateDecision === "ignored" ? "Excused" : "",
          note: day.lateReason || day.note,
        })),
    };
  }

  if (scope === "month") {
    const staff = await staffInScope(requestingUser, { department });
    const sheets = await Promise.all(staff.map((person) => getMonthSheet({ employeeId: person._id, month }, requestingUser)));

    return {
      title: "Attendance — month",
      subtitle: `${month}${departmentText}`,
      columns: [
        { header: "Name", key: "name", width: 3 },
        { header: "Department", key: "department", width: 2 },
        { header: "Present", key: "present", width: 1.2 },
        { header: "Late", key: "late", width: 1 },
        { header: "Orange", key: "orange", width: 1.1 },
        { header: "Half day", key: "half", width: 1.1 },
        { header: "Absent", key: "absent", width: 1.1 },
        { header: "Leave", key: "leave", width: 1 },
        { header: "Not in", key: "notIn", width: 1 },
        { header: "Confirmed lates", key: "confirmed", width: 1.4 },
        { header: "Late deduction (days)", key: "deduction", width: 1.6 },
      ],
      rows: sheets.map((sheet) => ({
        name: sheet.employee.name,
        department: DEPARTMENT_LABELS[sheet.employee.department] || sheet.employee.department || "",
        present: sheet.summary.present || 0,
        late: sheet.summary.late || 0,
        orange: sheet.summary.orange || 0,
        half: sheet.summary.half_day || 0,
        absent: sheet.summary.absent || 0,
        leave: sheet.summary.on_leave || 0,
        notIn: sheet.summary.not_checked_in || 0,
        confirmed: sheet.confirmedLates,
        deduction: sheet.lateDeductionDays,
      })),
    };
  }

  throw new ApiError(400, "scope must be day, month or employee");
}
