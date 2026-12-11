import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { loginAsAgent, createUserDirectly } from "../../../tests/helpers/authHelpers.js";
import { bufferParser } from "../../../tests/helpers/binaryResponse.js";

// Lead detailed report (11 Dec 2026, owner's brief part 5) and the
// "lost" → "Not eligible" display label (display only — stored values stay).

vi.mock("../../services/cloudinary.service.js", () => ({
  signedAttendancePhotoUrl: vi.fn(() => null),
  signedVisitPhotoUrl: vi.fn(() => null),
  signedSurveyRoofPhotoUrl: vi.fn(() => null),
  uploadSurveyRoofPhoto: vi.fn(),
  uploadVisitPhoto: vi.fn(),
  uploadAttendancePhoto: vi.fn(),
  uploadTicketAttachment: vi.fn(),
  deleteCloudinaryAsset: vi.fn(),
}));

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

let app;
let Lead, LeadCall, Visit, Service, SiteSurvey;
let adminAgent, managerAgent, salesAgent, sales2Agent, employeeAgent;
let manager, sales, sales2, employee;
let ramesh, gupta, verma;

async function readWorkbook(buffer) {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  return workbook;
}

function sheetText(sheet) {
  const values = [];
  sheet.eachRow((row) => row.eachCell((cell) => values.push(String(cell.value))));
  return values;
}

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
  ({ default: Lead } = await import("../lead/lead.model.js"));
  ({ default: LeadCall } = await import("../lead/leadCall.model.js"));
  ({ default: Visit } = await import("../visit/visit.model.js"));
  ({ default: Service } = await import("../service/service.model.js"));
  ({ default: SiteSurvey } = await import("../siteSurvey/siteSurvey.model.js"));

  await createUserDirectly({ name: "Admin", email: "admin@test.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@test.local", "AdminPass123!");
  const register = async (payload) =>
    (await adminAgent.post("/api/v1/auth/register").send({ password: "Password123", ...payload }).expect(201)).body.data;

  manager = await register({ name: "Sales Manager", email: "manager@test.local", role: "manager" });
  sales = await register({ name: "Asha", email: "sales@test.local", role: "sales_associate", managerId: manager._id });
  sales2 = await register({ name: "Bharat", email: "sales2@test.local", role: "sales_associate", managerId: manager._id });
  employee = await register({ name: "Field Tech", email: "tech@test.local", role: "employee", managerId: manager._id });

  managerAgent = await loginAsAgent(app, "manager@test.local", "Password123");
  salesAgent = await loginAsAgent(app, "sales@test.local", "Password123");
  sales2Agent = await loginAsAgent(app, "sales2@test.local", "Password123");
  employeeAgent = await loginAsAgent(app, "tech@test.local", "Password123");
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await Promise.all([Lead.deleteMany({}), LeadCall.deleteMany({}), Visit.deleteMany({}), Service.deleteMany({}), SiteSurvey.deleteMany({})]);

  ramesh = await Lead.create({
    name: "Ramesh",
    ownerId: sales._id,
    clientType: "residential",
    source: "Website",
    status: "qualified",
    notes: "Wants 5 kW on the roof",
    createdAt: new Date("2026-12-02T06:00:00Z"),
  });
  gupta = await Lead.create({
    name: "Gupta",
    ownerId: sales._id,
    clientType: "commercial",
    source: "Referral",
    status: "lost",
    lostReason: "Roof too small",
    createdAt: new Date("2026-12-05T06:00:00Z"),
  });
  verma = await Lead.create({
    name: "Verma",
    ownerId: sales2._id,
    clientType: "residential",
    source: "Website",
    status: "lost",
    lostReason: "Rented house",
    createdAt: new Date("2026-11-10T06:00:00Z"),
  });

  await LeadCall.create({ leadId: ramesh._id, calledAt: new Date("2026-12-03T05:00:00Z"), outcome: "connected", durationSeconds: 240, notes: "Asked for a visit" });
  const service = await Service.create({ title: "Site visit — Ramesh", assignedToId: employee._id, createdById: manager._id, dueDate: new Date("2026-12-04T05:30:00Z") });
  await Visit.create({
    serviceId: service._id,
    leadId: ramesh._id,
    purpose: "Site survey",
    site: { lat: 28.9, lng: 76.6 },
    radiusMeters: 200,
    createdById: manager._id,
    arrival: { at: new Date("2026-12-04T06:00:00Z"), coords: { lat: 28.9, lng: 76.6 }, distanceMeters: 10 },
  });
  await SiteSurvey.create({
    leadId: ramesh._id,
    surveyDate: new Date("2026-12-04T07:00:00Z"),
    sanctionedLoadKw: 5,
    systemType: "on_grid",
    mobile: "9876543210",
    billingAddress: "Rohtak",
    proposedCapacityKw: 4,
    createdById: employee._id,
  });
});

const report = (agent, query = "") => agent.get(`/api/v1/reports/lead-detail${query}`);

describe("Lead detailed report — counts and timeline", () => {
  it("counts by status (with the Not eligible label) and by salesperson", async () => {
    const data = (await report(managerAgent).expect(200)).body.data;

    expect(data.total).toBe(3);
    const byStatus = Object.fromEntries(data.byStatus.map((row) => [row.status, row]));
    expect(byStatus.lost).toEqual({ status: "lost", label: "Not eligible", count: 2 });
    expect(byStatus.qualified.count).toBe(1);
    expect(byStatus.new.count).toBe(0);

    expect(data.byOwner).toEqual([
      expect.objectContaining({ name: "Asha", total: 2, counts: { qualified: 1, lost: 1 } }),
      expect.objectContaining({ name: "Bharat", total: 1, counts: { lost: 1 } }),
    ]);
  });

  it("each lead carries its full timeline: added, note, call, visit, survey, Not eligible reason", async () => {
    const data = (await report(managerAgent).expect(200)).body.data;
    const rameshRow = data.leads.find((lead) => lead.name === "Ramesh");

    expect(rameshRow).toEqual(expect.objectContaining({ statusLabel: "Qualified", callCount: 1, visitCount: 1, surveyCount: 1 }));
    expect(rameshRow.owner.name).toBe("Asha");
    const types = rameshRow.timeline.map((entry) => entry.type);
    expect(types).toEqual(["created", "note", "call", "visit", "survey"]);
    expect(rameshRow.timeline[2].title).toBe("Call — Connected · 4 min");
    expect(rameshRow.timeline[3].detail).toMatch(/Assigned to Field Tech/);
    expect(rameshRow.timeline[4].detail).toMatch(/On-grid, proposed 4 kW/);

    const guptaRow = data.leads.find((lead) => lead.name === "Gupta");
    expect(guptaRow.status).toBe("lost");
    expect(guptaRow.statusLabel).toBe("Not eligible");
    expect(guptaRow.timeline.at(-1)).toEqual(expect.objectContaining({ type: "not_eligible", title: "Marked Not eligible", detail: "Roof too small" }));
  });

  it("filters by date range (India days), source and status", async () => {
    const december = (await report(managerAgent, "?from=2026-12-01&to=2026-12-31").expect(200)).body.data;
    expect(december.leads.map((lead) => lead.name).sort()).toEqual(["Gupta", "Ramesh"]);

    const website = (await report(managerAgent, "?source=Website").expect(200)).body.data;
    expect(website.leads.map((lead) => lead.name).sort()).toEqual(["Ramesh", "Verma"]);

    const notEligible = (await report(managerAgent, "?status=lost").expect(200)).body.data;
    expect(notEligible.total).toBe(2);

    const oneDay = (await report(managerAgent, "?from=2026-12-05&to=2026-12-05").expect(200)).body.data;
    expect(oneDay.leads.map((lead) => lead.name)).toEqual(["Gupta"]);

    const byOwner = (await report(managerAgent, `?owner=${sales2._id}`).expect(200)).body.data;
    expect(byOwner.byOwner).toEqual([expect.objectContaining({ name: "Bharat", total: 1 })]);
  });

  it("refuses bad filters", async () => {
    await report(managerAgent, "?status=not_eligible").expect(400);
    await report(managerAgent, "?from=11-12-2026").expect(400);
    await report(managerAgent, "?from=2026-12-10&to=2026-12-01").expect(400);
  });

  it("follows the Leads scope: a salesperson sees only their own leads; no leads.view, no report", async () => {
    const own = (await report(salesAgent).expect(200)).body.data;
    expect(own.leads.map((lead) => lead.name).sort()).toEqual(["Gupta", "Ramesh"]);
    const other = (await report(sales2Agent).expect(200)).body.data;
    expect(other.total).toBe(1);

    await report(employeeAgent).expect(403);
    await employeeAgent.post("/api/v1/reports/generate").send({ module: "leadDetail", format: "xlsx" }).expect(403);
  });
});

describe("Lead detailed report — Excel and PDF", () => {
  it("Excel has the status, salesperson, leads and timeline sheets, with Not eligible", async () => {
    const response = await managerAgent
      .post("/api/v1/reports/generate")
      .send({ module: "leadDetail", format: "xlsx", filters: { from: "2026-12-01" } })
      .buffer(true)
      .parse(bufferParser)
      .expect(200);
    expect(response.headers["content-type"]).toBe(XLSX);

    const workbook = await readWorkbook(response.body);
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(["By status", "By salesperson", "Leads", "Timeline"]);
    expect(sheetText(workbook.getWorksheet("By status"))).toEqual(expect.arrayContaining(["Not eligible", "Total"]));
    expect(sheetText(workbook.getWorksheet("By salesperson"))).toEqual(expect.arrayContaining(["Asha", "Not eligible"]));
    const timeline = sheetText(workbook.getWorksheet("Timeline"));
    expect(timeline).toEqual(expect.arrayContaining(["Site visit — Site survey", "Site survey", "Marked Not eligible"]));
    expect(timeline).not.toContain("lost");
  });

  it("PDF downloads", async () => {
    const response = await managerAgent
      .post("/api/v1/reports/generate")
      .send({ module: "leadDetail", format: "pdf", filters: { status: "lost" } })
      .buffer(true)
      .parse(bufferParser)
      .expect(200);
    expect(response.headers["content-type"]).toBe("application/pdf");
    expect(response.body.subarray(0, 4).toString()).toBe("%PDF");
  });

  it("bad export filters are a 400", async () => {
    await managerAgent.post("/api/v1/reports/generate").send({ module: "leadDetail", filters: { status: "nope" } }).expect(400);
  });
});

describe("'Lost' is shown as 'Not eligible' — display only", () => {
  it("the Leads report and the Leads Excel export show the label; the stored value stays 'lost'", async () => {
    const before = JSON.stringify(await Lead.find({}).sort({ _id: 1 }).lean());

    const leadsReport = await managerAgent
      .post("/api/v1/reports/generate")
      .send({ module: "leads", format: "xlsx", filters: { status: "lost" } })
      .buffer(true)
      .parse(bufferParser)
      .expect(200);
    const reportText = sheetText((await readWorkbook(leadsReport.body)).worksheets[0]);
    expect(reportText).toContain("Not eligible");
    expect(reportText).not.toContain("lost");

    const exported = await managerAgent.get("/api/v1/leads/export").buffer(true).parse(bufferParser).expect(200);
    const exportText = sheetText((await readWorkbook(exported.body)).worksheets[0]);
    expect(exportText).toContain("Not eligible");
    expect(exportText).not.toContain("lost");

    // A new status change still stores "lost".
    const fresh = await Lead.create({ name: "Fresh", ownerId: sales._id, clientType: "residential" });
    const changed = await managerAgent.patch(`/api/v1/leads/${fresh._id}/status`).send({ status: "lost", lostReason: "Out of area" }).expect(200);
    expect(changed.body.data.status).toBe("lost");
    expect((await Lead.findById(fresh._id)).status).toBe("lost");

    const noReason = await managerAgent.patch(`/api/v1/leads/${fresh._id}/status`).send({ status: "lost" }).expect(400);
    expect(noReason.body.message).toMatch(/Not eligible/);

    // Reading reports never wrote to the leads that were there.
    await Lead.deleteOne({ _id: fresh._id });
    expect(JSON.stringify(await Lead.find({}).sort({ _id: 1 }).lean())).toBe(before);
  });

  it("the report never writes to leads", async () => {
    const before = JSON.stringify(await Lead.find({}).sort({ _id: 1 }).lean());
    await report(adminAgent).expect(200);
    await adminAgent.post("/api/v1/reports/generate").send({ module: "leadDetail", format: "pdf" }).buffer(true).parse(bufferParser).expect(200);
    expect(JSON.stringify(await Lead.find({}).sort({ _id: 1 }).lean())).toBe(before);
  });
});
