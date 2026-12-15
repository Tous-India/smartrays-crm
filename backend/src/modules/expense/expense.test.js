import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { loginAsAgent, createUserDirectly } from "../../../tests/helpers/authHelpers.js";

// Expenses (2026-12-07): staff claims with a receipt photo, approve/reject by
// the claimant's manager or an admin, company expenses, and the owner's Money
// In vs Out. Payroll is never touched.

const uploadExpenseReceipt = vi.fn(async () => ({ publicId: `smartrays/expenses/fake-${Math.random()}` }));
vi.mock("../../services/cloudinary.service.js", () => ({
  signedAttendancePhotoUrl: vi.fn((id) => (id ? `https://signed.test/${id}` : null)),
  signedComplaintPhotoUrl: vi.fn((id) => (id ? `https://signed.test/${id}` : null)),
  signedVisitPhotoUrl: vi.fn((id) => (id ? `https://signed.test/${id}` : null)),
  signedExpenseReceiptUrl: vi.fn((id) => (id ? `https://signed.test/${id}` : null)),
  uploadExpenseReceipt: (...args) => uploadExpenseReceipt(...args),
  uploadTicketAttachment: vi.fn(async () => "https://fake.test/a.pdf"),
  uploadComplaintPhoto: vi.fn(async () => ({ publicId: "c" })),
  uploadVisitPhoto: vi.fn(async () => ({ publicId: "v" })),
  uploadAttendancePhoto: vi.fn(async () => ({ secureUrl: "https://fake.test/p.jpg", publicId: "p" })),
  deleteCloudinaryAsset: vi.fn(async () => ({ result: "ok" })),
}));

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 1)]);
const PDF = Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.alloc(200, 1)]);
const TEXT = Buffer.from("this is not a photo at all, just some text");

let app;
let Expense, Payment, Customer, Project, Notification, Payroll;
let adminAgent, managerAgent, outsiderManagerAgent, employeeAgent, otherEmployeeAgent;
let admin, manager, employee, otherEmployee, outsiderManager, customer, otherCustomer, project;

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
  ({ default: Expense } = await import("./expense.model.js"));
  ({ default: Payment } = await import("../payment/payment.model.js"));
  ({ default: Customer } = await import("../customer/customer.model.js"));
  ({ default: Project } = await import("../project/project.model.js"));
  ({ default: Notification } = await import("../notification/notification.model.js"));
  ({ default: Payroll } = await import("../payroll/payroll.model.js"));

  admin = await createUserDirectly({ name: "Owner", email: "admin@test.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@test.local", "AdminPass123!");
  const register = async (payload) =>
    (await adminAgent.post("/api/v1/auth/register").send({ password: "Password123", ...payload }).expect(201)).body.data;

  manager = await register({ name: "Install Manager", email: "manager@test.local", role: "manager" });
  outsiderManager = await register({ name: "Other Manager", email: "manager2@test.local", role: "manager" });
  employee = await register({ name: "Field Tech", email: "tech@test.local", role: "employee", managerId: manager._id });
  otherEmployee = await register({ name: "Other Tech", email: "tech2@test.local", role: "employee", managerId: outsiderManager._id });

  managerAgent = await loginAsAgent(app, "manager@test.local", "Password123");
  outsiderManagerAgent = await loginAsAgent(app, "manager2@test.local", "Password123");
  employeeAgent = await loginAsAgent(app, "tech@test.local", "Password123");
  otherEmployeeAgent = await loginAsAgent(app, "tech2@test.local", "Password123");

  customer = await Customer.create({ companyName: "Sharma Residence", ownerId: admin._id, projectManagerId: admin._id });
  otherCustomer = await Customer.create({ companyName: "Gupta Farm", ownerId: admin._id, projectManagerId: admin._id });
  project = await Project.create({
    name: "Sharma 5 kW rooftop",
    customerId: customer._id,
    projectManagerId: manager._id,
    teamMemberIds: [employee._id],
    type: "onetime",
  });
});

afterEach(async () => {
  await Expense.deleteMany({});
  await Payment.deleteMany({});
  await Notification.deleteMany({});
  uploadExpenseReceipt.mockClear();
});

afterAll(async () => {
  await stopTestDatabase();
});

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

function claim(agent, fields = {}, { file = JPEG } = {}) {
  const body = { date: today(), amount: "450", category: "fuel_travel", paymentMode: "upi", paidTo: "HP petrol pump", ...fields };
  let request = agent.post("/api/v1/expenses/claims");
  for (const [key, value] of Object.entries(body)) {
    if (value !== undefined) request = request.field(key, String(value));
  }
  return file ? request.attach("receipt", file, { filename: "receipt.jpg", contentType: "image/jpeg" }) : request;
}

describe("staff claim with a receipt photo", () => {
  it("an employee claims; it waits for approval, with the receipt stored privately", async () => {
    const response = await claim(employeeAgent, { notes: "Trip to Sharma site", customerId: customer._id, projectId: project._id });

    expect(response.status).toBe(201);
    const expense = response.body.data;
    expect(expense).toMatchObject({
      kind: "claim",
      status: "pending",
      amount: 450,
      category: "fuel_travel",
      categoryLabel: "Fuel / Travel",
      paymentModeLabel: "UPI",
      paidTo: "HP petrol pump",
      hasReceipt: true,
    });
    expect(expense.receiptUrl).toMatch(/^https:\/\/signed\.test\/smartrays\/expenses\//);
    expect(expense.receiptPublicId).toBeUndefined();
    expect(expense.employeeId.name).toBe("Field Tech");
    expect(expense.customerId.companyName).toBe("Sharma Residence");
    expect(expense.projectId.name).toBe("Sharma 5 kW rooftop");
    expect(uploadExpenseReceipt).toHaveBeenCalledTimes(1);
  });

  it("refuses a claim without a receipt photo", async () => {
    const response = await claim(employeeAgent, {}, { file: null });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Add a photo of the receipt.");
    expect(await Expense.countDocuments()).toBe(0);
  });

  it("refuses a receipt that is not a photo", async () => {
    const response = await claim(employeeAgent, {}, { file: TEXT });
    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/must be a photo/);
  });

  it.each([
    [{ amount: "0" }, "Enter an amount greater than 0."],
    [{ amount: "abc" }, "Enter an amount greater than 0."],
    [{ category: "party" }, "Pick a category."],
    [{ paymentMode: "barter" }, "Pick how it was paid."],
    [{ date: "2099-01-01" }, "The date cannot be in the future."],
  ])("refuses bad input %j in plain words", async (fields, message) => {
    const response = await claim(employeeAgent, fields);
    expect(response.status).toBe(400);
    expect(response.body.message).toBe(message);
  });

  it("accepts an amount typed with Indian commas", async () => {
    const response = await claim(employeeAgent, { amount: "1,25,000.50" });
    expect(response.status).toBe(201);
    expect(response.body.data.amount).toBe(125000.5);
  });

  it("refuses a customer the employee has nothing to do with", async () => {
    const response = await claim(employeeAgent, { customerId: otherCustomer._id });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Pick a customer from the list.");
  });

  it("fills the customer from the project", async () => {
    const response = await claim(employeeAgent, { projectId: project._id });
    expect(response.status).toBe(201);
    expect(response.body.data.customerId.companyName).toBe("Sharma Residence");
  });

  it("tells the claimant's manager and every admin, not the claimant", async () => {
    await claim(employeeAgent);
    const notes = await Notification.find({ type: "expense_claimed" });
    const recipients = notes.map((note) => String(note.userId || note.recipientId || note.user)).sort();
    expect(notes).toHaveLength(2);
    expect(recipients).toEqual([String(admin._id), String(manager._id)].sort());
    expect(notes[0].message).toBe("Field Tech claimed ₹450 for Fuel / Travel");
  });

  it("link options: the employee sees their own project and its customer only", async () => {
    const response = await employeeAgent.get("/api/v1/expenses/link-options");
    expect(response.status).toBe(200);
    expect(response.body.data.customers.map((c) => c.name)).toEqual(["Sharma Residence"]);
    expect(response.body.data.projects.map((p) => p.name)).toEqual(["Sharma 5 kW rooftop"]);
  });
});

describe("who sees which claims", () => {
  it("own / team / all", async () => {
    await claim(employeeAgent, { amount: "100" });
    await claim(otherEmployeeAgent, { amount: "200" });

    const own = await employeeAgent.get("/api/v1/expenses?scope=own");
    expect(own.body.data.items.map((item) => item.amount)).toEqual([100]);

    const team = await managerAgent.get("/api/v1/expenses?scope=team");
    expect(team.body.data.items.map((item) => item.amount)).toEqual([100]);
    expect(team.body.data.totals.pending).toBe(100);

    const all = await adminAgent.get("/api/v1/expenses?scope=all");
    expect(all.body.data.items.map((item) => item.amount).sort()).toEqual([100, 200]);
  });

  it("an employee cannot ask for team or all", async () => {
    expect((await employeeAgent.get("/api/v1/expenses?scope=team")).status).toBe(403);
    expect((await employeeAgent.get("/api/v1/expenses?scope=all")).status).toBe(403);
    expect((await managerAgent.get("/api/v1/expenses?scope=all")).status).toBe(403);
  });

  it("a manager naming someone outside their team gets nothing", async () => {
    await claim(otherEmployeeAgent);
    const response = await managerAgent.get(`/api/v1/expenses?scope=team&employeeId=${otherEmployee._id}`);
    expect(response.body.data.items).toEqual([]);
  });

  it("one claim: 404 for someone who may not see it", async () => {
    const created = (await claim(otherEmployeeAgent)).body.data;
    expect((await employeeAgent.get(`/api/v1/expenses/${created._id}`)).status).toBe(404);
    expect((await managerAgent.get(`/api/v1/expenses/${created._id}`)).status).toBe(404);
    expect((await outsiderManagerAgent.get(`/api/v1/expenses/${created._id}`)).status).toBe(200);
    expect((await otherEmployeeAgent.get(`/api/v1/expenses/${created._id}`)).status).toBe(200);
  });

  it("an employee's approved claims, for the employee's record", async () => {
    const first = (await claim(employeeAgent, { amount: "300" })).body.data;
    await claim(employeeAgent, { amount: "700" });
    await managerAgent.post(`/api/v1/expenses/${first._id}/approve`).expect(200);

    const response = await adminAgent.get(`/api/v1/expenses?scope=all&employeeId=${employee._id}&status=approved`);
    expect(response.body.data.items.map((item) => item.amount)).toEqual([300]);
    expect(response.body.data.totals.owedBack).toBe(300);
  });
});

describe("approve and reject", () => {
  it("the claimant's manager approves; the claimant is told", async () => {
    const created = (await claim(employeeAgent)).body.data;
    const response = await managerAgent.post(`/api/v1/expenses/${created._id}/approve`);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ status: "approved" });
    expect(response.body.data.decidedBy.name).toBe("Install Manager");
    const note = await Notification.findOne({ type: "expense_approved" });
    expect(note.message).toBe("Your Fuel / Travel claim of ₹450 was approved");
  });

  it("reject needs a reason, which the claimant sees", async () => {
    const created = (await claim(employeeAgent)).body.data;
    expect((await managerAgent.post(`/api/v1/expenses/${created._id}/reject`).send({})).status).toBe(400);

    const response = await managerAgent.post(`/api/v1/expenses/${created._id}/reject`).send({ reason: "Receipt is unreadable" });
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ status: "rejected", rejectionReason: "Receipt is unreadable" });
    const note = await Notification.findOne({ type: "expense_rejected" });
    expect(note.message).toBe("Your Fuel / Travel claim of ₹450 was rejected — Receipt is unreadable");
  });

  it("another team's manager cannot decide it; an employee cannot either", async () => {
    const created = (await claim(employeeAgent)).body.data;
    expect((await outsiderManagerAgent.post(`/api/v1/expenses/${created._id}/approve`)).status).toBe(403);
    expect((await otherEmployeeAgent.post(`/api/v1/expenses/${created._id}/approve`)).status).toBe(403);
    expect((await Expense.findById(created._id)).status).toBe("pending");
  });

  // B4 finding (2026-12-11): the accountant holds expenses.view_all + approve
  // (owner's Part 3), but nobody reports to them — they must be able to
  // decide anyone's claim, except their own.
  it("the accountant decides any team's claim, but not their own", async () => {
    await adminAgent.post("/api/v1/auth/register").send({ password: "Password123", name: "Accounts Person", email: "acc@test.local", role: "accountant" }).expect(201);
    const accAgent = await loginAsAgent(app, "acc@test.local", "Password123");
    const first = (await claim(employeeAgent)).body.data;
    const second = (await claim(otherEmployeeAgent)).body.data;
    expect((await accAgent.post(`/api/v1/expenses/${first._id}/approve`)).status).toBe(200);
    expect((await accAgent.post(`/api/v1/expenses/${second._id}/reject`).send({ reason: "No bill" })).status).toBe(200);
    const own = (await claim(accAgent)).body.data;
    const response = await accAgent.post(`/api/v1/expenses/${own._id}/approve`);
    expect(response.status).toBe(403);
    expect(response.body.message).toBe("You cannot approve your own claim.");
  });

  it("a manager cannot approve their own claim; the admin can", async () => {
    const created = (await claim(managerAgent)).body.data;
    const own = await managerAgent.post(`/api/v1/expenses/${created._id}/approve`);
    expect(own.status).toBe(403);
    expect(own.body.message).toBe("You cannot approve your own claim.");
    expect((await adminAgent.post(`/api/v1/expenses/${created._id}/approve`)).status).toBe(200);
  });

  it("a decided claim cannot be decided again", async () => {
    const created = (await claim(employeeAgent)).body.data;
    await managerAgent.post(`/api/v1/expenses/${created._id}/approve`).expect(200);
    const again = await adminAgent.post(`/api/v1/expenses/${created._id}/reject`).send({ reason: "late" });
    expect(again.status).toBe(409);
    expect(again.body.message).toBe("This claim was already approved.");
  });

  it("paid back: only an approved claim, only once, by someone who records expenses", async () => {
    const created = (await claim(employeeAgent)).body.data;
    expect((await adminAgent.post(`/api/v1/expenses/${created._id}/paid-back`)).status).toBe(400);
    await managerAgent.post(`/api/v1/expenses/${created._id}/approve`).expect(200);
    expect((await managerAgent.post(`/api/v1/expenses/${created._id}/paid-back`)).status).toBe(403);

    const response = await adminAgent.post(`/api/v1/expenses/${created._id}/paid-back`);
    expect(response.status).toBe(200);
    expect(response.body.data.paidBackAt).toBeTruthy();
    expect((await adminAgent.post(`/api/v1/expenses/${created._id}/paid-back`)).status).toBe(409);
    expect(await Notification.countDocuments({ type: "expense_paid_back" })).toBe(1);
  });

  it("approving a claim never touches payroll", async () => {
    const before = await Payroll.countDocuments();
    const created = (await claim(employeeAgent, { category: "salary_advance", amount: "5000" })).body.data;
    await managerAgent.post(`/api/v1/expenses/${created._id}/approve`).expect(200);
    expect(await Payroll.countDocuments()).toBe(before);
  });
});

describe("withdraw and delete", () => {
  it("the claimant withdraws a waiting claim; not once it is decided", async () => {
    const waiting = (await claim(employeeAgent)).body.data;
    expect((await employeeAgent.delete(`/api/v1/expenses/${waiting._id}`)).status).toBe(200);
    expect((await employeeAgent.get("/api/v1/expenses?scope=own")).body.data.items).toEqual([]);
    expect((await Expense.findById(waiting._id)).isDeleted).toBe(true);

    const decided = (await claim(employeeAgent)).body.data;
    await managerAgent.post(`/api/v1/expenses/${decided._id}/approve`).expect(200);
    const refused = await employeeAgent.delete(`/api/v1/expenses/${decided._id}`);
    expect(refused.status).toBe(403);
    expect(refused.body.message).toBe("This claim was already decided, so only an admin can remove it.");
  });

  it("someone else's claim cannot be withdrawn", async () => {
    const created = (await claim(employeeAgent)).body.data;
    expect((await otherEmployeeAgent.delete(`/api/v1/expenses/${created._id}`)).status).toBe(403);
  });
});

describe("company expenses", () => {
  it("only someone with expenses.record can record one; it is Money Out at once, receipt optional", async () => {
    const body = { date: today(), amount: 12000, category: "material", paymentMode: "bank_transfer", paidTo: "Tata Power Solar dealer" };
    expect((await managerAgent.post("/api/v1/expenses").send(body)).status).toBe(403);
    expect((await employeeAgent.post("/api/v1/expenses").send(body)).status).toBe(403);

    const response = await adminAgent.post("/api/v1/expenses").send({ ...body, customerId: otherCustomer._id });
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ kind: "company", status: "approved", hasReceipt: false, employeeId: null });
    expect(response.body.data.customerId.companyName).toBe("Gupta Farm");
  });
});

describe("Money In vs Out", () => {
  it("is admin-only by default", async () => {
    expect((await managerAgent.get("/api/v1/expenses/summary")).status).toBe(403);
    expect((await employeeAgent.get("/api/v1/expenses/summary")).status).toBe(403);
  });

  // Owner, 2026-12-12: Money In = project receipts + the older non-project
  // payments (shown as "Other payments"); Money Out still counts approved
  // PROJECT expenses only. Display only: no record is changed.
  it("by month (India months), by category, by customer and project; Money In includes other payments, Money Out only approved project expenses", async () => {
    await Payment.create({ customerId: customer._id, projectId: project._id, date: new Date("2026-11-10T06:00:00Z"), amount: 100000, recordedBy: admin._id });
    await Payment.create({ manualClientName: "Walk-in", date: new Date("2026-12-02T06:00:00Z"), amount: 5000, recordedBy: admin._id });
    await Payment.create({ customerId: customer._id, date: new Date("2026-12-03T06:00:00Z"), amount: 999, recordedBy: admin._id, isDeleted: true });
    // 30 Nov 20:00 UTC is 1 Dec in India: December's money.
    await Expense.create({ kind: "company", date: new Date("2026-11-30T20:00:00Z"), amount: 40000, category: "material", paymentMode: "bank_transfer", customerId: customer._id, projectId: project._id, recordedBy: admin._id, status: "approved" });
    await Expense.create({ kind: "claim", date: new Date("2026-11-12T06:00:00Z"), amount: 500, category: "fuel_travel", paymentMode: "cash", customerId: customer._id, employeeId: employee._id, recordedBy: employee._id, status: "approved" });
    await Expense.create({ kind: "claim", date: new Date("2026-11-13T06:00:00Z"), amount: 7000, category: "tools", paymentMode: "cash", employeeId: employee._id, recordedBy: employee._id, status: "pending" });
    await Expense.create({ kind: "claim", date: new Date("2026-11-14T06:00:00Z"), amount: 800, category: "tools", paymentMode: "cash", employeeId: employee._id, recordedBy: employee._id, status: "rejected" });

    const response = await adminAgent.get("/api/v1/expenses/summary");
    expect(response.status).toBe(200);
    const data = response.body.data;

    expect(data.totals).toEqual({ moneyIn: 105000, moneyOut: 40000, net: 65000 });
    expect(data.moneyInBreakdown).toEqual({ projectReceipts: 100000, otherPayments: 5000 });
    expect(data.byMonth).toEqual([
      { month: "2026-12", moneyIn: 5000, moneyOut: 40000, net: -35000 },
      { month: "2026-11", moneyIn: 100000, moneyOut: 0, net: 100000 },
    ]);
    expect(data.byCategory.find((row) => row.category === "material")).toMatchObject({ total: 40000, count: 1 });
    expect(data.byCategory.find((row) => row.category === "tools")).toMatchObject({ total: 0, count: 0 });
    expect(data.byCustomer.find((row) => row.name === "Sharma Residence")).toMatchObject({ moneyIn: 100000, moneyOut: 40000, net: 60000 });
    expect(data.byCustomer.find((row) => row.name === "Walk-in (no account)")).toMatchObject({ moneyIn: 5000, moneyOut: 0 });
    expect(data.byProject).toEqual([
      expect.objectContaining({ name: "Sharma 5 kW rooftop", customerName: "Sharma Residence", moneyOut: 40000 }),
    ]);

    const december = (await adminAgent.get("/api/v1/expenses/summary?from=2026-12-01&to=2026-12-31")).body.data;
    expect(december.totals).toEqual({ moneyIn: 5000, moneyOut: 40000, net: -35000 });
    expect(december.moneyInBreakdown).toEqual({ projectReceipts: 0, otherPayments: 5000 });
  });
});

describe("exports through the report service", () => {
  it("expenses as Excel and PDF, scoped like the list", async () => {
    await claim(employeeAgent);
    const xlsx = await employeeAgent.post("/api/v1/reports/generate").send({ module: "expenses", format: "xlsx", filters: { scope: "own" } });
    expect(xlsx.status).toBe(200);
    const pdf = await employeeAgent.post("/api/v1/reports/generate").send({ module: "expenses", format: "pdf", filters: { scope: "own" } });
    expect(pdf.status).toBe(200);
    expect((await employeeAgent.post("/api/v1/reports/generate").send({ module: "expenses", format: "pdf", filters: { scope: "all" } })).status).toBe(403);
  });

  it("Money In vs Out: admin only", async () => {
    const ok = await adminAgent.post("/api/v1/reports/generate").send({ module: "moneyInOut", format: "pdf", filters: { from: "2026-11-01", to: "2026-12-31" } });
    expect(ok.status).toBe(200);
    expect((await managerAgent.post("/api/v1/reports/generate").send({ module: "moneyInOut", format: "xlsx" })).status).toBe(403);
    expect((await adminAgent.post("/api/v1/reports/generate").send({ module: "moneyInOut", format: "xlsx", filters: { from: "1 Dec" } })).status).toBe(400);
  });
});

// Owner, 15 Dec 2026 (item 9): the office files a claim for a staff member.
describe("a claim filed on behalf of someone", () => {
  let accountsAgent, accounts;

  beforeAll(async () => {
    accounts = (
      await adminAgent
        .post("/api/v1/auth/register")
        .send({ password: "Password123", name: "Accounts Two", email: "acc2@test.local", role: "accountant" })
        .expect(201)
    ).body.data;
    accountsAgent = await loginAsAgent(app, "acc2@test.local", "Password123");
  });

  it("the admin and the accountant can; the claim is the staff member's, waits for approval, and says who entered it", async () => {
    for (const [agent, name] of [[adminAgent, "Owner"], [accountsAgent, "Accounts Two"]]) {
      const response = await claim(agent, { employeeId: employee._id, customerId: otherCustomer._id });
      expect(response.status).toBe(201);
      expect(response.body.data).toMatchObject({ kind: "claim", status: "pending" });
      expect(response.body.data.employeeId.name).toBe("Field Tech");
      expect(response.body.data.recordedBy.name).toBe(name);
      expect(response.body.data.customerId.companyName).toBe("Gupta Farm");
    }
    const mine = await employeeAgent.get("/api/v1/expenses");
    expect(mine.body.data.items).toHaveLength(2);
  });

  it("the accountant can link any project", async () => {
    const response = await claim(accountsAgent, { employeeId: otherEmployee._id, projectId: project._id });
    expect(response.status).toBe(201);
    expect(response.body.data.projectId.name).toBe("Sharma 5 kW rooftop");
  });

  it("an employee and a manager cannot file for someone else", async () => {
    for (const agent of [employeeAgent, managerAgent]) {
      const response = await claim(agent, { employeeId: otherEmployee._id });
      expect(response.status).toBe(403);
      expect(response.body.message).toBe("You can only claim for yourself.");
    }
    // Even their own team member: a manager approves, the office enters.
    expect((await claim(managerAgent, { employeeId: employee._id })).status).toBe(403);
    expect(await Expense.countDocuments()).toBe(0);
    expect(uploadExpenseReceipt).not.toHaveBeenCalled();
    // Naming yourself is your own claim, as always.
    expect((await claim(employeeAgent, { employeeId: employee._id })).status).toBe(201);
  });

  it("refuses someone who is not active staff", async () => {
    const { default: User } = await import("../user/user.model.js");
    const portal = await createUserDirectly({ name: "Portal", email: "portal@test.local", password: "Password123", role: "customer" });
    const left = await createUserDirectly({ name: "Left", email: "left@test.local", password: "Password123", role: "employee" });
    await User.updateOne({ _id: left._id }, { isActive: false });
    for (const employeeId of [portal._id, left._id, "nonsense", "65f000000000000000000000"]) {
      const response = await claim(adminAgent, { employeeId });
      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Pick a staff member from the list.");
    }
  });

  it("nobody approves or rejects their own claim, whoever entered it — not even the admin", async () => {
    const forAdmin = (await claim(accountsAgent, { employeeId: admin._id })).body.data;
    const denied = await adminAgent.post(`/api/v1/expenses/${forAdmin._id}/approve`);
    expect(denied.status).toBe(403);
    expect(denied.body.message).toBe("You cannot approve your own claim.");
    expect((await accountsAgent.post(`/api/v1/expenses/${forAdmin._id}/approve`)).status).toBe(200);

    const forAccounts = (await claim(adminAgent, { employeeId: accounts._id })).body.data;
    expect((await accountsAgent.post(`/api/v1/expenses/${forAccounts._id}/approve`)).status).toBe(403);
    expect((await accountsAgent.post(`/api/v1/expenses/${forAccounts._id}/reject`).send({ reason: "x" })).status).toBe(403);
    expect((await adminAgent.post(`/api/v1/expenses/${forAccounts._id}/approve`)).status).toBe(200);
  });

  it("tells the staff member, and their manager", async () => {
    await claim(accountsAgent, { employeeId: employee._id });
    const toEmployee = await Notification.findOne({ userId: employee._id });
    expect(toEmployee.message).toBe("Accounts Two entered a claim for you: ₹450, Fuel / Travel");
    const toManager = await Notification.findOne({ userId: manager._id });
    expect(toManager.message).toBe("Field Tech claimed ₹450 for Fuel / Travel");
    expect(await Notification.countDocuments({ userId: accounts._id })).toBe(0);
  });

  it("takes a photo or a PDF up to 5 MB, and still needs a receipt", async () => {
    const pdf = await claim(adminAgent, { employeeId: employee._id }, { file: PDF });
    expect(pdf.status).toBe(201);
    expect(uploadExpenseReceipt).toHaveBeenCalledWith(expect.any(Buffer), "application/pdf");
    // An installed app draws receiptUrl as a picture, so a PDF has its own link.
    expect(pdf.body.data.receiptUrl).toBeNull();
    expect(pdf.body.data.receiptPdfUrl).toMatch(/^https:\/\/signed\.test\//);
    expect(pdf.body.data.hasReceipt).toBe(true);

    const big = Buffer.concat([JPEG, Buffer.alloc(5 * 1024 * 1024)]);
    const tooBig = await claim(adminAgent, { employeeId: employee._id }, { file: big });
    expect(tooBig.status).toBe(400);
    expect(tooBig.body.message).toBe("The receipt must be smaller than 5 MB.");

    const text = await claim(adminAgent, { employeeId: employee._id }, { file: TEXT });
    expect(text.status).toBe(400);
    expect(text.body.message).toBe("The receipt must be a photo (JPEG, PNG or WebP) or a PDF.");
    expect((await claim(adminAgent, { employeeId: employee._id }, { file: null })).status).toBe(400);
    expect(await Expense.countDocuments()).toBe(1);
  });
});
