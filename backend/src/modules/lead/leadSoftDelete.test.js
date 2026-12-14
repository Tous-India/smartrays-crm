import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import { bufferParser } from "../../../tests/helpers/binaryResponse.js";
import Lead from "./lead.model.js";
import LeadCall from "./leadCall.model.js";
import Notification from "../notification/notification.model.js";
import User from "../user/user.model.js";

// Lead protection (14 Dec 2026): on 10 Dec every lead on production was
// bulk-deleted through the web Leads table, and `DELETE /leads/:id` was a
// hard delete with no audit. Deleting is now a soft delete (the same
// `isDeleted`/`deletedAt`/`deletedBy` convention payments use), the admin
// alone can see and restore deleted leads, and the only bulk path is an
// admin-only endpoint capped at 20 with a typed count.

const FULL_LEADS = { leads: { view: true, create: true, edit: true, delete: true } };
const MANAGER_PERMISSIONS = { ...FULL_LEADS, services: { view: true, create: true, edit: true } };

let app;
let admin, manager, sales1, spareUser;
let adminAgent, managerAgent, sales1Agent;

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();

  admin = await createUserDirectly({ name: "Admin Asha", email: "sd-admin@test.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "sd-admin@test.local", "AdminPass123!");

  manager = await createUserDirectly({
    name: "Manager Mohan",
    email: "sd-manager@test.local",
    password: "Password123",
    role: "manager",
    permissions: MANAGER_PERMISSIONS,
  });
  managerAgent = await loginAsAgent(app, "sd-manager@test.local", "Password123");

  sales1 = await createUserDirectly({
    name: "Sales Sunil",
    email: "sd-sales1@test.local",
    password: "Password123",
    role: "sales_associate",
    managerId: manager._id,
    permissions: FULL_LEADS,
  });
  sales1Agent = await loginAsAgent(app, "sd-sales1@test.local", "Password123");

  spareUser = await createUserDirectly({
    name: "Spare Sales",
    email: "sd-spare@test.local",
    password: "Password123",
    role: "sales_associate",
    managerId: manager._id,
    permissions: FULL_LEADS,
  });
});

afterEach(async () => {
  await Lead.deleteMany({});
  await LeadCall.deleteMany({});
  await Notification.deleteMany({});
});

afterAll(async () => {
  await stopTestDatabase();
});

function makeLead(overrides = {}) {
  return Lead.create({
    name: "Kept Lead",
    phone: "9000000001",
    email: "kept@example.com",
    companyName: "Kept Co",
    source: "Website",
    clientType: "residential",
    ownerId: sales1._id,
    ...overrides,
  });
}

/** A kept lead and a lead deleted through the real endpoint (by the admin). */
async function keptAndDeleted(overrides = {}) {
  const kept = await makeLead({ name: "Kept Lead", ...overrides.kept });
  const gone = await makeLead({
    name: "Gone Lead",
    phone: "9000000002",
    email: "gone@example.com",
    companyName: "Gone Co",
    ...overrides.gone,
  });
  await adminAgent.delete(`/api/v1/leads/${gone._id}`).expect(200);
  return { kept, gone };
}

describe("DELETE /leads/:id is a soft delete", () => {
  it("keeps the document and records who deleted it and when", async () => {
    const lead = await makeLead();

    await sales1Agent.delete(`/api/v1/leads/${lead._id}`).expect(200);

    const stored = await Lead.findById(lead._id).lean();
    expect(stored).not.toBeNull();
    expect(stored.isDeleted).toBe(true);
    expect(stored.deletedAt).toBeInstanceOf(Date);
    expect(String(stored.deletedBy)).toBe(String(sales1._id));
  });

  it("a lead already deleted cannot be deleted again (404)", async () => {
    const { gone } = await keptAndDeleted();

    await adminAgent.delete(`/api/v1/leads/${gone._id}`).expect(404);
  });

  it("existing leads with no delete fields at all are still treated as live", async () => {
    const lead = await makeLead();
    await Lead.collection.updateOne({ _id: lead._id }, { $unset: { isDeleted: "", deletedAt: "", deletedBy: "" } });

    const list = (await adminAgent.get("/api/v1/leads").expect(200)).body.data;
    expect(list.map((row) => row.name)).toEqual(["Kept Lead"]);
  });
});

describe("a soft-deleted lead is hidden from every read path", () => {
  it("GET /leads (list)", async () => {
    await keptAndDeleted();

    for (const agent of [adminAgent, managerAgent, sales1Agent]) {
      const list = (await agent.get("/api/v1/leads").expect(200)).body.data;
      expect(list.map((row) => row.name)).toEqual(["Kept Lead"]);
    }
  });

  it("GET /leads/count (sidebar badge)", async () => {
    await keptAndDeleted();

    expect((await adminAgent.get("/api/v1/leads/count").expect(200)).body.data.count).toBe(1);
    expect((await adminAgent.get("/api/v1/leads/count?status=new").expect(200)).body.data.count).toBe(1);
  });

  it("GET /leads/:id and every per-lead action are 404", async () => {
    const { gone } = await keptAndDeleted();
    const base = `/api/v1/leads/${gone._id}`;

    await adminAgent.get(base).expect(404);
    await adminAgent.patch(base).send({ name: "Back?" }).expect(404);
    await adminAgent.patch(`${base}/status`).send({ status: "contacted" }).expect(404);
    await adminAgent.patch(`${base}/hot`).expect(404);
    await adminAgent.get(`${base}/calls`).expect(404);
    await adminAgent.post(`${base}/calls`).send({ calledAt: new Date().toISOString(), outcome: "connected" }).expect(404);
    await adminAgent.post(`${base}/convert`).send({ projectManagerId: String(manager._id) }).expect(404);
  });

  it("GET /leads/export (Excel)", async () => {
    await keptAndDeleted();

    const response = await adminAgent.get("/api/v1/leads/export").buffer(true).parse(bufferParser).expect(200);
    const { default: ExcelJS } = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(response.body);
    const sheet = workbook.worksheets[0];

    expect(sheet.rowCount).toBe(2);
    expect(sheet.getRow(2).getCell(1).value).toBe("Kept Lead");
  });

  it("POST /reports/generate { module: leads }", async () => {
    await keptAndDeleted();

    const response = await adminAgent
      .post("/api/v1/reports/generate")
      .send({ module: "leads", format: "xlsx" })
      .buffer(true)
      .parse(bufferParser)
      .expect(200);
    const { default: ExcelJS } = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(response.body);
    const values = [];
    workbook.worksheets[0].eachRow((row) => values.push(...row.values.filter(Boolean).map(String)));

    expect(values).toContain("Kept Lead");
    expect(values).not.toContain("Gone Lead");
  });

  it("GET /reports/lead-detail (lead detailed report, counts included)", async () => {
    await keptAndDeleted();

    const data = (await adminAgent.get("/api/v1/reports/lead-detail").expect(200)).body.data;
    expect(data.total).toBe(1);
    expect(data.leads.map((row) => row.name)).toEqual(["Kept Lead"]);
    expect(data.byStatus.find((row) => row.status === "new").count).toBe(1);
    expect(data.byOwner.reduce((sum, row) => sum + row.total, 0)).toBe(1);
  });

  it("lead analytics: pipeline, conversion, by source, by client type", async () => {
    await keptAndDeleted({ gone: { source: "Referral", clientType: "commercial" } });

    const pipeline = (await adminAgent.get("/api/v1/reports/analytics/leads-pipeline").expect(200)).body.data;
    expect(pipeline).toEqual([{ status: "new", count: 1 }]);

    const conversion = (await adminAgent.get("/api/v1/reports/analytics/leads-conversion").expect(200)).body.data;
    expect(conversion.reduce((sum, row) => sum + row.totalLeads, 0)).toBe(1);

    const bySource = (await adminAgent.get("/api/v1/reports/analytics/leads-by-source").expect(200)).body.data;
    expect(bySource).toEqual([{ source: "Website", count: 1 }]);

    const byClientType = (await adminAgent.get("/api/v1/reports/analytics/leads-by-client-type").expect(200)).body.data;
    expect(byClientType).toEqual([{ clientType: "residential", count: 1 }]);
  });

  it("import duplicate check ignores deleted leads", async () => {
    await keptAndDeleted();
    const csv = Buffer.from("Name,Email,Phone\nGone Lead again,gone@example.com,9000000002\nKept again,kept@example.com,\n");

    const response = await adminAgent.post("/api/v1/leads/import").attach("file", csv, "leads.csv").expect(201);

    expect(response.body.data.importedCount).toBe(1);
    expect(response.body.data.duplicateCount).toBe(1);
    expect(response.body.data.skipped[0].existingLeadName).toBe("Kept Lead");
  });

  it("follow-up reminder cron skips deleted leads", async () => {
    const soon = new Date(Date.now() + 10 * 60 * 1000);
    await keptAndDeleted({ kept: { followUpDate: soon }, gone: { followUpDate: soon } });
    const { sendDueFollowUpReminders } = await import("./lead.service.js");

    const result = await sendDueFollowUpReminders(new Date());

    expect(result).toEqual({ reminders24h: 1, reminders15m: 1 });
    const reminders = await Notification.find({ type: "lead_follow_up_due" }).lean();
    expect(reminders.every((note) => /Kept Lead/.test(note.message))).toBe(true);
  });

  it("visit lead picker (GET /visits/lead-options) and assigning a visit to a deleted lead", async () => {
    const { gone } = await keptAndDeleted({ kept: { ownerId: manager._id }, gone: { ownerId: manager._id } });

    const options = (await managerAgent.get("/api/v1/visits/lead-options").expect(200)).body.data;
    expect(options.map((option) => option.name)).toEqual(["Kept Lead"]);

    const adminOptions = (await adminAgent.get("/api/v1/visits/lead-options").expect(200)).body.data;
    expect(adminOptions.map((option) => option.name)).toEqual(["Kept Lead"]);

    const { listVisitLeadOptions } = await import("../visit/visit.service.js");
    expect((await listVisitLeadOptions(admin)).map((option) => String(option._id))).not.toContain(String(gone._id));
  });

  it("site surveys on a deleted lead are out of reach (404), even for the admin", async () => {
    const { gone } = await keptAndDeleted();

    const response = await adminAgent.get(`/api/v1/site-surveys?leadId=${gone._id}`).expect(404);
    expect(response.body.message).toBe("Lead not found");
  });

  it("deactivation impact counts and reassignment ignore deleted leads", async () => {
    await makeLead({ name: "Gone 1", ownerId: spareUser._id });
    const gone = await Lead.findOne({ name: "Gone 1" });
    await adminAgent.delete(`/api/v1/leads/${gone._id}`).expect(200);

    const impact = (await adminAgent.get(`/api/v1/users/${spareUser._id}/deactivation-impact`).expect(200)).body.data;
    expect(impact.ownedLeadsCount).toBe(0);

    const { setUserActiveStatus } = await import("../user/user.service.js");
    await setUserActiveStatus(spareUser._id, false, {});
    expect((await User.findById(spareUser._id)).isActive).toBe(false);
    await setUserActiveStatus(spareUser._id, true, {});
  });
});

describe("Deleted leads — admin only", () => {
  it("GET /leads/deleted lists deleted leads with deletedAt and the deleter's name", async () => {
    await keptAndDeleted();

    const deleted = (await adminAgent.get("/api/v1/leads/deleted").expect(200)).body.data;

    expect(deleted).toHaveLength(1);
    expect(deleted[0]).toEqual(
      expect.objectContaining({ name: "Gone Lead", companyName: "Gone Co", isDeleted: true })
    );
    expect(deleted[0].deletedAt).toBeTruthy();
    expect(deleted[0].deletedBy).toEqual(expect.objectContaining({ _id: String(admin._id), name: "Admin Asha" }));
  });

  it("is 403 for a manager and a sales associate, even with leads.delete", async () => {
    await keptAndDeleted();

    await managerAgent.get("/api/v1/leads/deleted").expect(403);
    await sales1Agent.get("/api/v1/leads/deleted").expect(403);
  });

  it("POST /leads/:id/restore brings the lead back and records who restored it", async () => {
    const { gone } = await keptAndDeleted();

    const restored = (await adminAgent.post(`/api/v1/leads/${gone._id}/restore`).expect(200)).body.data;
    expect(restored.isDeleted).toBe(false);

    const stored = await Lead.findById(gone._id).lean();
    expect(stored.isDeleted).toBe(false);
    expect(stored.deletedAt).toBeNull();
    expect(stored.deletedBy).toBeNull();
    expect(stored.restoredAt).toBeInstanceOf(Date);
    expect(String(stored.restoredBy)).toBe(String(admin._id));

    const list = (await sales1Agent.get("/api/v1/leads").expect(200)).body.data;
    expect(list.map((row) => row.name).sort()).toEqual(["Gone Lead", "Kept Lead"]);
    expect((await adminAgent.get("/api/v1/leads/deleted").expect(200)).body.data).toEqual([]);
  });

  it("restore is 403 for non-admins and 404 for a lead that is not deleted", async () => {
    const { kept, gone } = await keptAndDeleted();

    await managerAgent.post(`/api/v1/leads/${gone._id}/restore`).expect(403);
    await sales1Agent.post(`/api/v1/leads/${gone._id}/restore`).expect(403);
    await adminAgent.post(`/api/v1/leads/${kept._id}/restore`).expect(404);
    expect((await Lead.findById(gone._id)).isDeleted).toBe(true);
  });
});

describe("POST /leads/bulk-delete", () => {
  async function makeLeads(count) {
    const leads = [];
    for (let index = 0; index < count; index += 1) {
      leads.push(await makeLead({ name: `Bulk ${index}`, phone: `91000000${String(index).padStart(2, "0")}`, email: null }));
    }
    return leads.map((lead) => String(lead._id));
  }

  it("the admin soft-deletes up to 20 leads in one request", async () => {
    const ids = await makeLeads(3);
    await makeLead({ name: "Untouched" });

    const response = await adminAgent.post("/api/v1/leads/bulk-delete").send({ ids, confirmCount: 3 }).expect(200);

    expect(response.body.data.deletedCount).toBe(3);
    const stored = await Lead.find({ _id: { $in: ids } }).lean();
    expect(stored).toHaveLength(3);
    stored.forEach((lead) => {
      expect(lead.isDeleted).toBe(true);
      expect(lead.deletedAt).toBeInstanceOf(Date);
      expect(String(lead.deletedBy)).toBe(String(admin._id));
    });
    const list = (await adminAgent.get("/api/v1/leads").expect(200)).body.data;
    expect(list.map((row) => row.name)).toEqual(["Untouched"]);
  });

  it("is 403 for a manager or sales associate even with leads.delete", async () => {
    const ids = await makeLeads(2);

    await managerAgent.post("/api/v1/leads/bulk-delete").send({ ids, confirmCount: 2 }).expect(403);
    await sales1Agent.post("/api/v1/leads/bulk-delete").send({ ids, confirmCount: 2 }).expect(403);
    expect(await Lead.countDocuments({ isDeleted: true })).toBe(0);
  });

  it("refuses more than 20 ids with a clear message", async () => {
    const ids = await makeLeads(21);

    const response = await adminAgent.post("/api/v1/leads/bulk-delete").send({ ids, confirmCount: 21 }).expect(400);

    expect(response.body.message).toMatch(/up to 20 leads/i);
    expect(await Lead.countDocuments({ isDeleted: true })).toBe(0);
  });

  it("refuses when confirmCount does not equal the number of ids", async () => {
    const ids = await makeLeads(3);

    const wrong = await adminAgent.post("/api/v1/leads/bulk-delete").send({ ids, confirmCount: 2 }).expect(400);
    expect(wrong.body.message).toMatch(/confirm/i);
    await adminAgent.post("/api/v1/leads/bulk-delete").send({ ids }).expect(400);
    await adminAgent.post("/api/v1/leads/bulk-delete").send({ ids, confirmCount: "3" }).expect(400);
    expect(await Lead.countDocuments({ isDeleted: true })).toBe(0);
  });

  it("refuses an empty list, invalid ids and repeated ids", async () => {
    const ids = await makeLeads(1);

    await adminAgent.post("/api/v1/leads/bulk-delete").send({ ids: [], confirmCount: 0 }).expect(400);
    await adminAgent.post("/api/v1/leads/bulk-delete").send({ ids: "nope", confirmCount: 1 }).expect(400);
    await adminAgent.post("/api/v1/leads/bulk-delete").send({ ids: ["not-an-id"], confirmCount: 1 }).expect(400);
    await adminAgent.post("/api/v1/leads/bulk-delete").send({ ids: [ids[0], ids[0]], confirmCount: 2 }).expect(400);
    expect(await Lead.countDocuments({ isDeleted: true })).toBe(0);
  });

  it("leaves already-deleted leads as they were (their deletedAt/deletedBy are kept)", async () => {
    const { kept, gone } = await keptAndDeleted();
    const before = await Lead.findById(gone._id).lean();

    const response = await adminAgent
      .post("/api/v1/leads/bulk-delete")
      .send({ ids: [String(kept._id), String(gone._id)], confirmCount: 2 })
      .expect(200);

    expect(response.body.data.deletedCount).toBe(1);
    const after = await Lead.findById(gone._id).lean();
    expect(after.deletedAt.getTime()).toBe(before.deletedAt.getTime());
  });
});
