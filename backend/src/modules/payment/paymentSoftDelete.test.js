import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import mongoose from "mongoose";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import Payment from "./payment.model.js";
import PaymentAuditLog from "./paymentAuditLog.model.js";
import Customer from "../customer/customer.model.js";
import Project from "../project/project.model.js";

/**
 * Payments were already soft-deleted with an audit log (§7.9, 2026-07-30).
 * This suite pins, read path by read path, that a deleted payment counts
 * nowhere — and adds the admin-only restore (14 Dec 2026).
 */

let app;
let adminAgent, accountantAgent;
let admin, customer;

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();

  admin = await createUserDirectly({ name: "Admin", email: "admin@test.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@test.local", "AdminPass123!");

  await adminAgent.post("/api/v1/auth/register").send({
    name: "Accountant",
    email: "accountant@test.local",
    password: "Password123",
    role: "accountant",
  });
  accountantAgent = await loginAsAgent(app, "accountant@test.local", "Password123");

  customer = await Customer.create({ companyName: "Acme Solar", ownerId: admin._id, projectManagerId: admin._id });
});

afterEach(async () => {
  await Payment.collection.deleteMany({});
  await PaymentAuditLog.collection.deleteMany({});
  await Project.collection.deleteMany({});
});

afterAll(async () => {
  await stopTestDatabase();
});

async function recordPayment(amount, extra = {}) {
  return Payment.create({ customerId: customer._id, date: new Date(), amount, recordedBy: admin._id, ...extra });
}

async function deletePayment(payment) {
  const response = await adminAgent.delete(`/api/v1/payments/${payment._id}`).send({ reason: "Entered twice" });
  expect(response.status).toBe(200);
}

describe("DELETE /payments/:id", () => {
  it("always sets isDeleted, deletedAt and deletedBy, and writes a 'deleted' audit entry", async () => {
    const payment = await recordPayment(1000);

    await deletePayment(payment);

    const stored = await Payment.collection.findOne({ _id: payment._id });
    expect(stored.isDeleted).toBe(true);
    expect(stored.deletedAt).toBeInstanceOf(Date);
    expect(String(stored.deletedBy)).toBe(String(admin._id));
    expect(await PaymentAuditLog.countDocuments({ paymentId: payment._id, action: "deleted" })).toBe(1);
  });
});

describe("A deleted payment counts nowhere", () => {
  it("GET /payments (the Payments page and the dashboard's This Month widget)", async () => {
    const kept = await recordPayment(1000);
    const gone = await recordPayment(9000);
    await deletePayment(gone);

    const response = await adminAgent.get("/api/v1/payments");

    expect(response.body.data.items.map((p) => p._id)).toEqual([String(kept._id)]);
    expect(response.body.data.total).toBe(1);
  });

  it("the Reports payments trend", async () => {
    await recordPayment(1000);
    const gone = await recordPayment(9000);
    await deletePayment(gone);

    const response = await adminAgent.get("/api/v1/reports/analytics/payments-trend");

    expect(response.status).toBe(200);
    expect(response.body.data.reduce((sum, row) => sum + row.totalAmount, 0)).toBe(1000);
  });

  it("the dashboard's Money In (expenses summary)", async () => {
    await recordPayment(1000);
    const gone = await recordPayment(9000);
    await deletePayment(gone);

    const response = await adminAgent.get("/api/v1/expenses/summary");

    expect(response.status).toBe(200);
    expect(response.body.data.totals.moneyIn).toBe(1000);
  });

  it("the customer's billing (GET /customers/:id/payments)", async () => {
    await recordPayment(1000);
    const gone = await recordPayment(9000);
    await deletePayment(gone);

    const response = await adminAgent.get(`/api/v1/customers/${customer._id}/payments`);

    expect(response.status).toBe(200);
    const items = response.body.data.items || response.body.data;
    expect(items.map((p) => p.amount)).toEqual([1000]);
  });

  it("project totals and Payments customer-wise", async () => {
    const project = await Project.create({
      name: "Rooftop",
      customerId: customer._id,
      projectManagerId: admin._id,
      baseAmount: 100000,
      type: "onetime",
      status: "active",
      createdBy: admin._id,
    });
    await recordPayment(1000, { projectId: project._id });
    const gone = await recordPayment(9000, { projectId: project._id });
    await deletePayment(gone);
    const earlierGone = await recordPayment(500);
    await deletePayment(earlierGone);

    const detail = await adminAgent.get(`/api/v1/projects/${project._id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.money.received).toBe(1000);

    const byCustomer = await adminAgent.get("/api/v1/projects/customer-money");
    const row = byCustomer.body.data.find((item) => String(item.customerId) === String(customer._id));
    expect(row.received).toBe(1000);
    expect(row.earlierPayments).toBe(0);
    expect(row.earlierPaymentCount).toBe(0);
  });
});

describe("POST /payments/:id/restore", () => {
  it("is admin-only — an accountant (who may view, create and edit payments) gets 403", async () => {
    const payment = await recordPayment(1000);
    await deletePayment(payment);

    const response = await accountantAgent.post(`/api/v1/payments/${payment._id}/restore`).send({ reason: "Mistake" });

    expect(response.status).toBe(403);
    expect((await Payment.collection.findOne({ _id: payment._id })).isDeleted).toBe(true);
  });

  it("brings the payment back into every total and writes a 'restored' audit entry", async () => {
    const payment = await recordPayment(1000);
    await deletePayment(payment);

    const response = await adminAgent.post(`/api/v1/payments/${payment._id}/restore`).send({ reason: "Deleted by mistake" });

    expect(response.status).toBe(200);
    const stored = await Payment.collection.findOne({ _id: payment._id });
    expect(stored.isDeleted).toBe(false);
    expect(stored.restoredAt).toBeInstanceOf(Date);
    expect(String(stored.restoredBy)).toBe(String(admin._id));

    const audit = await PaymentAuditLog.find({ paymentId: payment._id }).sort({ createdAt: 1 });
    expect(audit.map((entry) => entry.action)).toEqual(["deleted", "restored"]);
    expect(String(audit[1].changedBy)).toBe(String(admin._id));
    expect(audit[1].reason).toBe("Deleted by mistake");

    const list = await adminAgent.get("/api/v1/payments");
    expect(list.body.data.items.map((p) => p._id)).toEqual([String(payment._id)]);
  });

  it("works without a reason (recorded as a default)", async () => {
    const payment = await recordPayment(1000);
    await deletePayment(payment);

    const response = await adminAgent.post(`/api/v1/payments/${payment._id}/restore`);

    expect(response.status).toBe(200);
    const audit = await PaymentAuditLog.findOne({ paymentId: payment._id, action: "restored" });
    expect(audit.reason).toBeTruthy();
  });

  it("404 for a payment that is not deleted, or does not exist", async () => {
    const live = await recordPayment(1000);

    expect((await adminAgent.post(`/api/v1/payments/${live._id}/restore`)).status).toBe(404);
    expect((await adminAgent.post(`/api/v1/payments/${new mongoose.Types.ObjectId()}/restore`)).status).toBe(404);
  });
});
