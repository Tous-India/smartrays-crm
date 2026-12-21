import ApiError from "../../utils/ApiError.js";
import Leave from "./leave.model.js";
import User from "../user/user.model.js";
import { STAFF_ONLY } from "../user/staffOnly.js";

/**
 * "Who's on leave" (client request, 21 Dec 2026): every signed-in member of
 * staff may see who is off, so nobody waits for someone who is away.
 *
 * Deliberately narrow — the full leave page, reasons, balances and approvals
 * keep their own permissions (leave.routes.js). This answers ONLY:
 *   - APPROVED leave (never pending or rejected);
 *   - of the kinds a person takes (paid, unpaid, comp-off, short leave) —
 *     never an "unapproved absence", which is an admin's mark, not leave;
 *   - of ACTIVE staff (no support logins, no deactivated or deleted users,
 *     no customer accounts);
 *   - with name, photo, designation, department, the India days from–to and
 *     full / half / short. No reason, type, balance, approver or notes.
 */
const SHOWN_TYPES = ["paid", "unpaid", "comp_off", "short_leave"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 31;

export function indiaDayKey(date) {
  return new Date(date).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function addDays(key, days) {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function kindOf(leave) {
  if (leave.type === "short_leave") return "short";
  if (leave.isHalfDay) return "half";
  return "full";
}

/** from/to as India day keys; default today only; at most 31 days. */
export function resolveRange({ from, to } = {}, now = new Date()) {
  const start = from || indiaDayKey(now);
  const end = to || start;
  if (!DAY.test(start) || !DAY.test(end)) throw new ApiError(400, "from and to must be dates like 2026-12-21");
  if (end < start) throw new ApiError(400, "to must be on or after from");
  if (end > addDays(start, MAX_DAYS - 1)) throw new ApiError(400, `Ask for at most ${MAX_DAYS} days`);
  return { from: start, to: end };
}

export async function whoIsOff(caller, query, now = new Date()) {
  if (!caller || caller.role === "customer") throw new ApiError(403, "Staff only");
  const { from, to } = resolveRange(query, now);

  // Stored days may sit either side of UTC midnight; widen by a day and
  // compare India day keys after.
  const leaves = await Leave.find(
    {
      status: "approved",
      type: { $in: SHOWN_TYPES },
      isDoubleDeduction: { $ne: true },
      startDate: { $lte: new Date(`${addDays(to, 1)}T23:59:59Z`) },
      endDate: { $gte: new Date(`${addDays(from, -1)}T00:00:00Z`) },
    },
    { employeeId: 1, startDate: 1, endDate: 1, type: 1, isHalfDay: 1 }
  ).lean();

  const inRange = leaves
    .map((leave) => ({ leave, start: indiaDayKey(leave.startDate), end: indiaDayKey(leave.endDate) }))
    .filter(({ start, end }) => start <= to && end >= from);
  if (!inRange.length) return { from, to, people: [] };

  const users = await User.find(
    { _id: { $in: [...new Set(inRange.map(({ leave }) => String(leave.employeeId)))] }, isActive: true, role: { $ne: "customer" }, ...STAFF_ONLY },
    { name: 1, photo: 1, designation: 1, department: 1 }
  ).lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));

  const people = inRange
    .filter(({ leave }) => byId.has(String(leave.employeeId)))
    .map(({ leave, start, end }) => {
      const u = byId.get(String(leave.employeeId));
      return {
        userId: String(u._id),
        name: u.name,
        photo: u.photo || null,
        designation: u.designation || "",
        department: u.department || null,
        from: start,
        to: end,
        kind: kindOf(leave),
      };
    })
    .sort((a, b) => a.from.localeCompare(b.from) || a.name.localeCompare(b.name));

  return { from, to, people };
}
