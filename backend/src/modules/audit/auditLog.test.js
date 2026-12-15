import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import AuditLog from "./auditLog.model.js";
import { diffFields } from "./audit.service.js";
import Lead from "../lead/lead.model.js";
import Customer from "../customer/customer.model.js";
import Project from "../project/project.model.js";
import Payment from "../payment/payment.model.js";
import User from "../user/user.model.js";

/**
 * Audit log (14 Dec 2026). On 10 Dec every production lead was bulk-deleted
 * and nothing recorded who did it. Every create / edit / delete / restore /
 * bulk delete of a lead, customer, project, payment or user now leaves an
 * AuditLog row (who, their role, what, when, which fields changed), and only
 * the admin can read them.
 */

const FULL_LEADS = { leads: { view: true, create: true, edit: true, delete: true } };

let app;
let admin, manager;
let adminAgent, managerAgent;

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();

  admin = await createUserDirectly({ name: "Admin Asha", email: "al-admin@test.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "al-admin@test.local", "AdminPass123!");

  manager = await createUserDirectly({
    name: "Manager Mohan",
    email: "al-manager@test.local",
    password: "Password123",
    role: "manager",
    permissions: { ...FULL_LEADS, customers: { view: true, create: true, edit: true, delete: true } },
  });
  managerAgent = await loginAsAgent(app, "al-manager@test.local", "Password123");
});

afterEach(async () => {
  vi.restoreAllMocks();
  await AuditLog.deleteMany({});
  await Lead.deleteMany({});
  await Customer.collection.deleteMany({});
  await Project.deleteMany({});
  await Payment.collection.deleteMany({});
});

afterAll(async () => {
  await stopTestDatabase();
});

const LEAD_BODY = {
  name: "Ravi Kumar",
  phone: "9000000011",
  companyName: "Ravi Traders",
  source: "Website",
  clientType: "residential",
};

async function entries(filter = {}) {
  return AuditLog.find(filter).sort({ createdAt: 1, _id: 1 }).lean();
}

describe("diffFields", () => {
  it("lists changed scalar fields with before and after, skips unchanged ones", () => {
    const changes = diffFields(
      { name: "A", phone: "1", budget: 10, followUpDate: new Date("2026-12-01") },
      { name: "B", phone: "1", budget: 20, followUpDate: new Date("2026-12-02") },
      ["name", "phone", "budget", "followUpDate"]
    );

    expect(changes).toEqual([
      { field: "name", before: "A", after: "B" },
      { field: "budget", before: 10, after: 20 },
      { field: "followUpDate", before: "2026-12-01T00:00:00.000Z", after: "2026-12-02T00:00:00.000Z" },
    ]);
  });

  it("never keeps the values of password, hash, token, secret or credential fields", () => {
    const changes = diffFields(
      { passwordHash: "old-hash", resetToken: "t1", apiSecret: "s1", credentials: "c1" },
      { passwordHash: "new-hash", resetToken: "t2", apiSecret: "s2", credentials: "c2" },
      ["passwordHash", "resetToken", "apiSecret", "credentials"]
    );

    expect(changes).toEqual([
      { field: "passwordHash" },
      { field: "resetToken" },
      { field: "apiSecret" },
      { field: "credentials" },
    ]);
  });

  it("names a changed object or list field without storing its value", () => {
    const changes = diffFields({ gst: { mode: "split" } }, { gst: { mode: "flat" } }, ["gst"]);

    expect(changes).toEqual([{ field: "gst" }]);
  });
});

describe("leads", () => {
  it("records create, edit (with before/after), delete and restore — with actor name and role", async () => {
    const created = await managerAgent.post("/api/v1/leads").send(LEAD_BODY).expect(201);
    const id = created.body.data._id;

    await managerAgent.patch(`/api/v1/leads/${id}`).send({ name: "Ravi K", phone: "9000000011" }).expect(200);
    await managerAgent.delete(`/api/v1/leads/${id}`).expect(200);
    await adminAgent.post(`/api/v1/leads/${id}/restore`).expect(200);

    const rows = await entries({ entityId: id });
    expect(rows.map((r) => r.action)).toEqual(["created", "updated", "deleted", "restored"]);
    expect(rows.every((r) => r.entityType === "lead")).toBe(true);

    expect(rows[0]).toMatchObject({ actorName: "Manager Mohan", actorRole: "manager", entityLabel: "Ravi Kumar (Ravi Traders)" });
    expect(String(rows[0].actorId)).toBe(String(manager._id));
    expect(rows[1].changes).toEqual([{ field: "name", before: "Ravi Kumar", after: "Ravi K" }]);
    expect(rows[2].actorName).toBe("Manager Mohan");
    expect(rows[3]).toMatchObject({ actorName: "Admin Asha", actorRole: "admin" });
    expect(rows[0].createdAt).toBeInstanceOf(Date);
  });

  it("records status changes and the hot flag as edits", async () => {
    const created = await managerAgent.post("/api/v1/leads").send(LEAD_BODY).expect(201);
    const id = created.body.data._id;

    await managerAgent.patch(`/api/v1/leads/${id}/status`).send({ status: "contacted" }).expect(200);
    await managerAgent.patch(`/api/v1/leads/${id}/hot`).expect(200);

    const updates = await entries({ entityId: id, action: "updated" });
    expect(updates.map((r) => r.changes.map((c) => c.field))).toEqual([["status"], ["isHot"]]);
    expect(updates[0].changes[0]).toMatchObject({ before: "new", after: "contacted" });
  });

  it("records one bulk_deleted row per lead the admin bulk-deleted", async () => {
    const a = await Lead.create({ ...LEAD_BODY, ownerId: admin._id });
    const b = await Lead.create({ ...LEAD_BODY, name: "Second", phone: "9000000012", ownerId: admin._id });

    await adminAgent
      .post("/api/v1/leads/bulk-delete")
      .send({ ids: [String(a._id), String(b._id)], confirmCount: 2 })
      .expect(200);

    const rows = await entries({ action: "bulk_deleted" });
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => String(r.entityId)).sort()).toEqual([String(a._id), String(b._id)].sort());
    expect(rows.map((r) => r.entityLabel).sort()).toEqual(["Ravi Kumar (Ravi Traders)", "Second (Ravi Traders)"]);
    expect(rows.every((r) => r.actorName === "Admin Asha")).toBe(true);
  });

  it("a failure to write the audit row never fails the user's action", async () => {
    vi.spyOn(AuditLog, "create").mockRejectedValue(new Error("mongodb://user:secret@host/db is down"));
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});

    const created = await managerAgent.post("/api/v1/leads").send(LEAD_BODY);

    expect(created.status).toBe(201);
    expect(await Lead.countDocuments({})).toBe(1);
    const logged = errors.mock.calls.flat().join(" ");
    expect(logged).not.toContain("secret");
  });

  it("stores the request's user agent", async () => {
    const created = await managerAgent.post("/api/v1/leads").set("User-Agent", "AuditTest/1.0").send(LEAD_BODY).expect(201);

    const [row] = await entries({ entityId: created.body.data._id });
    expect(row.userAgent).toBe("AuditTest/1.0");
  });
});

describe("customers", () => {
  it("records create, edit, delete, restore and bulk delete", async () => {
    const created = await adminAgent.post("/api/v1/customers").send({ companyName: "Sun Mills", projectManagerId: String(admin._id) }).expect(201);
    const id = created.body.data._id;

    await adminAgent.patch(`/api/v1/customers/${id}`).send({ notes: "Roof is flat" }).expect(200);
    await adminAgent.delete(`/api/v1/customers/${id}`).expect(200);
    await adminAgent.post(`/api/v1/customers/${id}/restore`).expect(200);
    await adminAgent.post("/api/v1/customers/bulk").send({ ids: [id], action: "delete", confirmCount: 1 }).expect(200);

    const rows = await entries({ entityId: id });
    expect(rows.map((r) => r.action)).toEqual(["created", "updated", "deleted", "restored", "bulk_deleted"]);
    expect(rows.every((r) => r.entityType === "customer" && r.entityLabel === "Sun Mills")).toBe(true);
    expect(rows[1].changes).toEqual([{ field: "notes", before: null, after: "Roof is flat" }]);
  });
});

describe("projects", () => {
  it("records create and edit", async () => {
    const customer = await Customer.create({ companyName: "Proj Co", ownerId: admin._id, projectManagerId: admin._id });

    const created = await adminAgent
      .post("/api/v1/projects")
      .send({ customerId: String(customer._id), name: "5 kW rooftop", baseAmount: 250000, projectManagerId: String(admin._id) })
      .expect(201);
    const id = created.body.data._id || created.body.data.project?._id;

    await adminAgent.patch(`/api/v1/projects/${id}`).send({ status: "paused" }).expect(200);

    const rows = await entries({ entityType: "project" });
    expect(rows.map((r) => r.action)).toEqual(["created", "updated"]);
    expect(rows[0].entityLabel).toBe("5 kW rooftop");
    expect(rows[1].changes).toEqual([{ field: "status", before: "active", after: "paused" }]);
  });
});

describe("payments", () => {
  it("records create, edit, delete and restore", async () => {
    const customer = await Customer.create({ companyName: "Pay Co", ownerId: admin._id, projectManagerId: admin._id });

    const created = await adminAgent
      .post("/api/v1/payments")
      .send({ paymentMode: "cash", customerId: String(customer._id), date: "2026-12-01", amount: 5000 })
      .expect(201);
    const id = created.body.data._id;

    await adminAgent.patch(`/api/v1/payments/${id}`).send({ amount: 6000, reason: "Typo" }).expect(200);
    await adminAgent.delete(`/api/v1/payments/${id}`).send({ reason: "Duplicate" }).expect(200);
    await adminAgent.post(`/api/v1/payments/${id}/restore`).expect(200);

    const rows = await entries({ entityId: id });
    expect(rows.map((r) => r.action)).toEqual(["created", "updated", "deleted", "restored"]);
    expect(rows.every((r) => r.entityType === "payment")).toBe(true);
    expect(rows[0].entityLabel).toContain("Pay Co");
    expect(rows[1].changes).toEqual([{ field: "amount", before: 5000, after: 6000 }]);
  });
});

describe("users", () => {
  it("records create, edit, deactivate, password reset (no values), delete and restore — never a password", async () => {
    const created = await adminAgent
      .post("/api/v1/auth/register")
      .send({ name: "New Nina", email: "nina@test.local", password: "Password123", role: "employee" })
      .expect(201);
    const id = created.body.data._id;

    await adminAgent.patch(`/api/v1/users/${id}`).send({ name: "Nina N" }).expect(200);
    await adminAgent.patch(`/api/v1/users/${id}/reset-password`).send({ newPassword: "Another123!" }).expect(200);
    await adminAgent.patch(`/api/v1/users/${id}/deactivate`).send({}).expect(200);
    await adminAgent.delete(`/api/v1/users/${id}`).send({ reason: "Left" }).expect(200);
    await adminAgent.post(`/api/v1/users/${id}/restore`).expect(200);

    const rows = await entries({ entityId: id });
    expect(rows.map((r) => r.action)).toEqual(["created", "updated", "updated", "updated", "deleted", "restored"]);
    expect(rows[0]).toMatchObject({ entityType: "user", entityLabel: "New Nina (employee)" });
    expect(rows[1].changes).toEqual([{ field: "name", before: "New Nina", after: "Nina N" }]);
    expect(rows[2].changes).toEqual([{ field: "password" }]);
    expect(rows[3].changes).toEqual([{ field: "isActive", before: true, after: false }]);

    const raw = JSON.stringify(await AuditLog.find({}).lean());
    expect(raw).not.toContain("Password123");
    expect(raw).not.toContain("Another123!");
    const stored = await User.findById(id).select("+passwordHash").lean();
    expect(raw).not.toContain(stored.passwordHash);
  });
});

describe("GET /audit-log", () => {
  async function seed() {
    const lead = await managerAgent.post("/api/v1/leads").send(LEAD_BODY).expect(201);
    await managerAgent.delete(`/api/v1/leads/${lead.body.data._id}`).expect(200);
    await adminAgent.post("/api/v1/customers").send({ companyName: "Filter Co", projectManagerId: String(admin._id) }).expect(201);
    return lead.body.data._id;
  }

  it("is admin only (403 for a manager, 401 without a session)", async () => {
    await managerAgent.get("/api/v1/audit-log").expect(403);
    const { default: request } = await import("supertest");
    await request(app).get("/api/v1/audit-log").expect(401);
  });

  it("lists newest first with pagination", async () => {
    await seed();

    const res = await adminAgent.get("/api/v1/audit-log?limit=2&page=1").expect(200);
    expect(res.body.data.total).toBe(3);
    expect(res.body.data.items).toHaveLength(2);
    expect(res.body.data.items[0]).toMatchObject({ entityType: "customer", action: "created" });

    const page2 = await adminAgent.get("/api/v1/audit-log?limit=2&page=2").expect(200);
    expect(page2.body.data.items).toHaveLength(1);
    expect(page2.body.data.items[0]).toMatchObject({ entityType: "lead", action: "created" });
  });

  it("filters by entity type, action, actor, entity id and date range", async () => {
    const leadId = await seed();

    const byType = await adminAgent.get("/api/v1/audit-log?entityType=lead").expect(200);
    expect(byType.body.data.total).toBe(2);

    const byAction = await adminAgent.get("/api/v1/audit-log?action=deleted").expect(200);
    expect(byAction.body.data.items.map((r) => r.entityLabel)).toEqual(["Ravi Kumar (Ravi Traders)"]);

    const byActor = await adminAgent.get(`/api/v1/audit-log?actorId=${admin._id}`).expect(200);
    expect(byActor.body.data.total).toBe(1);

    const byEntity = await adminAgent.get(`/api/v1/audit-log?entityId=${leadId}`).expect(200);
    expect(byEntity.body.data.total).toBe(2);

    const future = await adminAgent.get("/api/v1/audit-log?from=2099-01-01").expect(200);
    expect(future.body.data.total).toBe(0);

    const today = new Date().toISOString().slice(0, 10);
    const upToToday = await adminAgent.get(`/api/v1/audit-log?from=${today}&to=${today}`).expect(200);
    expect(upToToday.body.data.total).toBe(3);
  });

  it("rejects bad filters with 400", async () => {
    await adminAgent.get("/api/v1/audit-log?entityType=spaceship").expect(400);
    await adminAgent.get("/api/v1/audit-log?actorId=not-an-id").expect(400);
    await adminAgent.get("/api/v1/audit-log?from=nonsense").expect(400);
  });
});

describe("GET /payments/deleted", () => {
  it("lists deleted payments for the admin only, with who deleted them", async () => {
    const customer = await Customer.create({ companyName: "Gone Pay Co", ownerId: admin._id, projectManagerId: admin._id });
    const kept = await Payment.create({ customerId: customer._id, date: new Date(), amount: 100, recordedBy: admin._id });
    const gone = await Payment.create({ customerId: customer._id, date: new Date(), amount: 200, recordedBy: admin._id });
    await adminAgent.delete(`/api/v1/payments/${gone._id}`).send({ reason: "Twice" }).expect(200);

    await managerAgent.get("/api/v1/payments/deleted").expect(403);

    const res = await adminAgent.get("/api/v1/payments/deleted").expect(200);
    expect(res.body.data.map((p) => String(p._id))).toEqual([String(gone._id)]);
    expect(res.body.data[0].deletedBy.name).toBe("Admin Asha");
    expect(res.body.data[0].customerId.companyName).toBe("Gone Pay Co");
    expect(res.body.data[0].deletionReason).toBe("Twice");
    expect(String(kept._id)).not.toBe(String(gone._id));
  });
});
