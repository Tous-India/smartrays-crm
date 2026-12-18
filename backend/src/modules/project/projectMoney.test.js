import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from "vitest";
import request from "supertest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import Project from "./project.model.js";
import Customer from "../customer/customer.model.js";
import Payment from "../payment/payment.model.js";
import Expense from "../expense/expense.model.js";
import Notification from "../notification/notification.model.js";
import { gstBreakup, projectMoney } from "./projectMoney.js";
import { runProjectDueReminders } from "./project.service.js";

/**
 * Owner, Part 3 (2026-12-11): Projects tab money — GST split, receipts,
 * project expenses, profit, pending + due reminder, customer-wise payments,
 * the Accountant role, and Money In vs Out on project money only.
 */
let app;
let adminAgent, accountantAgent, salesAgent, employeeAgent;
let admin, accountant, sales, employee, customer, otherCustomer;

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();

  admin = await createUserDirectly({ name: "Admin", email: "admin@p3.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@p3.local", "AdminPass123!");

  const register = async (name, email, role) => {
    const response = await adminAgent.post("/api/v1/auth/register").send({ name, email, password: "Password123", role });
    expect(response.status).toBe(201);
    return response.body.data;
  };
  accountant = await register("Asha Accounts", "accounts@p3.local", "accountant");
  sales = await register("Sunil Sales", "sales@p3.local", "sales_associate");
  employee = await register("Eshan Field", "field@p3.local", "employee");
  accountantAgent = await loginAsAgent(app, "accounts@p3.local", "Password123");
  salesAgent = await loginAsAgent(app, "sales@p3.local", "Password123");
  employeeAgent = await loginAsAgent(app, "field@p3.local", "Password123");

  customer = await Customer.create({ companyName: "Sharma Farm", ownerId: sales._id, projectManagerId: admin._id });
  otherCustomer = await Customer.create({ companyName: "Old Customer", ownerId: sales._id, projectManagerId: admin._id });
});

afterEach(async () => {
  await Project.deleteMany({});
  await Payment.deleteMany({});
  await Expense.deleteMany({});
  await Notification.deleteMany({});
  vi.useRealTimers();
});

afterAll(async () => {
  await stopTestDatabase();
});

const newProject = (agent, extra = {}) =>
  agent.post("/api/v1/projects").send({
    customerId: customer._id,
    name: "10 kW rooftop",
    site: "Hisar farm",
    systemSizeKw: 10,
    baseAmount: 100000,
    projectManagerId: admin._id,
    salesPersonId: sales._id,
    ...extra,
  });

describe("GST and money arithmetic", () => {
  it("splits 70% at 5% and 30% at 18% by default", () => {
    const result = gstBreakup(100000, { mode: "split" });
    expect(result.lines.map((line) => [line.base, line.tax])).toEqual([
      [70000, 3500],
      [30000, 5400],
    ]);
    expect(result.gstTotal).toBe(8900);
    expect(result.total).toBe(108900);
  });

  it("takes edited split percentages and a single rate", () => {
    expect(gstBreakup(100000, { mode: "split", splitLowPercent: 60, lowRate: 5, highRate: 18 }).total).toBe(110200);
    expect(gstBreakup(100000, { mode: "single", rate: 5 }).total).toBe(105000);
    expect(gstBreakup(100000, { mode: "single", rate: 12 }).gstTotal).toBe(12000);
  });

  it("works out pending, overdue and profit", () => {
    const money = projectMoney(
      { baseAmount: 100000, gst: { mode: "single", rate: 18 }, pendingDueDate: new Date("2026-12-10T00:00:00Z") },
      [{ amount: 50000 }],
      [{ amount: 20000 }],
      new Date("2026-12-11T06:00:00Z")
    );
    expect(money).toMatchObject({ total: 118000, received: 50000, pending: 68000, expenses: 20000, profit: 30000, overdue: true });
  });
});

describe("Projects tab API", () => {
  it("creates a project with the default split GST, takes receipts and expenses, and shows the money", async () => {
    const created = await newProject(adminAgent);
    expect(created.status).toBe(201);
    expect(created.body.data.gst).toMatchObject({ mode: "split", splitLowPercent: 70, lowRate: 5, highRate: 18 });
    expect(created.body.data.money.total).toBe(108900);
    const id = created.body.data._id;

    const paid = await accountantAgent
      .post(`/api/v1/projects/${id}/receipts`)
      .send({ amount: 60000, date: "2026-12-11", paymentMode: "upi" });
    expect(paid.status).toBe(201);
    const spent = await accountantAgent
      .post(`/api/v1/projects/${id}/expenses`)
      .send({ amount: 15000, date: "2026-12-11", category: "material", paymentMode: "cash", paidTo: "Panel shop" });
    expect(spent.status).toBe(201);
    expect(spent.body.data.money).toMatchObject({ received: 60000, expenses: 15000, pending: 48900, profit: 45000 });
    expect(spent.body.data.receipts).toHaveLength(1);
    expect(spent.body.data.expenses[0]).toMatchObject({ category: "material", paidTo: "Panel shop" });

    // The receipt is an ordinary payment on the customer too.
    const payment = await Payment.findOne({ projectId: id }).lean();
    expect(String(payment.customerId)).toBe(String(customer._id));
    expect(payment.paymentMode).toBe("upi");
  });

  it("refuses bad input: no base amount, a bad GST rate, no mode on a receipt, a bad category", async () => {
    expect((await newProject(adminAgent, { baseAmount: undefined })).status).toBe(400);
    expect((await newProject(adminAgent, { gst: { mode: "single", rate: 140 } })).status).toBe(400);
    const id = (await newProject(adminAgent)).body.data._id;
    expect((await adminAgent.post(`/api/v1/projects/${id}/receipts`).send({ amount: 10 })).status).toBe(400);
    expect(
      (await adminAgent.post(`/api/v1/projects/${id}/expenses`).send({ amount: 10, paymentMode: "cash", category: "party" })).status
    ).toBe(400);
  });

  it("edits status, GST and due date, and filters ongoing / completed / by people", async () => {
    const one = (await newProject(adminAgent)).body.data._id;
    await newProject(adminAgent, { name: "Second", salesPersonId: undefined });
    const edited = await adminAgent
      .patch(`/api/v1/projects/${one}`)
      .send({ status: "completed", gst: { mode: "single", rate: 5 }, pendingDueDate: "2026-12-20" });
    expect(edited.status).toBe(200);
    expect(edited.body.data.money.total).toBe(105000);

    const ongoing = await adminAgent.get("/api/v1/projects?status=ongoing");
    expect(ongoing.body.data.map((project) => project.name)).toEqual(["Second"]);
    const completed = await adminAgent.get("/api/v1/projects?status=completed");
    expect(completed.body.data).toHaveLength(1);
    const bySales = await adminAgent.get(`/api/v1/projects?salesPersonId=${sales._id}`);
    expect(bySales.body.data.map((project) => project.name)).toEqual(["10 kW rooftop"]);
  });

  it("lets the sales person see their project but not add money; keeps others out", async () => {
    const id = (await newProject(adminAgent)).body.data._id;
    const seen = await salesAgent.get(`/api/v1/projects/${id}`);
    // 18 Dec 2026: no projects.view, but he is its sales person: he sees it, without the money.
    expect(seen.status).toBe(200);
    expect(seen.body.data.baseAmount).toBeUndefined();
    expect(seen.body.data.money).toBeUndefined();
    const employeeList = await employeeAgent.get("/api/v1/projects");
    expect(employeeList.status).toBe(200);
    expect(employeeList.body.data).toHaveLength(0);
    expect((await employeeAgent.post(`/api/v1/projects/${id}/receipts`).send({ amount: 5, paymentMode: "cash" })).status).toBe(403);
  });
});

describe("Accountant role", () => {
  it("has payments, projects, expenses and payroll but no leads, users or tracking", async () => {
    expect((await accountantAgent.get("/api/v1/payments")).status).toBe(200);
    expect((await accountantAgent.get("/api/v1/projects")).status).toBe(200);
    expect((await accountantAgent.get("/api/v1/expenses?scope=all")).status).toBe(200);
    expect((await newProject(accountantAgent)).status).toBe(201);
    const customers = await accountantAgent.get("/api/v1/customers");
    expect(customers.status).toBe(200);
    expect(JSON.stringify(customers.body.data)).toContain("Old Customer");
    expect((await accountantAgent.post("/api/v1/customers").send({ companyName: "X" })).status).toBe(403);
    // 18 Dec 2026: no leads permission, so only the leads he owns (none here); no export.
    expect((await accountantAgent.get("/api/v1/leads/count")).body.data.count).toBe(0);
    expect((await accountantAgent.get("/api/v1/leads/export")).status).toBe(403);
    expect((await accountantAgent.get("/api/v1/location/live")).status).not.toBe(200);
  });
});

describe("Payments customer-wise and Money In vs Out", () => {
  it("lists every customer with project money and earlier payments kept as they were", async () => {
    const id = (await newProject(adminAgent)).body.data._id;
    await adminAgent.post(`/api/v1/projects/${id}/receipts`).send({ amount: 1000, paymentMode: "cash", date: "2026-12-11" });
    // A payment made before projects existed: no projectId.
    await Payment.create({ customerId: otherCustomer._id, date: new Date("2026-11-01"), amount: 7000, recordedBy: admin._id });

    const response = await accountantAgent.get("/api/v1/projects/customer-money");
    expect(response.status).toBe(200);
    const byName = Object.fromEntries(response.body.data.map((row) => [row.name, row]));
    expect(byName["Sharma Farm"]).toMatchObject({ projects: 1, received: 1000, earlierPayments: 0 });
    expect(byName["Old Customer"]).toMatchObject({ projects: 0, received: 0, earlierPayments: 7000, earlierPaymentCount: 1 });

    const narrowed = await accountantAgent.get(`/api/v1/projects/customer-money?salesPersonId=${sales._id}`);
    expect(narrowed.body.data.map((row) => row.name)).toEqual(["Sharma Farm"]);
  });

  it("Money In = project receipts + older non-project payments (as Other payments); Money Out = project expenses; older records untouched", async () => {
    const id = (await newProject(adminAgent)).body.data._id;
    await adminAgent.post(`/api/v1/projects/${id}/receipts`).send({ amount: 4000, paymentMode: "cash", date: "2026-12-11" });
    await adminAgent.post(`/api/v1/projects/${id}/expenses`).send({ amount: 1500, paymentMode: "cash", category: "labour", date: "2026-12-11" });
    const oldPayment = await Payment.create({ customerId: otherCustomer._id, date: new Date("2026-12-02"), amount: 9999, recordedBy: admin._id });
    const oldExpense = await Expense.create({
      kind: "company",
      date: new Date("2026-12-02"),
      amount: 888,
      category: "office",
      paymentMode: "cash",
      recordedBy: admin._id,
      status: "approved",
    });
    const before = [await Payment.findById(oldPayment._id).lean(), await Expense.findById(oldExpense._id).lean()];

    const summary = await adminAgent.get("/api/v1/expenses/summary?from=2026-12-01&to=2026-12-31");
    expect(summary.status).toBe(200);
    expect(summary.body.data.totals).toMatchObject({ moneyIn: 13999, moneyOut: 1500, net: 12499 });
    expect(summary.body.data.moneyInBreakdown).toEqual({ projectReceipts: 4000, otherPayments: 9999 });

    const after = [await Payment.findById(oldPayment._id).lean(), await Expense.findById(oldExpense._id).lean()];
    expect(after).toEqual(before);
  });
});

describe("payment due reminder", () => {
  it("is sent by the one daily cron job (tickets/escalations/run)", async () => {
    process.env.CRON_SECRET = "p3-cron-secret";
    await newProject(adminAgent, { pendingDueDate: "2026-01-10" });
    const response = await request(app)
      .get("/api/v1/tickets/escalations/run")
      .set("Authorization", "Bearer p3-cron-secret")
      .expect(200);
    expect(response.body.data.projectReminders).toMatchObject({ sent: 1 });
    expect(await Notification.countDocuments({ type: "project_payment_due" })).toBe(2);
  });

  it("tells admins, accountants and the PM once per due date when money is still pending", async () => {
    const id = (await newProject(adminAgent, { pendingDueDate: "2026-12-10" })).body.data._id;

    const first = await runProjectDueReminders(new Date("2026-12-11T05:00:00Z"));
    expect(first.sent).toBe(1);
    const notes = await Notification.find({ type: "project_payment_due" }).lean();
    const people = notes.map((note) => String(note.userId)).sort();
    expect(people).toEqual([String(admin._id), String(accountant._id)].sort());
    expect(notes[0].message).toBe("Payment due: ₹1,08,900 pending on 10 kW rooftop (Sharma Farm).");

    expect((await runProjectDueReminders(new Date("2026-12-12T05:00:00Z"))).sent).toBe(0);

    // A new due date reminds again; a fully paid project does not.
    const moved = await adminAgent.patch(`/api/v1/projects/${id}`).send({ pendingDueDate: "2026-12-15" });
    expect(moved.body.message).toBe("Project saved");
    expect(await Project.findById(id).lean()).toMatchObject({ dueReminderSentFor: null });
    expect((await runProjectDueReminders(new Date("2026-12-16T05:00:00Z"))).sent).toBe(1);
    await adminAgent.post(`/api/v1/projects/${id}/receipts`).send({ amount: 108900, paymentMode: "bank_transfer", date: "2026-12-16" });
    await adminAgent.patch(`/api/v1/projects/${id}`).send({ pendingDueDate: "2026-12-17" });
    expect((await runProjectDueReminders(new Date("2026-12-18T05:00:00Z"))).sent).toBe(0);
  });
});

// Audit 15 Dec 2026: on a weak connection the phone cannot tell "not sent"
// from "sent, answer lost". The app sends an Idempotency-Key with a receipt
// or a project expense and keeps it across Save taps; the same key twice must
// record the money once.
describe("the same Idempotency-Key twice on project money", () => {
  it("a receipt is recorded once", async () => {
    const id = (await newProject(adminAgent)).body.data._id;
    const body = { amount: 25000, date: "2026-12-11", paymentMode: "upi" };
    const first = await accountantAgent.post(`/api/v1/projects/${id}/receipts`).set("Idempotency-Key", "receipt-key-0001").send(body);
    const second = await accountantAgent.post(`/api/v1/projects/${id}/receipts`).set("Idempotency-Key", "receipt-key-0001").send(body);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(await Payment.countDocuments({ projectId: id })).toBe(1);
  });

  it("a project expense is recorded once", async () => {
    const id = (await newProject(adminAgent)).body.data._id;
    const body = { amount: 4000, date: "2026-12-11", category: "material", paymentMode: "cash" };
    const first = await accountantAgent.post(`/api/v1/projects/${id}/expenses`).set("Idempotency-Key", "pexpense-key-0001").send(body);
    const second = await accountantAgent.post(`/api/v1/projects/${id}/expenses`).set("Idempotency-Key", "pexpense-key-0001").send(body);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body.data.expenses).toHaveLength(1);
  });
});
