import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import Leave from "./leave.model.js";
import CompOff from "./compOff.model.js";
import Attendance from "../attendance/attendance.model.js";
import Notification from "../notification/notification.model.js";
import { compOffYear } from "./leave.service.js";
import { startOfDay } from "../attendance/attendance.service.js";
import { computeEmployeeMonth } from "../../services/salaryCalculation.service.js";

/**
 * Part 2 — the owner's leave rules (2026-12-11): short leave, comp-off for a
 * worked Sunday, at most 5 days without a written reason, comp-offs lapse on
 * 31 March. Paid/Unpaid stays the employee's choice (item A).
 */

let app;
let adminAgent;
let employeeAgent;
let employee;

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();

  await createUserDirectly({ name: "Admin", email: "admin-p2@test.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin-p2@test.local", "AdminPass123!");

  const response = await adminAgent.post("/api/v1/auth/register").send({
    name: "Ravi Field",
    email: "ravi-p2@test.local",
    password: "Password123",
    role: "employee",
  });
  employee = response.body.data;
  employeeAgent = await loginAsAgent(app, "ravi-p2@test.local", "Password123");
});

afterAll(async () => {
  await stopTestDatabase();
});

afterEach(async () => {
  await Leave.deleteMany({});
  await CompOff.deleteMany({});
  await Attendance.deleteMany({});
  await Notification.deleteMany({});
});

const ask = (body) => employeeAgent.post("/api/v1/leave/request").send({ reason: "Personal work", ...body });

/** A Sunday this leave-year that is already past, worked (checked in). */
async function workedSunday(daysBack = 0) {
  const sunday = new Date();
  sunday.setDate(sunday.getDate() - ((sunday.getDay() + 7) % 7) - 7 * daysBack);
  const date = startOfDay(sunday);
  return Attendance.create({
    employeeId: employee._id,
    date,
    status: "present",
    checkIn: { time: new Date(date.getTime() + 4 * 3600 * 1000) },
    checkOut: { time: null },
  });
}

describe("short leave", () => {
  it("is one day, from a time, up to 2 hours — and 2 a month at most", async () => {
    const first = await ask({ type: "short_leave", startDate: "2027-02-10", endDate: "2027-02-10", shortLeaveFrom: "11:00", shortLeaveHours: 2 });
    expect(first.status).toBe(201);
    expect(first.body.data).toMatchObject({ type: "short_leave", shortLeaveFrom: "11:00", shortLeaveHours: 2, status: "pending" });

    expect((await ask({ type: "short_leave", startDate: "2027-02-11", endDate: "2027-02-11", shortLeaveFrom: "15:00", shortLeaveHours: 1 })).status).toBe(201);
    const third = await ask({ type: "short_leave", startDate: "2027-02-12", endDate: "2027-02-12", shortLeaveFrom: "15:00", shortLeaveHours: 1 });
    expect(third.status).toBe(409);
    expect(third.body.message).toMatch(/Only 2 short leaves/);

    // A declined one frees its place.
    await adminAgent.patch(`/api/v1/leave/${first.body.data._id}/decline`).send({ reason: "Busy day" });
    expect((await ask({ type: "short_leave", startDate: "2027-02-12", endDate: "2027-02-12", shortLeaveFrom: "15:00", shortLeaveHours: 1 })).status).toBe(201);
  });

  it("refuses more than 2 hours, a missing time, or more than one day", async () => {
    expect((await ask({ type: "short_leave", startDate: "2027-03-10", endDate: "2027-03-10", shortLeaveFrom: "11:00", shortLeaveHours: 3 })).status).toBe(400);
    expect((await ask({ type: "short_leave", startDate: "2027-03-10", endDate: "2027-03-10", shortLeaveHours: 1 })).status).toBe(400);
    expect((await ask({ type: "short_leave", startDate: "2027-03-10", endDate: "2027-03-11", shortLeaveFrom: "11:00", shortLeaveHours: 1 })).status).toBe(400);
  });

  it("approval writes no 'on leave' day (the person still works that day)", async () => {
    const created = await ask({ type: "short_leave", startDate: "2027-04-06", endDate: "2027-04-06", shortLeaveFrom: "10:00", shortLeaveHours: 1.5 });
    const approved = await adminAgent.patch(`/api/v1/leave/${created.body.data._id}/approve`);

    expect(approved.status).toBe(200);
    expect(approved.body.data.leave?.type || approved.body.data.type).toBe("short_leave");
    expect(await Attendance.countDocuments({ employeeId: employee._id })).toBe(0);
  });
});

describe("more than 5 days at one time", () => {
  it("needs a written reason; 5 days do not", async () => {
    expect((await ask({ type: "unpaid", startDate: "2027-05-03", endDate: "2027-05-07" })).status).toBe(201);
    await Leave.deleteMany({});

    const refused = await ask({ type: "unpaid", startDate: "2027-05-03", endDate: "2027-05-08" });
    expect(refused.status).toBe(400);
    expect(refused.body.message).toMatch(/more than 5 days/);

    const withReason = await ask({ type: "unpaid", startDate: "2027-05-03", endDate: "2027-05-08", longLeaveReason: "Sister's wedding in the village" });
    expect(withReason.status).toBe(201);
    expect(withReason.body.data.longLeaveReason).toBe("Sister's wedding in the village");
    expect(withReason.body.data.status).toBe("pending");
  });
});

describe("comp-off for a worked Sunday", () => {
  it("is credited only when the admin approves that Sunday, once, and then can be taken as leave", async () => {
    const sunday = await workedSunday();

    let balance = await employeeAgent.get("/api/v1/leave/balance");
    expect(balance.body.data.compOffAvailable).toBe(0);
    expect((await ask({ type: "comp_off", startDate: "2027-01-05", endDate: "2027-01-05" })).status).toBe(409);

    // Only the admin approves.
    expect((await employeeAgent.patch(`/api/v1/attendance/${sunday._id}/sunday-approve`)).status).toBe(403);
    const approved = await adminAgent.patch(`/api/v1/attendance/${sunday._id}/sunday-approve`);
    expect(approved.status).toBe(200);
    expect((await adminAgent.patch(`/api/v1/attendance/${sunday._id}/sunday-approve`)).status).toBe(409);
    expect(await Notification.countDocuments({ userId: employee._id, type: "attendance_decision" })).toBe(1);

    balance = await employeeAgent.get("/api/v1/leave/balance");
    expect(balance.body.data.compOffAvailable).toBe(1);
    expect(balance.body.data.compOffLapsesOn).toBe(compOffYear(new Date()).lapsesOn);

    // A date in the same April–March year.
    const sameYear = new Date(Math.min(compOffYear().end.getTime() - 86400000, Date.now() + 5 * 86400000));
    const day = sameYear.toISOString().slice(0, 10);
    const request = await ask({ type: "comp_off", startDate: day, endDate: day });
    expect(request.status).toBe(201);

    // Held back while pending.
    balance = await employeeAgent.get("/api/v1/leave/balance");
    expect(balance.body.data.compOffAvailable).toBe(0);
    expect(balance.body.data.compOffPending).toBe(1);

    expect((await adminAgent.patch(`/api/v1/leave/${request.body.data._id}/approve`)).status).toBe(200);
    expect((await CompOff.findOne({ attendanceId: sunday._id })).usedByLeaveId).toEqual(request.body.data._id ? expect.anything() : null);

    // Deleting the leave gives the comp-off back.
    await adminAgent.delete(`/api/v1/leave/${request.body.data._id}`);
    expect((await CompOff.findOne({ attendanceId: sunday._id })).usedByLeaveId).toBeNull();
  });

  it("refuses a weekday, and a Sunday nobody worked", async () => {
    const monday = await Attendance.create({
      employeeId: employee._id,
      date: startOfDay(new Date("2026-11-16T06:00:00Z")),
      status: "present",
      checkIn: { time: new Date("2026-11-16T04:00:00Z") },
      checkOut: { time: null },
    });
    expect((await adminAgent.patch(`/api/v1/attendance/${monday._id}/sunday-approve`)).status).toBe(400);

    const emptySunday = await Attendance.create({
      employeeId: employee._id,
      date: startOfDay(new Date("2026-11-15T06:00:00Z")),
      status: "on_leave",
      checkIn: { time: null },
      checkOut: { time: null },
    });
    expect((await adminAgent.patch(`/api/v1/attendance/${emptySunday._id}/sunday-approve`)).status).toBe(400);
  });

  it("lapses on 31 March: a comp-off from last April–March year no longer counts (kept stored)", async () => {
    const lastYear = compOffYear(new Date(compOffYear().start.getTime() - 86400000));
    await CompOff.create({
      employeeId: employee._id,
      workedDate: new Date(lastYear.start.getTime() + 10 * 86400000),
      attendanceId: (await workedSunday(1))._id,
      approvedBy: employee._id,
    });

    const balance = await employeeAgent.get("/api/v1/leave/balance");
    expect(balance.body.data.compOffAvailable).toBe(0);
    expect(await CompOff.countDocuments({ employeeId: employee._id })).toBe(1);
  });

  it("compOffYear runs April to March on the India calendar", () => {
    expect(compOffYear(new Date("2027-03-31T12:00:00+05:30")).lapsesOn).toBe("2027-03-31");
    expect(compOffYear(new Date("2027-04-01T00:30:00+05:30")).lapsesOn).toBe("2028-03-31");
    expect(compOffYear(new Date("2026-12-11T10:00:00+05:30")).start.toISOString()).toBe("2026-03-31T18:30:00.000Z");
  });
});

describe("pay: comp-off is a paid day, short leave costs nothing", () => {
  const user = { _id: "u1", name: "Test", baseSalary: 31000 };
  const approved = (overrides) => ({ status: "approved", isHalfDay: false, isDoubleDeduction: false, ...overrides });

  it("a comp-off day is not absent and not deducted; a short leave neither", () => {
    const result = computeEmployeeMonth({
      user,
      leaves: [
        approved({ type: "comp_off", startDate: new Date(2026, 7, 11), endDate: new Date(2026, 7, 11) }),
        approved({ type: "short_leave", startDate: new Date(2026, 7, 12), endDate: new Date(2026, 7, 12), shortLeaveHours: 2 }),
      ],
      year: 2026,
      month: 8,
    });

    expect(result.absentDays).toBe(0);
    expect(result.unpaidLeave).toBe(0);
    expect(result.deduction).toBe(0);
    expect(result.compOffDays).toBe(1);
    expect(result.shortLeaves).toBe(1);
  });

  it("an unpaid day next to a comp-off is still deducted as before", () => {
    const result = computeEmployeeMonth({
      user,
      leaves: [
        approved({ type: "comp_off", startDate: new Date(2026, 7, 11), endDate: new Date(2026, 7, 11) }),
        approved({ type: "unpaid", startDate: new Date(2026, 7, 13), endDate: new Date(2026, 7, 14) }),
      ],
      year: 2026,
      month: 8,
    });

    expect(result.absentDays).toBe(2);
    expect(result.compOffDays).toBe(1);
    expect(result.unpaidLeave).toBe(2);
  });
});
