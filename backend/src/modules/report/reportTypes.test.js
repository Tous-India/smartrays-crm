import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import ExcelJS from "exceljs";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { loginAsAgent, createUserDirectly } from "../../../tests/helpers/authHelpers.js";
import { bufferParser } from "../../../tests/helpers/binaryResponse.js";

/**
 * Every report in the owner's list (15 Dec 2026, item 10), and who may take
 * it: an export never shows more than the person's own screens do.
 */
vi.mock("../../services/cloudinary.service.js", () => ({
  signedAttendancePhotoUrl: vi.fn(() => null),
  signedComplaintPhotoUrl: vi.fn(() => null),
  signedVisitPhotoUrl: vi.fn(() => null),
  signedExpenseReceiptUrl: vi.fn(() => null),
  signedSurveyRoofPhotoUrl: vi.fn(() => null),
  uploadAttendancePhoto: vi.fn(),
  uploadExpenseReceipt: vi.fn(),
  uploadTicketAttachment: vi.fn(),
  uploadComplaintPhoto: vi.fn(),
  uploadVisitPhoto: vi.fn(),
  uploadSurveyRoofPhoto: vi.fn(),
  deleteCloudinaryAsset: vi.fn(),
}));

let app;
const agents = {};
const people = {};

const generate = (who, module, filters = {}, format = "xlsx") =>
  agents[who].post("/api/v1/reports/generate").send({ module, filters, format }).buffer(true).parse(bufferParser);

/** The sheet as rows keyed by their column header. */
async function rowsOf(response) {
  expect(response.status, response.body?.toString?.().slice(0, 300)).toBe(200);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(response.body);
  const sheet = workbook.worksheets[0];
  const headers = sheet.getRow(1).values;
  const rows = [];
  sheet.eachRow((row, index) => {
    if (index > 1) rows.push(Object.fromEntries(headers.map((header, column) => [header, row.values[column]]).filter(([header]) => header)));
  });
  return rows;
}

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
  people.admin = await createUserDirectly({ name: "Owner", email: "admin@test.local", password: "AdminPass123!", role: "admin" });
  agents.admin = await loginAsAgent(app, "admin@test.local", "AdminPass123!");
  const add = async (key, payload) => {
    const response = await agents.admin.post("/api/v1/auth/register").send({ password: "Password123", email: `${key}@test.local`, ...payload }).expect(201);
    people[key] = response.body.data;
    agents[key] = await loginAsAgent(app, `${key}@test.local`, "Password123");
  };
  await add("manager", { name: "Manager", role: "manager" });
  await add("sales", { name: "Sales One", role: "sales_associate", managerId: people.manager._id });
  await add("otherSales", { name: "Sales Two", role: "sales_associate" });
  await add("employee", { name: "Field Tech", role: "employee", managerId: people.manager._id });
  await add("accountant", { name: "Accounts", role: "accountant" });

  const model = async (path) => (await import(path)).default;
  const Customer = await model("../customer/customer.model.js");
  const Payment = await model("../payment/payment.model.js");
  const AMC = await model("../amc/amc.model.js");
  const Ticket = await model("../ticket/ticket.model.js");
  const Service = await model("../service/service.model.js");
  const Visit = await model("../visit/visit.model.js");
  const Payroll = await model("../payroll/payroll.model.js");

  const mine = await Customer.create({ companyName: "Sharma Residence", ownerId: people.sales._id, projectManagerId: people.admin._id });
  const theirs = await Customer.create({ companyName: "Gupta Farm", ownerId: people.otherSales._id, projectManagerId: people.admin._id });

  const payment = { recordedBy: people.admin._id, paymentMode: "upi" };
  await Payment.create({ ...payment, customerId: mine._id, date: new Date("2026-11-10T06:00:00Z"), amount: 50000, collectedBy: people.sales._id });
  await Payment.create({ ...payment, manualClientName: "Walk-in", date: new Date("2026-10-10T06:00:00Z"), amount: 700 });
  await Payment.create({ ...payment, customerId: mine._id, date: new Date("2026-11-11T06:00:00Z"), amount: 1, isDeleted: true });

  const term = { startDate: new Date("2026-06-01T06:00:00Z"), renewalDate: new Date("2027-06-01T06:00:00Z"), createdFromFlow: "existing_customer" };
  await AMC.create({
    ...term,
    customerId: mine._id,
    amount: 12000,
    cleaningStaffIds: [people.employee._id],
    servicesIncluded: [
      { type: "panel_cleaning", visitsPerYear: 4 },
      { type: "inverter_check", visitsPerYear: 2, staffId: people.manager._id },
      { type: "breakdown_support", visitsPerYear: 0 },
    ],
  });
  await AMC.create({ ...term, customerId: theirs._id, amount: 5000, status: "expired", cleaningsPerYear: 6 });

  const complaint = { subject: "x", source: "complaint_link", customerId: null, address: "Dwarka", contactPhone: "98100 12345", history: [{ type: "comment", byCustomer: true, comment: "Inverter red light" }] };
  await Ticket.create({ ...complaint, number: 1, contactName: "Ramesh", status: "open", complaintSource: "customer_call" });
  await Ticket.create({ ...complaint, number: 2, contactName: "Suresh", status: "assigned", assignedToId: people.employee._id });

  for (const [assignee, day, customer] of [[people.employee, "2026-11-12", mine], [people.otherSales, "2026-11-20", theirs]]) {
    const service = await Service.create({ title: "Site visit", assignedToId: assignee._id, createdById: people.admin._id, dueDate: new Date(`${day}T12:00:00`) });
    await Visit.create({ serviceId: service._id, customerId: customer._id, purpose: "Inspection", site: { lat: 28.6, lng: 77.2 }, siteAddress: "Sector 12", radiusMeters: 200, createdById: people.admin._id });
  }

  const pay = { year: 2026, daysInMonth: 30, presentDays: 20, paidLeaveDays: 1, unpaidDeductionDays: 1, workingHoursTotal: 160, grossAmount: 26000, deduction: 867, netAmount: 25133, generatedAt: new Date(), paidOn: new Date() };
  await Payroll.create({ ...pay, month: 11, employeeId: people.employee._id, status: "approved" });
  await Payroll.create({ ...pay, month: 11, employeeId: people.sales._id, status: "paid" });
  await Payroll.create({ ...pay, month: 11, employeeId: people.manager._id, status: "draft" });
  await Payroll.create({ ...pay, month: 12, employeeId: people.employee._id, status: "review" });
}, 60000);

afterAll(async () => {
  await stopTestDatabase();
});

const NOVEMBER = { from: "2026-11-01", to: "2026-11-30" };

describe("the new reports", () => {
  it("Payments: who paid, how and to whom, for the dates chosen; deleted ones left out", async () => {
    const rows = await rowsOf(await generate("accountant", "payments", NOVEMBER));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ Date: "10 Nov 2026", Customer: "Sharma Residence", "Amount (₹)": 50000, Mode: "UPI", "Collected by": "Sales One", "Recorded by": "Owner" });
    expect(await rowsOf(await generate("admin", "payments"))).toHaveLength(2);
  });

  it("AMC: the services included and who does them, inside the person's own customers", async () => {
    const all = await rowsOf(await generate("admin", "amc"));
    expect(all.map((row) => row.Customer).sort()).toEqual(["Gupta Farm", "Sharma Residence"]);
    const mine = all.find((row) => row.Customer === "Sharma Residence");
    expect(mine["Services included"]).toBe("Panel cleaning (4 a year), Inverter check (2 a year), Breakdown support (on call)");
    expect(mine.Staff).toBe("Field Tech, Manager");
    expect(mine).toMatchObject({ Starts: "01 Jun 2026", Ends: "01 Jun 2027", "Amount (₹)": 12000, Status: "Active" });

    expect((await rowsOf(await generate("sales", "amc"))).map((row) => row.Customer)).toEqual(["Sharma Residence"]);
    expect((await rowsOf(await generate("admin", "amc", { status: "expired" }))).map((row) => row.Customer)).toEqual(["Gupta Farm"]);
  });

  it("Complaints: all for an assigner, only their own for a technician", async () => {
    const all = await rowsOf(await generate("admin", "complaints"));
    expect(all).toHaveLength(2);
    expect(all[0]).toMatchObject({ Contact: "Ramesh", Status: "Received", Source: "Customer call", Complaint: "Inverter red light" });
    const own = await rowsOf(await generate("employee", "complaints"));
    expect(own.map((row) => row.Contact)).toEqual(["Suresh"]);
    expect(await rowsOf(await generate("admin", "complaints", { from: "2020-01-01", to: "2020-01-31" }))).toHaveLength(0);
    expect((await rowsOf(await generate("admin", "complaints", { filter: "unassigned" }))).map((row) => row.Contact)).toEqual(["Ramesh"]);
  });

  it("Site visits: the dates chosen, in the person's own scope", async () => {
    const all = await rowsOf(await generate("admin", "visits", NOVEMBER));
    expect(all.map((row) => row["Assigned to"])).toEqual(["Field Tech", "Sales Two"]);
    expect(all[0]).toMatchObject({ Date: "12 Nov 2026", "Visit to": "Sharma Residence", Purpose: "Inspection", Result: "Not at site" });
    expect(await rowsOf(await generate("admin", "visits", { from: "2026-11-15", to: "2026-11-30" }))).toHaveLength(1);
    expect((await rowsOf(await generate("manager", "visits", NOVEMBER))).map((row) => row["Assigned to"])).toEqual(["Field Tech"]);
  });

  it("Attendance by day and by month", async () => {
    const day = await rowsOf(await generate("manager", "attendance", { scope: "day", date: "2026-11-10" }));
    expect(day.map((row) => row.Name).sort()).toEqual(["Field Tech", "Sales One"]);
    const month = await rowsOf(await generate("admin", "attendance", { scope: "month", month: "2026-11" }));
    expect(month.map((row) => row.Name)).toContain("Accounts");
    expect((await generate("admin", "attendance", { scope: "month", month: "Nov" })).status).toBe(400);
    expect((await generate("admin", "attendance", { scope: "day" })).status).toBe(400);
  });

  it("Payroll for a month: salary, deduction and net", async () => {
    const rows = await rowsOf(await generate("accountant", "payrollRun", { month: 11, year: 2026 }));
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ "Base Salary": 26000, "LOP Deduction": 867, "Net Payable": 25133 });
  });

  it("every one of them also comes as a PDF", async () => {
    for (const [module, filters] of [["payments", {}], ["amc", {}], ["complaints", {}], ["visits", NOVEMBER], ["attendance", { scope: "month", month: "2026-11" }]]) {
      const response = await generate("admin", module, filters, "pdf");
      expect(response.status, module).toBe(200);
      expect(response.body.subarray(0, 5).toString(), module).toBe("%PDF-");
    }
  });

  it("refuses a bad date or an unknown status in plain words", async () => {
    for (const [module, filters] of [["payments", { from: "1 Nov" }], ["visits", { from: "2026-11-30", to: "2026-11-01" }], ["complaints", { filter: "lost" }], ["amc", { status: "gone" }]]) {
      expect((await generate("admin", module, filters)).status, module).toBe(400);
    }
  });
});

describe("Payslips: the month's approved payslips in one zip", () => {
  const namesIn = (zip) => [...zip.toString("latin1").matchAll(/PK\x01\x02[\s\S]{42}([\x20-\x7e]+?\.pdf)/g)].map((match) => match[1]);

  it("one PDF a person, only approved or paid ones", async () => {
    const response = await generate("accountant", "payslips", { month: 11, year: 2026 }, "zip");
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toBe("application/zip");
    expect(response.headers["content-disposition"]).toContain("payslips-report.zip");
    expect(namesIn(response.body).sort()).toEqual(["Field Tech - payslip 2026-11.pdf", "Sales One - payslip 2026-11.pdf"]);
    expect(response.body.toString("latin1").match(/%PDF-/g)).toHaveLength(2);
  });

  it("says so when nothing is approved yet; only a zip, and only payslips as a zip", async () => {
    const none = await agents.admin.post("/api/v1/reports/generate").send({ module: "payslips", filters: { month: 12, year: 2026 }, format: "zip" });
    expect(none.status).toBe(404);
    expect(none.body.message).toBe("No approved payslips for this month yet.");
    expect((await generate("admin", "payslips", { month: 11, year: 2026 }, "pdf")).status).toBe(400);
    expect((await generate("admin", "payments", {}, "zip")).status).toBe(400);
    expect((await generate("admin", "payslips", {}, "zip")).status).toBe(400);
  });
});

describe("who may take which report", () => {
  const FILTERS = { payrollRun: { month: 11, year: 2026 }, payslips: { month: 11, year: 2026 }, visits: NOVEMBER, attendance: { scope: "month", month: "2026-11" } };
  const ALLOWED = {
    payments: ["admin", "accountant"],
    amc: ["admin", "manager", "sales"],
    complaints: ["admin", "manager", "sales", "employee", "accountant"],
    visits: ["admin", "manager", "sales", "employee"],
    attendance: ["admin", "manager"],
    payrollRun: ["admin", "accountant"],
    payslips: ["admin", "accountant"],
    leads: ["admin", "manager", "sales"],
    leadDetail: ["admin", "manager", "sales"],
  };

  it.each(Object.keys(ALLOWED))("%s", async (module) => {
    for (const who of ["admin", "manager", "sales", "employee", "accountant"]) {
      const response = await generate(who, module, FILTERS[module], module === "payslips" ? "zip" : "xlsx");
      expect(response.status, `${who} → ${module}`).toBe(ALLOWED[module].includes(who) ? 200 : 403);
    }
  });

  it("a customer portal account takes no report", async () => {
    await createUserDirectly({ name: "Portal", email: "portal@test.local", password: "Password123", role: "customer", permissions: { tickets: { create: true, view_own: true } } });
    agents.portal = await loginAsAgent(app, "portal@test.local", "Password123");
    expect((await generate("portal", "complaints")).status).toBe(403);
  });

  it("a sales associate's leads report holds only their own leads", async () => {
    const { default: Lead } = await import("../lead/lead.model.js");
    await Lead.create({ name: "Mine", ownerId: people.sales._id, createdBy: people.sales._id, phone: "9810000001", source: "Referral" });
    await Lead.create({ name: "Not mine", ownerId: people.otherSales._id, createdBy: people.otherSales._id, phone: "9810000002", source: "Referral" });
    expect((await rowsOf(await generate("sales", "leads"))).map((row) => row.Name)).toEqual(["Mine"]);
  });
});
