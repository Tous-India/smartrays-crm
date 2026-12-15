import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";

// Safe automatic retry (owner's brief, 2026-12-08): the phone gives each
// claim, leave request, check-in/out and job photo a unique ID in the
// `Idempotency-Key` header. The same ID twice returns the first result; no
// second record is created. A request without the header is unchanged.

const uploadExpenseReceipt = vi.fn(async () => ({ publicId: `smartrays/expenses/fake-${Math.random()}` }));
const uploadAttendancePhoto = vi.fn(async () => ({ secureUrl: "https://fake.test/p.jpg", publicId: "p" }));
vi.mock("../../services/cloudinary.service.js", () => ({
  signedAttendancePhotoUrl: vi.fn((id) => (id ? `https://signed.test/${id}` : null)),
  signedComplaintPhotoUrl: vi.fn((id) => (id ? `https://signed.test/${id}` : null)),
  signedVisitPhotoUrl: vi.fn((id) => (id ? `https://signed.test/${id}` : null)),
  signedExpenseReceiptUrl: vi.fn((id) => (id ? `https://signed.test/${id}` : null)),
  uploadExpenseReceipt: (...args) => uploadExpenseReceipt(...args),
  uploadTicketAttachment: vi.fn(async () => "https://fake.test/a.pdf"),
  uploadComplaintPhoto: vi.fn(async () => ({ publicId: "c" })),
  uploadVisitPhoto: vi.fn(async () => ({ publicId: "v" })),
  uploadAttendancePhoto: (...args) => uploadAttendancePhoto(...args),
  deleteCloudinaryAsset: vi.fn(async () => ({ result: "ok" })),
}));
vi.mock("../../services/googleMaps.service.js", () => ({ getDistanceKm: vi.fn(async () => 5) }));

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 1)]);
const TEST_PHOTO = `data:image/jpeg;base64,${JPEG.toString("base64")}`;

let app;
let Leave, Expense, Attendance, IdempotencyRecord;
let employeeAgent, otherAgent, adminAgent;
let employee;

function isoDate(daysFromNow) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  return date.toISOString().slice(0, 10);
}

const leaveBody = (days = 3) => ({ startDate: isoDate(days), endDate: isoDate(days), type: "unpaid", reason: "Family" });

function claim(agent, key) {
  const fields = { date: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }), amount: "350", category: "fuel_travel", paymentMode: "cash" };
  let request = agent.post("/api/v1/expenses/claims");
  if (key) request = request.set("Idempotency-Key", key);
  for (const [name, value] of Object.entries(fields)) request = request.field(name, value);
  return request.attach("receipt", JPEG, { filename: "receipt.jpg", contentType: "image/jpeg" });
}

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
  ({ default: Leave } = await import("../leave/leave.model.js"));
  ({ default: Expense } = await import("../expense/expense.model.js"));
  ({ default: Attendance } = await import("../attendance/attendance.model.js"));
  ({ default: IdempotencyRecord } = await import("./idempotencyRecord.model.js"));

  await createUserDirectly({ name: "Owner", email: "admin@test.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@test.local", "AdminPass123!");
  const register = async (payload) =>
    (await adminAgent.post("/api/v1/auth/register").send({ password: "Password123", ...payload }).expect(201)).body.data;
  const manager = await register({ name: "Manager", email: "manager@test.local", role: "manager" });
  employee = await register({ name: "Field Tech", email: "tech@test.local", role: "employee", managerId: manager._id });
  await register({ name: "Other Tech", email: "tech2@test.local", role: "employee", managerId: manager._id });
  employeeAgent = await loginAsAgent(app, "tech@test.local", "Password123");
  otherAgent = await loginAsAgent(app, "tech2@test.local", "Password123");
});

afterEach(async () => {
  await Promise.all([Leave.deleteMany({}), Expense.deleteMany({}), Attendance.deleteMany({}), IdempotencyRecord.deleteMany({})]);
  uploadExpenseReceipt.mockClear();
  uploadAttendancePhoto.mockClear();
});

afterAll(async () => {
  await stopTestDatabase();
});

describe("the same Idempotency-Key twice", () => {
  it("leave: the second request returns the first result and creates nothing", async () => {
    const first = await employeeAgent.post("/api/v1/leave/request").set("Idempotency-Key", "leave-key-0001").send(leaveBody());
    const second = await employeeAgent.post("/api/v1/leave/request").set("Idempotency-Key", "leave-key-0001").send(leaveBody());

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body).toEqual(first.body);
    expect(await Leave.countDocuments({})).toBe(1);
  });

  it("expense claim: one record and one receipt upload", async () => {
    const first = await claim(employeeAgent, "claim-key-0001");
    const second = await claim(employeeAgent, "claim-key-0001");

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body.data._id).toBe(first.body.data._id);
    expect(await Expense.countDocuments({})).toBe(1);
    expect(uploadExpenseReceipt).toHaveBeenCalledTimes(1);
  });

  it("check-in: the repeat gets the first check-in back, not 'already checked in'", async () => {
    const send = () =>
      employeeAgent
        .post("/api/v1/attendance/check-in")
        .set("Idempotency-Key", "checkin-key-0001")
        .send({ coords: { lat: 12.9716, lng: 77.5946 }, photo: TEST_PHOTO });
    const first = await send();
    const second = await send();

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body.data._id).toBe(first.body.data._id);
    expect(await Attendance.countDocuments({})).toBe(1);
    expect(uploadAttendancePhoto).toHaveBeenCalledTimes(1);
  });
});

describe("what is not a repeat", () => {
  it("a new key is a new request", async () => {
    await employeeAgent.post("/api/v1/leave/request").set("Idempotency-Key", "leave-key-a001").send(leaveBody(3)).expect(201);
    await employeeAgent.post("/api/v1/leave/request").set("Idempotency-Key", "leave-key-b001").send(leaveBody(5)).expect(201);

    expect(await Leave.countDocuments({})).toBe(2);
  });

  it("the same key from another person is that person's own request", async () => {
    await employeeAgent.post("/api/v1/leave/request").set("Idempotency-Key", "shared-key-0001").send(leaveBody()).expect(201);
    await otherAgent.post("/api/v1/leave/request").set("Idempotency-Key", "shared-key-0001").send(leaveBody()).expect(201);

    expect(await Leave.countDocuments({})).toBe(2);
  });

  it("a refused request is not remembered: the same key can try again", async () => {
    const refused = await employeeAgent.post("/api/v1/leave/request").set("Idempotency-Key", "retry-key-0001").send({ reason: "no dates" });
    expect(refused.status).toBe(400);

    await employeeAgent.post("/api/v1/leave/request").set("Idempotency-Key", "retry-key-0001").send(leaveBody()).expect(201);
    expect(await Leave.countDocuments({})).toBe(1);
  });

  it("without the header nothing changes: a second check-in is still refused", async () => {
    const send = () => employeeAgent.post("/api/v1/attendance/check-in").send({ coords: { lat: 12.9716, lng: 77.5946 }, photo: TEST_PHOTO });
    expect((await send()).status).toBe(201);
    expect((await send()).status).toBe(409);
  });
});

describe("edge cases", () => {
  it("while the first is still running, a repeat is told to wait (409, retryable) and creates nothing", async () => {
    await IdempotencyRecord.create({ userId: employee._id, key: "busy-key-0001", method: "POST", path: "/api/v1/leave/request", state: "in_progress" });

    const response = await employeeAgent.post("/api/v1/leave/request").set("Idempotency-Key", "busy-key-0001").send(leaveBody());

    expect(response.status).toBe(409);
    expect(response.body.code).toBe("IDEMPOTENCY_IN_PROGRESS");
    expect(await Leave.countDocuments({})).toBe(0);
  });

  it("a first attempt that died long ago is taken over", async () => {
    await IdempotencyRecord.create({
      userId: employee._id,
      key: "stale-key-0001",
      method: "POST",
      path: "/api/v1/leave/request",
      state: "in_progress",
      startedAt: new Date(Date.now() - 10 * 60 * 1000),
    });

    await employeeAgent.post("/api/v1/leave/request").set("Idempotency-Key", "stale-key-0001").send(leaveBody()).expect(201);
    expect(await Leave.countDocuments({})).toBe(1);
  });

  it("the same key on a different endpoint is refused (422)", async () => {
    await employeeAgent.post("/api/v1/leave/request").set("Idempotency-Key", "reuse-key-0001").send(leaveBody()).expect(201);
    const response = await claim(employeeAgent, "reuse-key-0001");

    expect(response.status).toBe(422);
    expect(await Expense.countDocuments({})).toBe(0);
  });

  it("a malformed key is refused (400)", async () => {
    const response = await employeeAgent.post("/api/v1/leave/request").set("Idempotency-Key", "x").send(leaveBody());
    expect(response.status).toBe(400);
    expect(await Leave.countDocuments({})).toBe(0);
  });
});

describe("every endpoint the field app retries is covered", () => {
  const someId = "64b000000000000000000001";
  const covered = [
    ["post", "/api/v1/attendance/check-in"],
    ["post", "/api/v1/attendance/check-out"],
    ["post", "/api/v1/leave/request"],
    ["post", "/api/v1/expenses/claims"],
    ["post", `/api/v1/complaints/${someId}/photos`],
    ["patch", `/api/v1/complaints/${someId}/status`],
    ["post", `/api/v1/visits/${someId}/arrive`],
    ["post", `/api/v1/visits/${someId}/photos`],
    ["post", `/api/v1/visits/${someId}/complete`],
  ];

  it.each(covered)("%s %s replays a finished result", async (method, path) => {
    await IdempotencyRecord.create({
      userId: employee._id,
      key: "replay-key-0001",
      method: method.toUpperCase(),
      path,
      state: "done",
      statusCode: 201,
      body: { success: true, marker: "first result" },
    });

    const response = await employeeAgent[method](path).set("Idempotency-Key", "replay-key-0001").send({});

    expect(response.status).toBe(201);
    expect(response.body.marker).toBe("first result");
  });
});

// Audit 15 Dec 2026: the app sends a key with a new lead and with a logged
// call, and retries a logged call by itself on a weak connection. The server
// must treat the repeat as the same request, or the call is logged twice.
describe("leads: a new lead and a logged call", () => {
  let Lead;
  beforeAll(async () => {
    ({ default: Lead } = await import("../lead/lead.model.js"));
  });
  afterEach(async () => {
    await Lead.deleteMany({});
  });

  it("POST /leads twice with the same key: one lead, the first answer back", async () => {
    const body = { name: "Retry Test Lead", phone: "9810000099", clientType: "residential" };
    const first = await adminAgent.post("/api/v1/leads").set("Idempotency-Key", "lead-key-0001").send(body);
    const second = await adminAgent.post("/api/v1/leads").set("Idempotency-Key", "lead-key-0001").send(body);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body.data._id).toBe(first.body.data._id);
    expect(await Lead.countDocuments({ name: "Retry Test Lead" })).toBe(1);
  });

  it("POST /leads/:id/calls twice with the same key: the call is logged once", async () => {
    const lead = (await adminAgent.post("/api/v1/leads").send({ name: "Call Test Lead", phone: "9810000098", clientType: "residential" }).expect(201)).body.data;
    const call = { calledAt: new Date().toISOString(), outcome: "connected", notes: "Asked for a quote" };

    const first = await adminAgent.post(`/api/v1/leads/${lead._id}/calls`).set("Idempotency-Key", "call-key-0001").send(call);
    const second = await adminAgent.post(`/api/v1/leads/${lead._id}/calls`).set("Idempotency-Key", "call-key-0001").send(call);

    expect(first.status).toBeLessThan(300);
    expect(second.status).toBe(first.status);
    const history = (await adminAgent.get(`/api/v1/leads/${lead._id}/calls`).expect(200)).body.data;
    expect(history).toHaveLength(1);
  });

  it("without the header a new lead is created each time (the website sends none)", async () => {
    await adminAgent.post("/api/v1/leads").send({ name: "Web Lead", phone: "9810000097", clientType: "residential" }).expect(201);
    await adminAgent.post("/api/v1/leads").send({ name: "Web Lead", phone: "9810000096", clientType: "residential" }).expect(201);
    expect(await Lead.countDocuments({ name: "Web Lead" })).toBe(2);
  });
});
