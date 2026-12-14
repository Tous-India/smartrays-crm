import ApiError from "../../utils/ApiError.js";
import { can } from "../../helpers/permission.helper.js";
import { createNotification } from "../notification/notification.service.js";
import Leave from "./leave.model.js";
import User from "../user/user.model.js";
import Attendance from "../attendance/attendance.model.js";
import CompOff from "./compOff.model.js";

// One paid leave day per calendar month (§11.7) — exported so `getLeaveBalance`
// below and the frontend can both reference the same number rather than a
// magic `1` living in two places.
export const PAID_LEAVE_MONTHLY_LIMIT = 1;

// Owner's leave rules, Part 2 (2026-12-11).
export const SHORT_LEAVE_MONTHLY_LIMIT = 2;
export const SHORT_LEAVE_MAX_HOURS = 2;
export const MAX_DAYS_WITHOUT_REASON = 5;
const LONG_REASON_MIN_LENGTH = 10;
const IST_OFFSET_MS = 330 * 60 * 1000;

/**
 * The April–March year a comp-off belongs to: comp-offs lapse on 31 March
 * (owner, 2026-12-11). Boundaries are India midnights. Comp-offs only — the
 * paid-leave year (salaryCalculation's LEAVE_YEAR_START_MONTH) is unchanged.
 */
export function compOffYear(date = new Date()) {
  const india = new Date(new Date(date).getTime() + IST_OFFSET_MS);
  const startYear = india.getUTCMonth() >= 3 ? india.getUTCFullYear() : india.getUTCFullYear() - 1;

  return {
    start: new Date(Date.UTC(startYear, 3, 1) - IST_OFFSET_MS),
    end: new Date(Date.UTC(startYear + 1, 3, 1) - IST_OFFSET_MS),
    lapsesOn: `${startYear + 1}-03-31`,
  };
}

/** Comp-offs earned in the April–March year containing `date` and not yet used. */
export async function availableCompOffs(employeeId, date = new Date()) {
  const { start, end } = compOffYear(date);

  return CompOff.countDocuments({ employeeId, usedByLeaveId: null, workedDate: { $gte: start, $lt: end } });
}

async function pendingCompOffDays(employeeId, excludeLeaveId = null) {
  const filter = { employeeId, type: "comp_off", status: "pending" };

  if (excludeLeaveId) {
    filter._id = { $ne: excludeLeaveId };
  }

  const pending = await Leave.find(filter);

  return pending.reduce((total, leave) => total + computeLeaveDays(leave), 0);
}

async function shortLeavesInMonth(employeeId, date, excludeLeaveId = null) {
  const { start, end } = resolveMonthRange(date);
  const filter = { employeeId, type: "short_leave", status: { $ne: "rejected" }, startDate: { $gte: start, $lt: end } };

  if (excludeLeaveId) {
    filter._id = { $ne: excludeLeaveId };
  }

  return Leave.countDocuments(filter);
}

const dayKey = (date) => new Date(new Date(date).getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);

/**
 * The Part 2 checks on a new request, by type:
 *   short_leave — one day, a start time, at most 2 hours, at most 2 a month
 *   comp_off    — full days only, no more than the comp-offs still available
 *   any leave over 5 days at one time needs a written reason (approval as usual)
 */
async function assertLeaveRules(payload, type, employeeId) {
  if (type === "short_leave") {
    if (dayKey(payload.startDate) !== dayKey(payload.endDate) || payload.isHalfDay) {
      throw new ApiError(400, "A short leave is for part of one day only.");
    }

    const hours = Number(payload.shortLeaveHours);

    if (!(hours > 0 && hours <= SHORT_LEAVE_MAX_HOURS)) {
      throw new ApiError(400, `A short leave can be at most ${SHORT_LEAVE_MAX_HOURS} hours.`);
    }

    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(payload.shortLeaveFrom || ""))) {
      throw new ApiError(400, "Give the time the short leave starts (HH:MM).");
    }

    if ((await shortLeavesInMonth(employeeId, payload.startDate)) >= SHORT_LEAVE_MONTHLY_LIMIT) {
      throw new ApiError(409, `Only ${SHORT_LEAVE_MONTHLY_LIMIT} short leaves are allowed in a month.`);
    }

    return;
  }

  const days = countInclusiveDays(payload.startDate, payload.endDate);

  // The rule approval already enforces (ensureWithinMonthlyPaidLeaveQuota):
  // one request can carry at most one paid day. Asked for here too (audit,
  // 2026-12-14) — a longer "Paid" request used to wait as pending though no
  // one could ever approve it.
  if (type === "paid" && computeLeaveDays({ ...payload, isHalfDay: Boolean(payload.isHalfDay) }) > PAID_LEAVE_MONTHLY_LIMIT) {
    throw new ApiError(
      400,
      "Paid leave is one day at a time — only one paid day is given per month. For a longer leave choose Unpaid."
    );
  }

  if (days > MAX_DAYS_WITHOUT_REASON && String(payload.longLeaveReason || "").trim().length < LONG_REASON_MIN_LENGTH) {
    throw new ApiError(
      400,
      `Leave of more than ${MAX_DAYS_WITHOUT_REASON} days at one time needs a written reason and the admin's approval.`
    );
  }

  if (type === "comp_off") {
    if (payload.isHalfDay) {
      throw new ApiError(400, "A comp-off is a full day off.");
    }

    const available = (await availableCompOffs(employeeId, payload.startDate)) - (await pendingCompOffDays(employeeId));

    if (days > available) {
      throw new ApiError(409, `Not enough comp-offs: ${Math.max(0, available)} available for these dates.`);
    }
  }
}

/** On approval, a comp_off leave uses the oldest unused comp-offs of its year. */
async function spendCompOffs(leave) {
  const { start, end } = compOffYear(leave.startDate);
  const days = computeLeaveDays(leave);
  const credits = await CompOff.find({ employeeId: leave.employeeId, usedByLeaveId: null, workedDate: { $gte: start, $lt: end } })
    .sort({ workedDate: 1 })
    .limit(days);

  if (credits.length < days) {
    throw new ApiError(409, `Not enough comp-offs: ${credits.length} available, ${days} needed.`);
  }

  await CompOff.updateMany({ _id: { $in: credits.map((credit) => credit._id) } }, { $set: { usedByLeaveId: leave._id } });
}

// Owner decision 2026-12-10: these roles never choose Paid or Unpaid. Their
// requests are stored as unpaid, whatever the browser or app sends; approval
// then grants the month's free paid day through applyFreeMonthlyPaidDay
// (unchanged). Admin on-behalf requests and managers' own requests keep the
// type they send (default paid), as before.
//
// REVERTED by the owner, 2026-12-11: everyone chooses Paid or Unpaid again.
// The list is kept (empty) so the rule can be switched back in one place.
const UNPAID_ONLY_ROLES = [];

function resolveRequestedType(payload, requestingUser) {
  if (UNPAID_ONLY_ROLES.includes(requestingUser.role)) {
    return "unpaid";
  }

  return payload.type || "paid";
}

/**
 * Requesting your own leave needs no `leave.*` grant at all — a self-service
 * action, the same reasoning as Attendance check-in/out (§7.4) and Location's
 * POST /pings (§7.4b). Only an admin may request leave on behalf of someone
 * else — needed so the mark-unapproved-absence flow below has somewhere to
 * start from for an employee who never submitted a request themselves.
 *
 * Admin exemption (2026-07-31, §7.5c) — admin accounts don't request leave
 * FOR THEMSELVES, mirroring the same exemption added to Attendance check-in.
 * Deliberately narrower than a blanket "reject every admin-submitted
 * request," though: this endpoint's own on-behalf-of path (above) is a real,
 * already-tested, load-bearing feature — `markUnapprovedAbsence` below has
 * no way to CREATE a record, only convert an existing one, so admin
 * submitting a request on behalf of an employee who never requested
 * themselves is the only way that flow has anything to act on. Checked
 * against the RESOLVED employeeId (after the on-behalf-of resolution below),
 * not just "was employeeId present in the payload" — an admin explicitly
 * passing their own id would otherwise slip through the same self-request
 * this check exists to block.
 */
const LEAVE_TYPE_WORDS = { paid: "paid", unpaid: "unpaid", comp_off: "comp-off" };

export async function requestLeave(rawPayload, requestingUser) {
  // Stored as India calendar days, in the same form as an attendance day (see
  // indiaCalendarDay below), whatever instant the browser or app sent.
  const payload = {
    ...rawPayload,
    startDate: indiaCalendarDay(rawPayload.startDate),
    endDate: indiaCalendarDay(rawPayload.endDate),
  };
  const employeeId = requestingUser.role === "admin" && payload.employeeId ? payload.employeeId : requestingUser._id;

  if (requestingUser.role === "admin" && String(employeeId) === String(requestingUser._id)) {
    throw new ApiError(
      403,
      "Admin accounts do not request leave for themselves — specify employeeId to request on behalf of an employee."
    );
  }

  await assertNoOverlappingLeave(employeeId, payload.startDate, payload.endDate, String(employeeId) === String(requestingUser._id));

  const type = resolveRequestedType(payload, requestingUser);
  await assertLeaveRules(payload, type, employeeId);

  const leave = await Leave.create({
    employeeId,
    startDate: payload.startDate,
    endDate: payload.endDate,
    type,
    reason: payload.reason,
    isHalfDay: Boolean(payload.isHalfDay),
    ...(type === "short_leave" ? { shortLeaveFrom: payload.shortLeaveFrom, shortLeaveHours: Number(payload.shortLeaveHours) } : {}),
    ...(String(payload.longLeaveReason || "").trim() ? { longLeaveReason: String(payload.longLeaveReason).trim() } : {}),
  });

  await notifyLeaveRequested(leave, employeeId);

  return leave;
}

/**
 * Owner's decision, 2026-12-07: one person cannot have two pending or
 * approved requests covering the same day. Before this, the same day could
 * be requested again and again while the first request was still pending.
 * A declined request no longer covers its days. Days are India calendar
 * days, the same as `formatDate` below: the browser sends the picked day as
 * Indian midnight, which is the previous day in UTC.
 */
async function assertNoOverlappingLeave(employeeId, startDate, endDate, isOwnRequest) {
  const oneDayMs = 24 * 60 * 60 * 1000;
  const start = new Date(startDate);
  const end = new Date(endDate);
  // A day either side of the range, so a stored value near midnight is not
  // missed; the exact comparison is on India day keys below.
  const candidates = await Leave.find({
    employeeId,
    status: { $in: ["pending", "approved"] },
    startDate: { $lte: new Date(end.getTime() + oneDayMs) },
    endDate: { $gte: new Date(start.getTime() - oneDayMs) },
  });

  const newStartKey = indiaDayKey(start);
  const newEndKey = indiaDayKey(end);
  const clash = candidates.find((leave) => indiaDayKey(leave.startDate) <= newEndKey && indiaDayKey(leave.endDate) >= newStartKey);

  if (!clash) {
    return;
  }

  const days =
    indiaDayKey(clash.startDate) === indiaDayKey(clash.endDate)
      ? formatDate(clash.startDate)
      : `${formatDate(clash.startDate)} to ${formatDate(clash.endDate)}`;
  const who = isOwnRequest ? "You already have" : "This employee already has";

  throw new ApiError(409, `${who} a pending or approved leave request covering ${days}. Pick days that are not already requested.`);
}

function indiaDayKey(date) {
  return new Date(date).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

/**
 * The India calendar day of an instant, as midnight of that day on the
 * server's own clock — exactly the form attendance.service.js#startOfDay
 * stores a check-in day in (audit, 2026-12-14). The web sends a picked day as
 * Indian midnight (18:30 UTC the day before); on the UTC production server
 * that read as the PREVIOUS day everywhere local dates are used — the leave's
 * "on leave" attendance landed a day early and a leave on the 1st counted in
 * the previous month's pay.
 */
function indiaCalendarDay(date) {
  const [year, month, day] = indiaDayKey(date).split("-").map(Number);

  return new Date(year, month - 1, day);
}

/**
 * Notifies the requester's manager (if `managerId` is set) AND every admin —
 * a plain `User.find({ role: "admin" })`, since there's no existing "all
 * admins" recipient concept anywhere else `createNotification` is called
 * from (Leads/Tickets both notify one specific, already-known user). The
 * requester itself is never a recipient of its own submission, the same
 * self-notify skip `lead.service.js#notifyLeadAssignment` already
 * establishes. Never blocks the request — `createNotification` itself
 * already never throws on a push failure, and a lookup failure here would
 * only ever fail the same way the create above would.
 */
async function notifyLeaveRequested(leave, employeeId) {
  const employee = await User.findById(employeeId);

  if (!employee) {
    return;
  }

  const recipientIds = new Set();

  if (employee.managerId) {
    recipientIds.add(String(employee.managerId));
  }

  const admins = await User.find({ role: "admin" }).select("_id");
  admins.forEach((admin) => recipientIds.add(String(admin._id)));
  recipientIds.delete(String(employeeId));

  const halfDaySuffix = leave.isHalfDay ? " (half day)" : "";
  const message =
    leave.type === "short_leave"
      ? `${employee.name} requested a short leave on ${formatDate(leave.startDate)} from ${leave.shortLeaveFrom} for ${leave.shortLeaveHours} h`
      : `${employee.name} requested ${LEAVE_TYPE_WORDS[leave.type] || leave.type} leave${halfDaySuffix} from ${formatDate(leave.startDate)} to ${formatDate(leave.endDate)}`;

  await Promise.all(
    Array.from(recipientIds).map((userId) =>
      createNotification(userId, "leave_requested", message, { module: "leave", id: leave._id })
    )
  );
}

/**
 * Notifies the requester once an admin decides their request — approve or
 * decline. Skipped if the admin is deciding on their own leave request (a
 * self-requested-then-self-approved edge case), same self-notify skip as
 * `notifyLeaveRequested` above.
 */
async function notifyLeaveDecision(leave, adminUser) {
  if (String(leave.employeeId) === String(adminUser._id)) {
    return;
  }

  const isApproved = leave.status === "approved";
  const type = isApproved ? "leave_approved" : "leave_declined";
  const reasonSuffix = !isApproved && leave.declineReason ? ` — ${leave.declineReason}` : "";
  const message = `Your ${leave.type} leave request (${formatDate(leave.startDate)} to ${formatDate(leave.endDate)}) has been ${isApproved ? "approved" : "declined"}${reasonSuffix}`;

  await createNotification(leave.employeeId, type, message, { module: "leave", id: leave._id });
}

// India time, not UTC: the browser sends the picked day as Indian midnight
// (18:30 UTC the day before), so a UTC date named the previous day in every
// notice (2026-12-03).
function formatDate(date) {
  return new Date(date).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * `scope=own` (default) needs `leave.view`; `scope=team` needs
 * `leave.view_team` (resolves to direct reports via managerId, §11.9);
 * `scope=all` needs `leave.view_all`. Unlike Location's implicit
 * union-of-every-held-grant view, §7.5 has the caller explicitly choose a
 * scope via the query param, so each scope is checked against its own
 * specific permission rather than resolving one combined visible-id set.
 */
export async function listLeaves(scope, requestingUser) {
  const resolvedScope = scope || "own";

  if (resolvedScope === "team") {
    if (!can(requestingUser, "leave", "view_team")) {
      throw new ApiError(403, "You do not have permission to view your team's leave requests");
    }

    const teamMembers = await User.find({ managerId: requestingUser._id }).select("_id");

    return Leave.find({ employeeId: { $in: teamMembers.map((member) => member._id) } }).sort({
      createdAt: -1,
    });
  }

  if (resolvedScope === "all") {
    if (!can(requestingUser, "leave", "view_all")) {
      throw new ApiError(403, "You do not have permission to view all leave requests");
    }

    return Leave.find({}).sort({ createdAt: -1 });
  }

  if (!can(requestingUser, "leave", "view")) {
    throw new ApiError(403, "You do not have permission to view leave requests");
  }

  return Leave.find({ employeeId: requestingUser._id }).sort({ createdAt: -1 });
}

/**
 * `GET /leave/pending-count` (§7.26, sidebar badge) — admin-only, hard-gated
 * by role at the route (`requireAdmin`), not a `leave.*` permission grant.
 * Org-wide, no ownership scoping. Unaffected by the 2026-07-31 manager-parity
 * change (§7.5c) below — this task didn't ask for a per-manager pending-count
 * badge, so it stays exactly what it was: a global count for the admin
 * sidebar, orthogonal to who else can now also approve/decline.
 */
export async function getPendingLeaveCount() {
  return Leave.countDocuments({ status: "pending" });
}

/**
 * Scoping check shared by approve/decline/mark-unapproved-absence below
 * (2026-07-31, §7.5c — reverses the earlier "admin-only, full stop"
 * restriction on all three). Admin bypasses entirely — org-wide, exactly as
 * before. A manager (the route-level `authorize("leave", "approve"/...)`
 * already confirmed holds SOME grant for this action) is further scoped to
 * their own direct reports here, reusing the same managerId-based "own team"
 * check used everywhere else in this codebase (e.g. `listLeaves`'s own
 * `scope=team` resolution) rather than inventing new scoping logic. A
 * manager acting on a request from someone outside their team is a 403, not
 * a 404 — the record demonstrably exists (the caller supplied a real id),
 * they're just not allowed to act on this particular one.
 */
async function ensureCanActOnLeave(leave, requestingUser) {
  if (requestingUser.role === "admin") {
    return;
  }

  // Nobody but the admin decides their own leave (audit, 2026-12-14): a
  // manager set as their own reporting manager could approve themselves.
  if (String(leave.employeeId) === String(requestingUser._id)) {
    throw new ApiError(403, "You cannot decide your own leave request — the admin decides it");
  }

  const employee = await User.findById(leave.employeeId);

  if (!employee || String(employee.managerId) !== String(requestingUser._id)) {
    throw new ApiError(403, "You can only act on leave requests from your own direct reports");
  }
}

/**
 * Admin org-wide, or a manager acting on their own team's request (§7.5c,
 * 2026-07-31 — see `ensureCanActOnLeave`). A `paid`-type request is capped at
 * the one-paid-leave-per-calendar-month rule (§11.7, resolved 2026-07-13): a
 * single request can't span more than 1 day, and approving it must not push
 * the employee's total APPROVED paid-leave days for that calendar month
 * above 1. No carry-over — an unused paid leave in one month does not roll
 * into the next; this is a deliberate assumption where the source documents
 * were silent, stated explicitly per this task's own instructions.
 */
export async function approveLeave(leaveId, requestingUser) {
  const leave = await Leave.findById(leaveId);

  if (!leave) {
    throw new ApiError(404, "Leave request not found");
  }

  await ensureCanActOnLeave(leave, requestingUser);

  if (leave.status !== "pending") {
    throw new ApiError(409, "Only a pending leave request can be approved");
  }

  if (leave.type === "paid") {
    await ensureWithinMonthlyPaidLeaveQuota(leave);
  } else if (leave.type === "comp_off") {
    await spendCompOffs(leave);
  } else if (leave.type !== "short_leave") {
    await applyFreeMonthlyPaidDay(leave);
  }

  leave.status = "approved";
  leave.approvedBy = requestingUser._id;
  await leave.save();

  const attendanceConflicts = await writeApprovedLeaveAttendance(leave, requestingUser);

  await notifyLeaveDecision(leave, requestingUser);

  return { leave, attendanceConflicts };
}

/**
 * Approving leave writes the attendance record for those days (§7.4g,
 * 2026-08-09). Full-day leave becomes `on_leave`, half-day becomes `half_day`.
 *
 * This is the ONLY writer of `on_leave`: `MARKABLE_STATUSES` deliberately
 * excludes it so nobody can hand-set a leave state with no leave record behind
 * it. The today's roster displays what this writes and can never set it.
 *
 * ONE-WAY. Leave approval drives attendance; nothing here ever writes back to
 * a leave record.
 *
 * CONFLICT: a day that already has a record is left completely untouched and
 * reported back to the caller instead. Three reasons for choosing that over
 * overwriting or over refusing the approval outright:
 *
 *   1. It must never clobber a real check-in — that record carries a photo,
 *      coordinates and heartbeat data that cannot be reconstructed.
 *   2. Approval is a LEAVE decision. Blocking it because an attendance record
 *      exists would conflate two things and strand the employee's request over
 *      a conflict they cannot resolve themselves.
 *   3. "Create where nothing exists, never touch what does" is the rule
 *      `markAttendanceStatus` already established for gap-filling. Applying
 *      the same rule here keeps one predictable behaviour rather than two.
 *
 * The admin is told which days clashed so they can resolve them deliberately
 * from the roster, which is the only place that decision belongs.
 */
async function writeApprovedLeaveAttendance(leave, requestingUser) {
  // A short leave is a couple of hours inside a working day: the day keeps
  // its own check-in, so no "on leave" record is written.
  if (leave.type === "short_leave") {
    return [];
  }

  const status = leave.isHalfDay ? "half_day" : "on_leave";
  const conflicts = [];

  // India days, so a request stored before indiaCalendarDay (as Indian
  // midnight) still lands on the day the employee picked.
  const cursor = indiaCalendarDay(leave.startDate);
  const last = indiaCalendarDay(leave.endDate);

  while (cursor <= last) {
    const day = new Date(cursor);

    // eslint-disable-next-line no-await-in-loop
    const existing = await Attendance.findOne({ employeeId: leave.employeeId, date: day });

    if (existing) {
      conflicts.push({
        date: day.toISOString(),
        existingStatus: existing.status,
        // The distinction the admin needs in order to decide: a manual mark is
        // theirs to correct, a real check-in is evidence they should not touch.
        hasRealCheckIn: Boolean(existing.checkIn?.time),
      });
    } else {
      // eslint-disable-next-line no-await-in-loop
      await Attendance.create({
        employeeId: leave.employeeId,
        date: day,
        status,
        checkIn: { time: null },
        checkOut: { time: null },
        workingHours: null,
        isManuallyAdjusted: true,
        adjustedBy: requestingUser._id,
        // §7.4h — set automatically rather than prompted for. Unlike a roster
        // mark, this record HAS evidence behind it: an approved leave request,
        // named here so the attendance row explains itself without a lookup.
        adjustmentReason: `Approved ${leave.isHalfDay ? "half-day" : "full-day"} leave: ${leave.reason}`,
        adjustmentHistory: [
          {
            status,
            reason: `Approved leave request ${leave._id}`,
            at: new Date(),
            by: requestingUser._id,
          },
        ],
      });
    }

    cursor.setDate(cursor.getDate() + 1);
  }

  return conflicts;
}

/**
 * Admin org-wide, or a manager acting on their own team's request (§7.5c,
 * same scoping as `approveLeave`). Reuses the exact same "only a pending
 * request can be decided" guard `approveLeave` already enforces. Sets
 * `status: "rejected"` — the existing, previously-unused `LEAVE_STATUSES`
 * value (leave.model.js already declared it, no endpoint ever set it)
 * rather than adding a new `declined` enum value that would mean the same
 * thing. Reuses `approvedBy` to record which admin/manager made this
 * approval-state decision, the same treatment `markUnapprovedAbsence` below
 * already gives that field even though its own outcome isn't literally
 * "approved" either — this is "who last decided this record's approval
 * state," not strictly "approved by."
 */
export async function declineLeave(leaveId, reason, requestingUser) {
  const leave = await Leave.findById(leaveId);

  if (!leave) {
    throw new ApiError(404, "Leave request not found");
  }

  await ensureCanActOnLeave(leave, requestingUser);

  if (leave.status !== "pending") {
    throw new ApiError(409, "Only a pending leave request can be declined");
  }

  leave.status = "rejected";
  leave.approvedBy = requestingUser._id;
  leave.declineReason = reason || null;
  await leave.save();

  await notifyLeaveDecision(leave, requestingUser);

  return leave;
}

/**
 * Half-day-aware day count — the single function every quota/deduction
 * calculation in this module (and `payroll.service.js`'s own leave-day
 * math) goes through, so "does isHalfDay count as 0.5?" is answered in
 * exactly one place. A half-day request always describes a single day
 * (enforced at the validation layer), so it's always exactly 0.5 regardless
 * of the stored startDate/endDate span.
 */
export function computeLeaveDays(leave) {
  if (leave.isHalfDay) {
    return 0.5;
  }

  return countInclusiveDays(leave.startDate, leave.endDate);
}

/**
 * Spends the employee's one free paid day per calendar month, AT APPROVAL
 * (§7.56, rule C, 2026-08-12).
 *
 * The free day is granted here rather than inferred by the report, and that
 * choice is the whole point: the report reads what `approveLeave` actually
 * granted, so `Paid Leave` and `Balance` can never disagree with the approval
 * record about what was spent. A report that applied the allowance itself
 * would credit a paid day nobody approved.
 *
 * NEVER for an unapproved absence. `markUnapprovedAbsence` does not route
 * through `approveLeave` at all — it sets `type`/`status` directly — so it
 * cannot reach here; the explicit guard below states the rule anyway rather
 * than leaving it as an accident of call graphs. The day being penalised at 2×
 * (§7.5) must not also be the day being forgiven.
 *
 * MULTI-DAY REQUESTS STAY ENTIRELY UNPAID. `type` is a property of the whole
 * Leave record, so "one day paid, two unpaid" is not expressible without
 * splitting the request into records the employee never submitted — which
 * would corrupt the audit trail that makes leave defensible. The system
 * already treats paid leave as an at-most-one-day concept:
 * `ensureWithinMonthlyPaidLeaveQuota` rejects an explicit paid request longer
 * than a day outright (409). The trade-off is real and deliberate — someone
 * who takes a single 3-day unpaid block forfeits that month's free day, and
 * gets it back only by requesting a separate single day.
 *
 * `PAID_LEAVE_MONTHLY_LIMIT` now bounds automatic granting as well as explicit
 * requests; both paths consume from the same `getApprovedPaidLeaveDaysForMonth`
 * total, so a granted day and a requested day cannot both be spent.
 */
async function applyFreeMonthlyPaidDay(leave) {
  if (await wouldGrantFreeMonthlyPaidDay(leave)) {
    leave.type = "paid";
  }
}

/**
 * The decision applyFreeMonthlyPaidDay acts on, with nothing written — so the
 * approval preview below answers with exactly the rule approval will apply
 * (2026-12-10; the rule itself is unchanged, only split out).
 */
async function wouldGrantFreeMonthlyPaidDay(leave) {
  if (["unapproved_absence", "comp_off", "short_leave"].includes(leave.type) || leave.isDoubleDeduction) {
    return false;
  }

  const requestedDays = computeLeaveDays(leave);

  if (requestedDays > PAID_LEAVE_MONTHLY_LIMIT) {
    return false;
  }

  const alreadyUsedDays = await getApprovedPaidLeaveDaysForMonth(
    leave.employeeId,
    leave.startDate,
    leave._id
  );

  return alreadyUsedDays + requestedDays <= PAID_LEAVE_MONTHLY_LIMIT;
}

/**
 * What approving this pending request would record (2026-12-10): `willBePaid`
 * tells the approver whether the month's free paid day will be used. A request
 * already typed paid (admin/manager on-behalf) is approved as paid, subject to
 * the quota check approval runs. Read-only; same rights as approving.
 */
export async function previewLeaveApproval(leaveId, requestingUser) {
  const leave = await Leave.findById(leaveId);

  if (!leave) {
    throw new ApiError(404, "Leave request not found");
  }

  await ensureCanActOnLeave(leave, requestingUser);

  const days = computeLeaveDays(leave);
  const result = { leaveId: String(leave._id), type: leave.type, days };

  // A request typed paid is approved as paid only if the quota check passes;
  // otherwise approving it answers 409. Say so here, in the same words, so
  // the confirmation does not promise "Recorded as Paid" (audit, 2026-12-14).
  if (leave.type === "paid") {
    try {
      await ensureWithinMonthlyPaidLeaveQuota(leave);
      return { ...result, willBePaid: true };
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 409) {
        return { ...result, willBePaid: false, blockedReason: error.message };
      }
      throw error;
    }
  }

  return { ...result, willBePaid: await wouldGrantFreeMonthlyPaidDay(leave) };
}

async function ensureWithinMonthlyPaidLeaveQuota(leave) {
  const requestedDays = computeLeaveDays(leave);

  if (requestedDays > 1) {
    throw new ApiError(
      409,
      "A single paid leave request cannot exceed 1 day — only one paid leave is provided per month."
    );
  }

  const alreadyUsedDays = await getApprovedPaidLeaveDaysForMonth(leave.employeeId, leave.startDate, leave._id);

  if (alreadyUsedDays + requestedDays > 1) {
    throw new ApiError(409, "This employee has already used their one paid leave for this month.");
  }
}

/**
 * Shared by the quota check above AND `getLeaveBalance` below — "how many
 * approved paid-leave days has this employee used in the calendar month
 * containing `referenceDate`" is one calculation, not two. `excludeLeaveId`
 * only matters for the quota check (a request being re-evaluated must not
 * count itself as already-used); `getLeaveBalance` omits it.
 */
async function getApprovedPaidLeaveDaysForMonth(employeeId, referenceDate, excludeLeaveId = null) {
  const { start, end } = resolveMonthRange(referenceDate);

  const filter = {
    employeeId,
    type: "paid",
    status: "approved",
    startDate: { $gte: start, $lt: end },
  };

  if (excludeLeaveId) {
    filter._id = { $ne: excludeLeaveId };
  }

  const approved = await Leave.find(filter);

  return approved.reduce((total, existing) => total + computeLeaveDays(existing), 0);
}

/**
 * `GET /leave/balance` (§7.5 addition) — own balance always reachable, no
 * grant needed (same "own data" precedent as `GET /attendance/me`/
 * `GET /auth/me`); `?employeeId=` for someone else reuses the exact same
 * `leave.view_team`/`view_all` tiers `listLeaves` already checks for
 * `scope=team`/`scope=all`, rather than inventing a third permission concept
 * for what is really the same "can this caller see this employee's leave
 * data" question. A manager's `view_team` grant is further scoped to their
 * own direct reports (mirroring `scope=team`'s own `managerId` filter); an
 * out-of-scope employeeId for a manager, or any employeeId at all for a
 * caller with neither tier, is a 403 rather than silently falling back to
 * "own."
 */
export async function getLeaveBalance(employeeIdParam, requestingUser) {
  let employeeId = requestingUser._id;

  if (employeeIdParam && String(employeeIdParam) !== String(requestingUser._id)) {
    if (can(requestingUser, "leave", "view_all")) {
      employeeId = employeeIdParam;
    } else if (can(requestingUser, "leave", "view_team")) {
      const targetEmployee = await User.findOne({ _id: employeeIdParam, managerId: requestingUser._id });

      if (!targetEmployee) {
        throw new ApiError(403, "You can only view the leave balance of your own direct reports");
      }

      employeeId = employeeIdParam;
    } else {
      throw new ApiError(403, "You do not have permission to view this employee's leave balance");
    }
  }

  const paidLeaveUsed = await getApprovedPaidLeaveDaysForMonth(employeeId, new Date());
  const paidLeaveRemaining = Math.max(0, PAID_LEAVE_MONTHLY_LIMIT - paidLeaveUsed);
  const now = new Date();
  const [compOffEarned, compOffPending, shortLeavesUsed] = await Promise.all([
    availableCompOffs(employeeId, now),
    pendingCompOffDays(employeeId),
    shortLeavesInMonth(employeeId, now),
  ]);

  return {
    paidLeaveUsed,
    paidLeaveLimit: PAID_LEAVE_MONTHLY_LIMIT,
    paidLeaveRemaining,
    // Part 2 (2026-12-11): comp-offs still to use (pending requests held back),
    // when they lapse, and this month's short leaves.
    compOffAvailable: Math.max(0, compOffEarned - compOffPending),
    compOffPending,
    compOffLapsesOn: compOffYear(now).lapsesOn,
    shortLeavesUsed,
    shortLeaveLimit: SHORT_LEAVE_MONTHLY_LIMIT,
    shortLeaveMaxHours: SHORT_LEAVE_MAX_HOURS,
    maxDaysWithoutReason: MAX_DAYS_WITHOUT_REASON,
  };
}

function countInclusiveDays(startDate, endDate) {
  const oneDayMs = 24 * 60 * 60 * 1000;

  return Math.round((startOfDay(endDate) - startOfDay(startDate)) / oneDayMs) + 1;
}

function startOfDay(date) {
  const value = new Date(date);

  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

function resolveMonthRange(date) {
  const value = new Date(date);
  const start = new Date(value.getFullYear(), value.getMonth(), 1);
  const end = new Date(value.getFullYear(), value.getMonth() + 1, 1);

  return { start, end };
}

/**
 * Admin org-wide, or a manager acting on their own team's request (§7.5c,
 * same scoping as `approveLeave`/`declineLeave`). Retroactively converts a
 * leave record into the unapproved-absence case, per the 2x rule
 * (smartrays.md): an employee who takes leave without going through
 * approval, and whom an admin/manager has to mark absent, is counted as 2
 * days' deduction. This is a decree, not a normal approval — it works
 * regardless of the record's current status, and doesn't run the paid-leave
 * quota check since it's never `type: "paid"`.
 */
export async function markUnapprovedAbsence(leaveId, requestingUser) {
  const leave = await Leave.findById(leaveId);

  if (!leave) {
    throw new ApiError(404, "Leave request not found");
  }

  await ensureCanActOnLeave(leave, requestingUser);

  leave.type = "unapproved_absence";
  // Owner, 2026-12-11: the automatic 2-day charge is REMOVED. An unapproved
  // absence now costs the day itself (it is unpaid), nothing more; the admin
  // marks attendance by hand when more is needed. Records already marked
  // before this change keep their flag — nothing old is rewritten.
  leave.isDoubleDeduction = false;
  leave.status = "approved";
  leave.approvedBy = requestingUser._id;
  await leave.save();

  await notifyUnapprovedAbsence(leave, requestingUser);

  return leave;
}

/**
 * Tells the employee they were marked an unapproved absence (§7.43,
 * 2026-08-06). This decision previously notified nobody, despite being the
 * only one of the three that also sets `isDoubleDeduction` — so the employee
 * found out by noticing their balance.
 *
 * Its own message and type rather than reusing `leave_approved`: the handler
 * above sets `status: "approved"` for internal bookkeeping, and telling
 * someone their leave was "approved" when it was in fact recorded against
 * them would be actively misleading.
 *
 * Same self-skip as the other two decisions — an admin marking their own
 * record notifies nobody.
 */
async function notifyUnapprovedAbsence(leave, actingUser) {
  if (String(leave.employeeId) === String(actingUser._id)) {
    return;
  }

  const message = `Your leave (${formatDate(leave.startDate)} to ${formatDate(leave.endDate)}) has been recorded as an unapproved absence — the day is unpaid`;

  await createNotification(leave.employeeId, "leave_unapproved_absence", message, {
    module: "leave",
    id: leave._id,
  });
}

/**
 * `DELETE /leave/:id` (§7.5d, 2026-07-31) — admin org-wide, or a manager
 * acting on their own team's request, the exact same `ensureCanActOnLeave`
 * scoping approve/decline/mark_unapproved_absence already use. A hard
 * delete, not a status change — this is a real removal from the collection,
 * not a soft-delete/archive concept this module has never had.
 */
export async function deleteLeave(leaveId, requestingUser) {
  const leave = await Leave.findById(leaveId);

  if (!leave) {
    throw new ApiError(404, "Leave request not found");
  }

  await ensureCanActOnLeave(leave, requestingUser);

  // A deleted comp-off leave gives its comp-offs back.
  if (leave.type === "comp_off") {
    await CompOff.updateMany({ usedByLeaveId: leave._id }, { $set: { usedByLeaveId: null } });
  }

  await leave.deleteOne();
}
