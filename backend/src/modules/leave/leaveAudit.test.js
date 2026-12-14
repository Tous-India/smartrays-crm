import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import Leave from "./leave.model.js";
import Attendance from "../attendance/attendance.model.js";
import User from "../user/user.model.js";

/**
 * Team & HR audit, 2026-12-14: how the existing leave rules are APPLIED.
 * No rule changes here — only places where the app let someone do what the
 * rules then refuse, or let a rule be bypassed.
 */

let app;
let adminAgent;
let employeeAgent;
let managerAgent;
let employee;
let manager;

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
  await createUserDirectly({ name: "Admin", email: "admin-audit@test.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin-audit@test.local", "AdminPass123!");
  // Registered by the admin, so each carries its role's permissions (a
  // manager's leave.approve grant included).
  const register = async (body) => (await adminAgent.post("/api/v1/auth/register").send({ password: "Password123", ...body })).body.data;
  manager = await register({ name: "Mona Manager", email: "mona-audit@test.local", role: "manager" });
  managerAgent = await loginAsAgent(app, "mona-audit@test.local", "Password123");
  employee = await register({ name: "Ravi", email: "ravi-audit@test.local", role: "employee", managerId: manager._id });
  employeeAgent = await loginAsAgent(app, "ravi-audit@test.local", "Password123");
});

afterEach(async () => {
  await Leave.deleteMany({});
  await Attendance.deleteMany({});
  await User.updateOne({ _id: manager._id }, { $set: { managerId: null } });
});

afterAll(async () => {
  await stopTestDatabase();
});

describe("a paid request longer than one day", () => {
  it("is refused when it is asked for, not left pending where it can never be approved", async () => {
    const response = await employeeAgent
      .post("/api/v1/leave/request")
      .send({ startDate: "2027-03-08", endDate: "2027-03-09", type: "paid", reason: "Family function" });

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/Paid leave is one day.*choose Unpaid/i);
    expect(await Leave.countDocuments({})).toBe(0);
  });

  it("still accepts one paid day, a paid half day, and a long unpaid leave", async () => {
    const one = await employeeAgent.post("/api/v1/leave/request").send({ startDate: "2027-03-08", endDate: "2027-03-08", type: "paid", reason: "Bank" });
    const half = await employeeAgent
      .post("/api/v1/leave/request")
      .send({ startDate: "2027-03-15", endDate: "2027-03-15", type: "paid", isHalfDay: true, reason: "Doctor" });
    const long = await employeeAgent.post("/api/v1/leave/request").send({ startDate: "2027-03-22", endDate: "2027-03-24", type: "unpaid", reason: "Trip" });

    expect([one.status, half.status, long.status]).toEqual([201, 201, 201]);
  });
});

describe("the approval preview", () => {
  it("says when a pending paid day can no longer be approved because the month's paid day is used", async () => {
    const first = await employeeAgent.post("/api/v1/leave/request").send({ startDate: "2027-03-08", endDate: "2027-03-08", type: "paid", reason: "Bank" });
    const second = await employeeAgent.post("/api/v1/leave/request").send({ startDate: "2027-03-10", endDate: "2027-03-10", type: "paid", reason: "Doctor" });
    expect((await adminAgent.patch(`/api/v1/leave/${first.body.data._id}/approve`)).status).toBe(200);

    const preview = await adminAgent.get(`/api/v1/leave/${second.body.data._id}/approval-preview`);

    expect(preview.status).toBe(200);
    expect(preview.body.data.willBePaid).toBe(false);
    expect(preview.body.data.blockedReason).toMatch(/already used their one paid leave/i);
    // ...which is exactly what approving it answers.
    expect((await adminAgent.patch(`/api/v1/leave/${second.body.data._id}/approve`)).status).toBe(409);
  });

  it("has no blockedReason for a paid day that can be approved", async () => {
    const one = await employeeAgent.post("/api/v1/leave/request").send({ startDate: "2027-03-08", endDate: "2027-03-08", type: "paid", reason: "Bank" });

    const preview = await adminAgent.get(`/api/v1/leave/${one.body.data._id}/approval-preview`);

    expect(preview.body.data).toMatchObject({ willBePaid: true });
    expect(preview.body.data.blockedReason).toBeUndefined();
  });
});

describe("a manager's own leave", () => {
  it("cannot be approved by that manager, even if they were set as their own manager", async () => {
    // Older data, or a direct database edit: the guard must not depend on the
    // user screen refusing it.
    await User.updateOne({ _id: manager._id }, { $set: { managerId: manager._id } });
    const requested = await managerAgent.post("/api/v1/leave/request").send({ startDate: "2027-03-08", endDate: "2027-03-08", type: "unpaid", reason: "Personal" });
    expect(requested.status).toBe(201);

    const approve = await managerAgent.patch(`/api/v1/leave/${requested.body.data._id}/approve`);
    expect(approve.status).toBe(403);
    expect((await Leave.findById(requested.body.data._id)).status).toBe("pending");

    // The admin still can.
    expect((await adminAgent.patch(`/api/v1/leave/${requested.body.data._id}/approve`)).status).toBe(200);
  });

  it("still lets the manager approve their direct report's leave", async () => {
    const requested = await employeeAgent.post("/api/v1/leave/request").send({ startDate: "2027-03-08", endDate: "2027-03-08", type: "unpaid", reason: "Personal" });

    expect((await managerAgent.patch(`/api/v1/leave/${requested.body.data._id}/approve`)).status).toBe(200);
  });
});

describe("reporting manager", () => {
  it("cannot be the person themselves", async () => {
    const update = await adminAgent.patch(`/api/v1/users/${manager._id}`).send({ managerId: String(manager._id) });

    expect(update.status).toBe(400);
    expect(update.body.message).toMatch(/own reporting manager/i);
    expect((await User.findById(manager._id)).managerId).toBeNull();
  });
});
