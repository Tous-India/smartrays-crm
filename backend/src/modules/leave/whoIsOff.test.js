import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import Leave from "./leave.model.js";
import User from "../user/user.model.js";
import { indiaDayKey, resolveRange } from "./whoIsOff.service.js";

// Who's on leave (client request, 21 Dec 2026): every member of staff sees who
// is off — approved leave only, never a reason, balance or pending request.

let app, employeeAgent, adminAgent, customerAgent;
let employee, onLeave, halfDay, shortLeave, pendingOne, rejectedOne, internalOne, inactiveOne, absentOne, deletedOne;
const PW = "Password123!";
const today = indiaDayKey(new Date());
const day = (offset) => {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};
// How the web stores a picked day: Indian midnight.
const at = (key) => new Date(`${key}T00:00:00+05:30`);

async function staff(name, extra = {}) {
  const email = `${name.toLowerCase().replace(/\W+/g, ".")}@test.local`;
  const user = await createUserDirectly({ name, email, password: PW, role: extra.role || "employee" });
  await User.updateOne({ _id: user._id }, { $set: { designation: "Technician", department: "Field", ...extra, role: extra.role || "employee" } });
  return { ...user.toObject(), email };
}

async function leave(user, fields) {
  return Leave.create({ employeeId: user._id, type: "paid", status: "approved", reason: "SECRET family matter", startDate: at(today), endDate: at(today), ...fields });
}

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
  await createUserDirectly({ name: "Admin", email: "admin@test.local", password: PW, role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@test.local", PW);
  employee = await staff("Viewer Employee");
  employeeAgent = await loginAsAgent(app, employee.email, PW);
  const customer = await staff("A Customer", { role: "customer" });
  customerAgent = await loginAsAgent(app, customer.email, PW).catch(() => null);
  onLeave = await staff("Asha Off", { photo: "https://img.test/asha.jpg" });
  halfDay = await staff("Bina Half");
  shortLeave = await staff("Chetan Short");
  pendingOne = await staff("Dev Pending");
  rejectedOne = await staff("Esha Rejected");
  internalOne = await staff("The Tous Support", { isInternal: true });
  inactiveOne = await staff("Farid Inactive", { isActive: false });
  absentOne = await staff("Gopal Absent");
  deletedOne = await staff("Hari Deleted");
});

afterEach(async () => {
  await Leave.deleteMany({});
});

afterAll(async () => {
  await stopTestDatabase();
});

const get = (agent, q = "") => agent.get(`/api/v1/leave/who-is-off${q}`);

describe("GET /leave/who-is-off", () => {
  it("a normal employee sees who is off today: name, photo, designation, days, full/half/short — nothing else", async () => {
    await leave(onLeave, { startDate: at(day(-1)), endDate: at(day(2)), longLeaveReason: "SECRET long reason" });
    await leave(halfDay, { isHalfDay: true });
    await leave(shortLeave, { type: "short_leave", shortLeaveFrom: "15:00", shortLeaveHours: 2 });

    const res = await get(employeeAgent).expect(200);
    const people = res.body.data.people;
    expect(people.map((p) => [p.name, p.from, p.to, p.kind])).toEqual([
      ["Asha Off", day(-1), day(2), "full"],
      ["Bina Half", today, today, "half"],
      ["Chetan Short", today, today, "short"],
    ]);
    expect(people[0]).toEqual({ userId: String(onLeave._id), name: "Asha Off", photo: "https://img.test/asha.jpg", designation: "Technician", department: "Field", from: day(-1), to: day(2), kind: "full" });
    const raw = JSON.stringify(res.body.data);
    for (const secret of ["SECRET", "reason", "balance", "paid", "status", "approvedBy", "shortLeaveFrom", "15:00", "email", "phone", "salary"]) expect(raw).not.toContain(secret);
  });

  it("pending and rejected leave never show", async () => {
    await leave(pendingOne, { status: "pending" });
    await leave(rejectedOne, { status: "rejected" });
    const res = await get(employeeAgent).expect(200);
    expect(res.body.data.people).toEqual([]);
  });

  it("an admin's 'unapproved absence' mark is not leave and never shows", async () => {
    await leave(absentOne, { type: "unapproved_absence", isDoubleDeduction: true });
    expect((await get(adminAgent).expect(200)).body.data.people).toEqual([]);
  });

  it("support logins, deactivated and deleted users are left out", async () => {
    await leave(internalOne, {});
    await leave(inactiveOne, {});
    await leave(deletedOne, {});
    await User.updateOne({ _id: deletedOne._id }, { $set: { isDeleted: true, deletedAt: new Date() } });
    await leave(onLeave, {});
    const res = await get(employeeAgent).expect(200);
    expect(res.body.data.people.map((p) => p.name)).toEqual(["Asha Off"]);
  });

  it("a range: this week / next 30 days, only overlapping leave", async () => {
    await leave(onLeave, { startDate: at(day(3)), endDate: at(day(4)) });
    await leave(halfDay, { startDate: at(day(40)), endDate: at(day(40)), isHalfDay: true });
    await leave(shortLeave, { type: "short_leave", startDate: at(day(-5)), endDate: at(day(-5)) });
    const res = await get(employeeAgent, `?from=${today}&to=${day(29)}`).expect(200);
    expect(res.body.data).toMatchObject({ from: today, to: day(29) });
    expect(res.body.data.people.map((p) => p.name)).toEqual(["Asha Off"]);
  });

  it("rejects bad or too long ranges", async () => {
    await get(employeeAgent, "?from=yesterday").expect(400);
    await get(employeeAgent, `?from=${day(2)}&to=${today}`).expect(400);
    await get(employeeAgent, `?from=${today}&to=${day(40)}`).expect(400);
    expect(resolveRange({}, new Date())).toEqual({ from: today, to: today });
  });

  it("needs a signed-in member of staff", async () => {
    await app && (await import("supertest")).default(app).get("/api/v1/leave/who-is-off").expect(401);
    if (customerAgent) await get(customerAgent).expect(403);
  });

  it("the full leave list keeps its own permission (an employee cannot list everyone's leave)", async () => {
    await leave(onLeave, {});
    const res = await employeeAgent.get("/api/v1/leave?scope=all");
    expect(res.status).toBe(403);
  });
});
