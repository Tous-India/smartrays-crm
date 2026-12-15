import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";

/**
 * A support login is not staff (owner, 15 Dec 2026): an `isInternal` account
 * signs in with its role's full access and appears in no staff list, count,
 * picker, attendance, payroll or live map.
 */
let app;
let User;
let Attendance;
let internal;
let staff;
let manager;
let adminAgent;
let supportAgent;

const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const names = (response) => response.body.data.map((person) => person.name);

beforeAll(async () => {
  await startTestDatabase();
  app = (await import("../../../tests/helpers/testApp.js").then((m) => m.getTestApp()));
  ({ default: User } = await import("./user.model.js"));
  ({ default: Attendance } = await import("../attendance/attendance.model.js"));
  const { createUser } = await import("./user.service.js");
  const { createUserDirectly, loginAsAgent: loginAs } = await import("../../../tests/helpers/authHelpers.js");

  await createUserDirectly({ name: "Owner Admin", email: "owner@test.local", password: "Password123", role: "admin" });
  manager = await createUserDirectly({ name: "Manager One", email: "manager@test.local", password: "Password123", role: "manager" });
  staff = await createUserDirectly({ name: "Field Person", email: "field@test.local", password: "Password123", role: "employee", managerId: manager._id });
  internal = await createUser({ name: "Support Login", email: "support@test.local", password: "Password123", role: "admin", designation: "Support", isInternal: true });

  // Everything that would put an ordinary person in payroll and on the map.
  await User.updateMany({ _id: { $in: [internal._id, staff._id] } }, { $set: { baseSalary: 30000 } });
  const start = new Date();
  for (const person of [internal, staff]) {
    await Attendance.create({ employeeId: person._id, date: new Date(new Date().setUTCHours(0, 0, 0, 0)), checkIn: { time: start } });
  }

  adminAgent = await loginAs(app, "owner@test.local", "Password123");
  supportAgent = await loginAs(app, "support@test.local", "Password123");
});

afterAll(async () => {
  await stopTestDatabase();
});

describe("internal support account", () => {
  it("is marked internal by createUser and never through the API", async () => {
    expect(internal.isInternal).toBe(true);

    const created = await adminAgent
      .post("/api/v1/auth/register")
      .send({ name: "Not Internal", email: "plain@test.local", password: "Password123", role: "employee", isInternal: true });
    expect(created.status).toBe(201);
    expect((await User.findById(created.body.data._id)).isInternal).toBe(false);

    await adminAgent.patch(`/api/v1/users/${staff._id}`).send({ isInternal: true });
    expect((await User.findById(staff._id)).isInternal).toBe(false);
  });

  it("has full admin access", async () => {
    for (const path of ["/users", "/leads", "/customers", "/payments", "/users/deleted", `/attendance/day?date=${today}`, "/payroll/periods"]) {
      expect((await supportAgent.get(`/api/v1${path}`)).status, path).toBe(200);
    }
  });

  it.each([
    ["the people picker (reporting manager, who goes, owners)", "/users/dropdown"],
    ["the users list used by team, attendance and leave screens", "/users"],
    ["the service and site-visit picker", "/services/assignees"],
    ["the complaint picker", "/complaints/assignees"],
    ["the AMC staff picker", "/amc/cleaning-staff"],
  ])("is not in %s", async (_what, path) => {
    const response = await adminAgent.get(`/api/v1${path}`);
    expect(response.status).toBe(200);
    expect(names(response)).toContain("Field Person");
    expect(names(response)).not.toContain("Support Login");
  });

  it("shows on the Users page only when an admin asks for it", async () => {
    expect(names(await adminAgent.get("/api/v1/users?includeInternal=true"))).toContain("Support Login");

    const { loginAsAgent: loginAs } = await import("../../../tests/helpers/authHelpers.js");
    await User.updateOne({ _id: manager._id }, { $set: { permissions: { users: { view_all: true } } } });
    const managerAgent = await loginAs(app, "manager@test.local", "Password123");
    const asManager = await managerAgent.get("/api/v1/users?includeInternal=true");
    expect(names(asManager)).toContain("Field Person");
    expect(names(asManager)).not.toContain("Support Login");
  });

  it("cannot be chosen as a reporting manager", async () => {
    const response = await adminAgent.patch(`/api/v1/users/${staff._id}/manager`).send({ managerId: String(internal._id) });
    expect(response.status).toBe(400);
  });

  it("is in neither the attendance day nor the live map", async () => {
    const day = await adminAgent.get(`/api/v1/attendance/day?date=${today}`);
    expect(JSON.stringify(day.body.data)).toContain("Field Person");
    expect(JSON.stringify(day.body.data)).not.toContain("Support Login");

    const live = await adminAgent.get("/api/v1/location/live");
    expect(live.status).toBe(200);
    expect(live.body.data.openShiftCount).toBe(1);
    expect(JSON.stringify(live.body.data)).not.toContain("Support Login");

    const status = await adminAgent.get("/api/v1/location/live-status");
    expect(JSON.stringify(status.body.data)).not.toContain("Support Login");

    const consents = await adminAgent.get("/api/v1/location/consent");
    expect(JSON.stringify(consents.body.data)).not.toContain("Support Login");
  });

  it("is in no payroll run, payroll review or monthly sheet", async () => {
    const now = new Date();
    const [month, year] = [now.getUTCMonth() + 1, now.getUTCFullYear()];

    const sheet = await adminAgent.get(`/api/v1/payroll/monthly-report?month=${month}&year=${year}`);
    expect(sheet.status).toBe(200);
    expect(JSON.stringify(sheet.body.data)).toContain("Field Person");
    expect(JSON.stringify(sheet.body.data)).not.toContain("Support Login");

    const run = await adminAgent.post(`/api/v1/payroll/run?month=${month}&year=${year}`);
    expect(run.status).toBeLessThan(300);
    const { default: Payroll } = await import("../payroll/payroll.model.js");
    expect(await Payroll.countDocuments({ employeeId: staff._id })).toBe(1);
    expect(await Payroll.countDocuments({ employeeId: internal._id })).toBe(0);

    const review = await adminAgent.get(`/api/v1/payroll/period/review?month=${month}&year=${year}`);
    expect(review.status).toBe(200);
    expect(JSON.stringify(review.body.data)).not.toContain("Support Login");
  });
});
