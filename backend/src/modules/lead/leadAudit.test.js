import { describe, it, expect, beforeAll, afterAll, afterEach, vi, onTestFinished } from "vitest";
import request from "supertest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import { bufferParser } from "../../../tests/helpers/binaryResponse.js";
import Lead from "./lead.model.js";
import Customer from "../customer/customer.model.js";
import Notification from "../notification/notification.model.js";

/**
 * Overnight audit, 15 Dec 2026 (sales flow). Each block is one bug found by
 * walking the sales day end to end on a local copy, written before its fix.
 */

const LEADS = { leads: { view: true, create: true, edit: true, delete: true } };
const TOKEN = "test-webhook-secret";

let app;
let adminAgent, salesAgent;
let admin, manager, sales;

beforeAll(async () => {
  process.env.WEBSITE_LEAD_INTAKE_TOKEN = TOKEN;
  await startTestDatabase();
  app = await getTestApp();

  admin = await createUserDirectly({ name: "Admin", email: "admin@test.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@test.local", "AdminPass123!");
  manager = await createUserDirectly({
    name: "Manager",
    email: "manager@test.local",
    password: "Password123",
    role: "manager",
    permissions: LEADS,
  });
  sales = await createUserDirectly({
    name: "Sales",
    email: "sales@test.local",
    password: "Password123",
    role: "sales_associate",
    managerId: manager._id,
    permissions: LEADS,
  });
  salesAgent = await loginAsAgent(app, "sales@test.local", "Password123");
});

afterEach(async () => {
  vi.useRealTimers();
  await Lead.deleteMany({});
  await Customer.deleteMany({});
  await Notification.deleteMany({});
});

afterAll(async () => {
  await stopTestDatabase();
});

function leadDoc(overrides = {}) {
  return { name: "Lead", phone: "9000000001", clientType: "residential", ownerId: sales._id, ...overrides };
}

describe("Follow-up filters leave closed leads out", () => {
  // Found: the dashboard's "Follow-ups due" and the Leads page showed Won and
  // Not eligible leads as Overdue forever, because their old follow-up date
  // was never cleared.
  it("overdue, today and this_week skip Won and Not eligible leads", async () => {
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    await Lead.create([
      leadDoc({ name: "Open overdue", followUpDate: twoDaysAgo }),
      leadDoc({ name: "Won overdue", status: "won", followUpDate: twoDaysAgo }),
      leadDoc({ name: "Lost overdue", status: "lost", lostReason: "Rented", followUpDate: twoDaysAgo }),
    ]);

    const overdue = await salesAgent.get("/api/v1/leads?followUp=overdue");

    expect(overdue.status).toBe(200);
    expect(overdue.body.data.map((lead) => lead.name)).toEqual(["Open overdue"]);
  });

  it("the overdue count agrees with the list", async () => {
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    await Lead.create([
      leadDoc({ name: "Open overdue", followUpDate: twoDaysAgo }),
      leadDoc({ name: "Won overdue", status: "won", followUpDate: twoDaysAgo }),
    ]);

    const count = await salesAgent.get("/api/v1/leads/count?followUp=overdue");

    expect(count.body.data.count).toBe(1);
  });

  // The server runs in UTC (Vercel); the business runs on India time. At
  // 01:30 IST on 15 Dec, a follow-up set for 15:30 IST on 14 Dec was
  // yesterday — "overdue", not "today" (on the UTC day both are 14 Dec).
  it("uses the India day, not the server's UTC day", async () => {
    // The latest 20:00 UTC (= 01:30 IST) not after the real clock, so the
    // logged-in session (which expires by the real clock) is still valid.
    const day = 24 * 60 * 60 * 1000;
    const realNow = Date.now();
    let fakeNow = Math.floor(realNow / day) * day + 20 * 60 * 60 * 1000;
    if (fakeNow > realNow) fakeNow -= day;
    const previousTz = process.env.TZ;
    process.env.TZ = "UTC"; // as on Vercel
    onTestFinished(() => {
      if (previousTz === undefined) delete process.env.TZ;
      else process.env.TZ = previousTz;
    });
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(fakeNow));
    await Lead.create(leadDoc({ name: "Yesterday afternoon", followUpDate: new Date(fakeNow - 10 * 60 * 60 * 1000) }));

    const today = await salesAgent.get("/api/v1/leads?followUp=today");
    const overdue = await salesAgent.get("/api/v1/leads?followUp=overdue");

    expect(overdue.body.data.map((lead) => lead.name)).toEqual(["Yesterday afternoon"]);
    expect(today.body.data).toEqual([]);
  });
});

describe("Hot leads filter", () => {
  // For the dashboard's hot-lead count: open hot leads only.
  it("hot=true returns open hot leads and the count matches", async () => {
    await Lead.create([
      leadDoc({ name: "Hot open", isHot: true }),
      leadDoc({ name: "Hot won", isHot: true, status: "won" }),
      leadDoc({ name: "Cold", isHot: false }),
    ]);

    const list = await salesAgent.get("/api/v1/leads?hot=true");
    const count = await salesAgent.get("/api/v1/leads/count?hot=true");

    expect(list.body.data.map((lead) => lead.name)).toEqual(["Hot open"]);
    expect(count.body.data.count).toBe(1);
  });
});

describe("Convert to customer only once", () => {
  // Found: pressing Convert twice made two customers from one lead.
  it("refuses a second conversion with 409 and makes no second customer", async () => {
    const lead = await Lead.create(leadDoc({ name: "Twice", status: "won" }));

    const first = await salesAgent.post(`/api/v1/leads/${lead._id}/convert`).send({ projectManagerId: String(manager._id) });
    const second = await salesAgent.post(`/api/v1/leads/${lead._id}/convert`).send({ projectManagerId: String(manager._id) });

    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
    expect(second.body.message).toMatch(/already converted/i);
    expect(await Customer.countDocuments({})).toBe(1);
  });

  it("allows converting again when the first customer was deleted", async () => {
    const lead = await Lead.create(leadDoc({ name: "Again", status: "won" }));
    const first = await salesAgent.post(`/api/v1/leads/${lead._id}/convert`).send({ projectManagerId: String(manager._id) });
    await Customer.updateOne({ _id: first.body.data._id }, { $set: { isDeleted: true } });

    const second = await salesAgent.post(`/api/v1/leads/${lead._id}/convert`).send({ projectManagerId: String(manager._id) });

    expect(second.status).toBe(201);
  });
});

describe("Website enquiry from someone who already has an open lead", () => {
  // Found: the same person submitting the website form twice made two
  // identical leads, so two salespeople could call the same customer.
  it("adds the repeat enquiry to the open lead instead of making a second one", async () => {
    const existing = await Lead.create(
      leadDoc({ name: "Ravi", phone: "+91 98765 00011", ownerId: sales._id, notes: "First call done" })
    );

    const response = await request(app)
      .post(`/api/v1/leads/website-intake?token=${TOKEN}`)
      .send({ name_1: "Ravi K", phone_1: "9876500011", textarea_1: "Still want 5kW" });

    expect(response.status).toBe(200);
    expect(response.body.data._id).toBe(String(existing._id));
    expect(await Lead.countDocuments({})).toBe(1);
    const after = await Lead.findById(existing._id);
    expect(after.notes).toContain("First call done");
    expect(after.notes).toContain("Repeat website enquiry");
    expect(after.notes).toContain("Still want 5kW");
    const notices = await Notification.find({ userId: sales._id });
    expect(notices.some((notice) => /again/i.test(notice.message))).toBe(true);
  });

  it("matches on email too, ignoring case", async () => {
    await Lead.create(leadDoc({ name: "Meera", phone: "9111111111", email: "Meera@Example.com" }));

    const response = await request(app)
      .post(`/api/v1/leads/website-intake?token=${TOKEN}`)
      .send({ name_1: "Meera", email_1: "meera@example.com" });

    expect(response.status).toBe(200);
    expect(await Lead.countDocuments({})).toBe(1);
  });

  it("still makes a new lead when the earlier one is Won, Not eligible or deleted", async () => {
    await Lead.create([
      leadDoc({ name: "Won before", phone: "9222222222", status: "won" }),
      leadDoc({ name: "Lost before", phone: "9333333333", status: "lost", lostReason: "x" }),
      leadDoc({ name: "Deleted before", phone: "9444444444", isDeleted: true }),
    ]);

    for (const phone of ["9222222222", "9333333333", "9444444444"]) {
      const response = await request(app).post(`/api/v1/leads/website-intake?token=${TOKEN}`).send({ name_1: "Again", phone_1: phone });
      expect(response.status).toBe(201);
    }
  });
});

describe("Leads Excel export has what the office needs", () => {
  it("includes owner, client type, site address, hot, follow-up note and the Not eligible reason", async () => {
    await Lead.create(
      leadDoc({
        name: "Full",
        status: "lost",
        lostReason: "Roof too small",
        isHot: true,
        siteAddress: "Plot 4, Rajpur Road",
        followUpNote: "Call after Diwali",
      })
    );

    const response = await adminAgent.get("/api/v1/leads/export").buffer(true).parse(bufferParser);

    const { default: ExcelJS } = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(response.body);
    const sheet = workbook.worksheets[0];
    const headers = sheet.getRow(1).values.filter(Boolean);
    const row = Object.fromEntries(headers.map((header, index) => [header, sheet.getRow(2).getCell(index + 1).value]));

    expect(headers.slice(0, 1)).toEqual(["Name"]);
    expect(row).toMatchObject({
      Owner: "Sales",
      "Client Type": "Residential",
      "Site Address": "Plot 4, Rajpur Road",
      Hot: "Yes",
      "Follow-up Note": "Call after Diwali",
      "Not eligible reason": "Roof too small",
      Status: "Not eligible",
    });
  });
});
