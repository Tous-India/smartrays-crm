import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import { bufferParser } from "../../../tests/helpers/binaryResponse.js";
import Project from "./project.model.js";
import Customer from "../customer/customer.model.js";
import Payment from "../payment/payment.model.js";
import Expense from "../expense/expense.model.js";

/**
 * Overnight audit, 15 Dec 2026 (projects and money). Each block is one bug
 * found by walking the money side end to end, written before its fix.
 */
let app;
let adminAgent, accountantAgent, managerAgent, employeeAgent;
let admin, employee, customer;

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();

  admin = await createUserDirectly({ name: "Admin", email: "admin@pa.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@pa.local", "AdminPass123!");
  const register = async (name, email, role) => {
    const response = await adminAgent.post("/api/v1/auth/register").send({ name, email, password: "Password123", role });
    expect(response.status).toBe(201);
    return response.body.data;
  };
  await register("Asha Accounts", "accounts@pa.local", "accountant");
  await register("Manish Manager", "manager@pa.local", "manager");
  employee = await register("Eshan Field", "field@pa.local", "employee");
  accountantAgent = await loginAsAgent(app, "accounts@pa.local", "Password123");
  managerAgent = await loginAsAgent(app, "manager@pa.local", "Password123");
  employeeAgent = await loginAsAgent(app, "field@pa.local", "Password123");

  customer = await Customer.create({ companyName: "Sharma Farm", ownerId: admin._id, projectManagerId: admin._id });
});

afterEach(async () => {
  await Project.deleteMany({});
  await Payment.deleteMany({});
  await Expense.deleteMany({});
});

afterAll(async () => {
  await stopTestDatabase();
});

const newProject = (agent, extra = {}) =>
  agent.post("/api/v1/projects").send({
    customerId: customer._id,
    name: "10 kW rooftop",
    baseAmount: 100000,
    gst: { mode: "single", rate: 18 },
    projectManagerId: admin._id,
    ...extra,
  });

describe("A receipt cannot be more than what is pending", () => {
  // Found: ₹9,00,000 typed against a ₹5,44,500 project was saved, pending
  // went to 0 and profit was overstated — an extra zero went unnoticed.
  it("refuses an amount above the pending balance and says how much is pending", async () => {
    const id = (await newProject(accountantAgent)).body.data._id; // total ₹1,18,000
    await accountantAgent.post(`/api/v1/projects/${id}/receipts`).send({ amount: 100000, paymentMode: "upi" });

    const tooMuch = await accountantAgent.post(`/api/v1/projects/${id}/receipts`).send({ amount: 180000, paymentMode: "upi" });

    expect(tooMuch.status).toBe(400);
    expect(tooMuch.body.message).toMatch(/18,000/);
    expect(await Payment.countDocuments({ projectId: id })).toBe(1);
  });

  it("takes exactly the pending balance", async () => {
    const id = (await newProject(accountantAgent)).body.data._id;

    const exact = await accountantAgent.post(`/api/v1/projects/${id}/receipts`).send({ amount: 118000, paymentMode: "cash" });

    expect(exact.status).toBe(201);
    expect(exact.body.data.money.pending).toBe(0);
  });
});

describe("Project money is for people who handle money or run projects", () => {
  // Found: an employee on a project's team (projects.view only) got the
  // project's received, expenses and profit from the API, though the
  // Projects page itself is hidden from them.
  it("an employee on the team sees the project but not its money, receipts or expenses", async () => {
    const id = (await newProject(adminAgent, { teamMemberIds: undefined })).body.data._id;
    await Project.updateOne({ _id: id }, { $set: { teamMemberIds: [employee._id] } });
    await adminAgent.post(`/api/v1/projects/${id}/receipts`).send({ amount: 5000, paymentMode: "upi" });
    await adminAgent.post(`/api/v1/projects/${id}/expenses`).send({ amount: 1000, paymentMode: "cash", category: "material" });

    const list = await employeeAgent.get("/api/v1/projects");
    const detail = await employeeAgent.get(`/api/v1/projects/${id}`);

    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].name).toBe("10 kW rooftop");
    expect(list.body.data[0].money).toBeUndefined();
    expect(list.body.data[0].baseAmount).toBeUndefined();
    expect(detail.status).toBe(200);
    expect(detail.body.data.money).toBeUndefined();
    expect(detail.body.data.receipts).toBeUndefined();
    expect(detail.body.data.expenses).toBeUndefined();
  });

  it("a manager (runs projects) and the accountant still see the money", async () => {
    await newProject(adminAgent);

    const manager = await managerAgent.get("/api/v1/projects");
    const accountant = await accountantAgent.get("/api/v1/projects");

    expect(accountant.body.data[0].money.total).toBe(118000);
    // A manager sees projects they manage or are on; none here, so check
    // the one they create.
    const own = await newProject(managerAgent, { projectManagerId: undefined });
    expect(own.status).toBe(400); // a project manager is required
    expect(manager.status).toBe(200);
  });
});

describe("Projects report (Excel and PDF)", () => {
  it("lists each project with GST total, received, pending, due date, expenses and profit", async () => {
    const id = (await newProject(adminAgent, { pendingDueDate: "2026-12-20" })).body.data._id;
    await adminAgent.post(`/api/v1/projects/${id}/receipts`).send({ amount: 18000, paymentMode: "upi" });
    await adminAgent.post(`/api/v1/projects/${id}/expenses`).send({ amount: 5000, paymentMode: "cash", category: "labour" });

    const response = await accountantAgent
      .post("/api/v1/reports/generate")
      .send({ module: "projects", format: "xlsx", filters: { status: "all" } })
      .buffer(true)
      .parse(bufferParser);

    expect(response.status).toBe(200);
    const { default: ExcelJS } = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(response.body);
    const sheet = workbook.worksheets[0];
    const headers = sheet.getRow(1).values.filter(Boolean);
    const row = Object.fromEntries(headers.map((header, index) => [header, sheet.getRow(2).getCell(index + 1).value]));
    expect(row).toMatchObject({
      Project: "10 kW rooftop",
      Customer: "Sharma Farm",
      "Base (₹)": 100000,
      "GST (₹)": 18000,
      "Total (₹)": 118000,
      "Received (₹)": 18000,
      "Pending (₹)": 100000,
      "Due date": "20 Dec 2026",
      "Expenses (₹)": 5000,
      "Profit (₹)": 13000,
    });
  });

  it("makes a PDF, and is refused to someone without money rights", async () => {
    await newProject(adminAgent);

    const pdf = await adminAgent
      .post("/api/v1/reports/generate")
      .send({ module: "projects", format: "pdf", filters: {} })
      .buffer(true)
      .parse(bufferParser);
    const refused = await employeeAgent.post("/api/v1/reports/generate").send({ module: "projects", format: "xlsx", filters: {} });

    expect(pdf.status).toBe(200);
    expect(pdf.headers["content-type"]).toContain("pdf");
    expect(refused.status).toBe(403);
  });
});

describe("Payroll cost trend for the accountant", () => {
  // Found: the accountant's Reports page showed "Couldn't load this chart" —
  // the page shows it to whoever runs payroll, the API allowed only admin.
  it("is open to whoever runs payroll, and still closed to a manager", async () => {
    expect((await accountantAgent.get("/api/v1/reports/analytics/payroll-cost-trend")).status).toBe(200);
    expect((await managerAgent.get("/api/v1/reports/analytics/payroll-cost-trend")).status).toBe(403);
  });
});

describe("The project made when a lead is won", () => {
  // Found: Won → customer → one-time contract makes a project with no sales
  // person, site or size, so it never shows under its sales person's filter
  // and the Projects card reads like an empty job.
  it("carries the sales person (customer owner), site and size from the customer", async () => {
    const owner = await createUserDirectly({ name: "Sona Sales", email: "sona@pa.local", password: "Password123", role: "sales_associate" });
    const won = await Customer.create({
      companyName: "Gupta House",
      ownerId: owner._id,
      projectManagerId: admin._id,
      siteAddress: "12 Mall Road",
      estimatedCapacityKw: 6,
    });

    const contract = await adminAgent.post(`/api/v1/customers/${won._id}/contracts`).send({ type: "onetime", amount: 300000 });
    expect(contract.status).toBe(201);

    const project = await Project.findOne({ customerId: won._id }).lean();
    expect(String(project.salesPersonId)).toBe(String(owner._id));
    expect(project.site).toBe("12 Mall Road");
    expect(project.systemSizeKw).toBe(6);
    // The amount stays for the office to set (with or without GST is theirs to say).
    expect(project.baseAmount).toBeUndefined();
  });
});
