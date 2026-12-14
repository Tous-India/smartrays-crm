import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import Leave from "./leave.model.js";
import Attendance from "../attendance/attendance.model.js";
import { startOfDay } from "../attendance/attendance.service.js";
import { computeEmployeeMonth } from "../../services/salaryCalculation.service.js";

// The production server's clock is UTC (see attendanceDay.test.js). This file
// runs the app the same way.
vi.hoisted(() => {
  process.env.TZ = "UTC";
});

/**
 * Leave days are India calendar days (audit, 2026-12-14). The web app sends a
 * picked day as Indian midnight — 18:30 UTC the day BEFORE. On the UTC server
 * the approved leave's "on leave" attendance landed on that previous day, and
 * a leave on the 1st of a month fell into the previous month's payroll.
 */

let app;
let adminAgent;
let employeeAgent;
let employee;

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
  await createUserDirectly({ name: "Admin", email: "admin-iday@test.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin-iday@test.local", "AdminPass123!");
  employee = await createUserDirectly({ name: "Asha", email: "asha-iday@test.local", password: "Password123", role: "employee" });
  employeeAgent = await loginAsAgent(app, "asha-iday@test.local", "Password123");
});

afterEach(async () => {
  await Leave.deleteMany({});
  await Attendance.deleteMany({});
});

afterAll(async () => {
  await stopTestDatabase();
});

// What the web's DatePicker sends for a picked India day.
const indianMidnight = (day) => new Date(`${day}T00:00:00+05:30`).toISOString();

describe("leave days on a UTC server", () => {
  it("writes the approved leave's attendance on the India day that check-in uses", async () => {
    const requested = await employeeAgent.post("/api/v1/leave/request").send({
      startDate: indianMidnight("2027-01-12"),
      endDate: indianMidnight("2027-01-13"),
      type: "unpaid",
      reason: "Family function",
    });
    expect(requested.status).toBe(201);

    const approved = await adminAgent.patch(`/api/v1/leave/${requested.body.data._id}/approve`);
    expect(approved.status).toBe(200);

    const days = (await Attendance.find({ employeeId: employee._id }).sort({ date: 1 })).map((record) => record.date.toISOString());
    // The same `date` a check-in on those India days would be stored under.
    expect(days).toEqual([
      startOfDay(new Date("2027-01-12T06:00:00Z")).toISOString(),
      startOfDay(new Date("2027-01-13T06:00:00Z")).toISOString(),
    ]);
  });

  it("counts a leave on the 1st in that month's pay, not the previous month's", async () => {
    const requested = await employeeAgent.post("/api/v1/leave/request").send({
      startDate: indianMidnight("2027-02-01"),
      endDate: indianMidnight("2027-02-01"),
      type: "unpaid",
      reason: "Unwell",
    });
    expect(requested.status).toBe(201);

    const leaves = [{ ...(await Leave.findById(requested.body.data._id)).toObject(), status: "approved" }];
    const user = { _id: employee._id, name: "Asha", baseSalary: 28000 };

    expect(computeEmployeeMonth({ user, leaves, year: 2027, month: 2 }).absentDays).toBe(1);
    expect(computeEmployeeMonth({ user, leaves, year: 2027, month: 1 }).absentDays).toBe(0);
  });
});
