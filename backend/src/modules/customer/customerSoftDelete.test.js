import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import mongoose from "mongoose";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import { bufferParser } from "../../../tests/helpers/binaryResponse.js";
import Customer from "./customer.model.js";
import Contact from "./contact.model.js";
import Contract from "./contract.model.js";
import Credential from "./credential.model.js";
import Invoice from "./invoice.model.js";
import CustomerActivity from "./customerActivity.model.js";
import Project from "../project/project.model.js";
import Payment from "../payment/payment.model.js";
import AMC from "../amc/amc.model.js";

/**
 * Soft delete for customers (14 Dec 2026, after the 10 Dec bulk delete of
 * every lead on production). A delete must leave the document — and every
 * record hanging off it — in the database, write who/when, and hide the
 * customer from every read; only an admin may bulk delete, at most 20 at a
 * time, and only after typing the count.
 */

let app;
let adminAgent, salesAgent;
let admin, manager, sales;

async function clearCustomerData() {
  for (const model of [Customer, Contact, Contract, Credential, Invoice, CustomerActivity, Project, Payment, AMC]) {
    await model.collection.deleteMany({});
  }
}

async function rawCustomer(id) {
  return Customer.collection.findOne({ _id: new mongoose.Types.ObjectId(String(id)) });
}

async function createCustomer(agent, overrides = {}) {
  const response = await agent.post("/api/v1/customers").send({
    companyName: "Acme Solar",
    email: "billing@acme.test",
    phone: "9998887777",
    projectManagerId: manager._id,
    ...overrides,
  });
  expect(response.status).toBe(201);
  return response.body.data;
}

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();

  await createUserDirectly({ name: "Admin", email: "admin@test.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@test.local", "AdminPass123!");
  admin = (await adminAgent.get("/api/v1/auth/me")).body.data;

  manager = (
    await adminAgent.post("/api/v1/auth/register").send({
      name: "Manager",
      email: "manager@test.local",
      password: "Password123",
      role: "manager",
    })
  ).body.data;

  sales = (
    await adminAgent.post("/api/v1/auth/register").send({
      name: "Sales",
      email: "sales@test.local",
      password: "Password123",
      role: "sales_associate",
      managerId: manager._id,
    })
  ).body.data;
  salesAgent = await loginAsAgent(app, "sales@test.local", "Password123");
});

afterEach(async () => {
  await clearCustomerData();
});

afterAll(async () => {
  await stopTestDatabase();
});

describe("DELETE /customers/:id — soft delete", () => {
  it("keeps the document, records deletedAt/deletedBy and writes a 'deleted' activity", async () => {
    const customer = await createCustomer(salesAgent);

    const response = await salesAgent.delete(`/api/v1/customers/${customer._id}`);
    expect(response.status).toBe(200);

    const stored = await rawCustomer(customer._id);
    expect(stored).not.toBeNull();
    expect(stored.isDeleted).toBe(true);
    expect(stored.deletedAt).toBeInstanceOf(Date);
    expect(String(stored.deletedBy)).toBe(String(sales._id));

    const audit = await CustomerActivity.find({ customerId: customer._id, action: "deleted" });
    expect(audit).toHaveLength(1);
    expect(String(audit[0].performedBy)).toBe(String(sales._id));
    expect(audit[0].description).toContain("Acme Solar");
  });

  it("does not cascade: contacts, contracts, credentials, projects and payments all survive", async () => {
    const customer = await createCustomer(adminAgent);
    await adminAgent.post(`/api/v1/customers/${customer._id}/contacts`).send({ name: "Ravi", phone: "9876543210" });
    await adminAgent
      .post(`/api/v1/customers/${customer._id}/contracts`)
      .send({ type: "onetime", amount: 50000, label: "Rooftop" });
    await adminAgent
      .post(`/api/v1/customers/${customer._id}/credentials`)
      .send({ service: "Portal", username: "acme", password: "secret" });
    await Payment.create({ customerId: customer._id, date: new Date(), amount: 1000, recordedBy: admin._id });

    const before = {
      contacts: await Contact.countDocuments({ customerId: customer._id }),
      contracts: await Contract.countDocuments({ customerId: customer._id }),
      credentials: await Credential.countDocuments({ customerId: customer._id }),
      projects: await Project.countDocuments({ customerId: customer._id }),
      invoices: await Invoice.countDocuments({ customerId: customer._id }),
    };
    expect(before.contacts).toBe(1);
    expect(before.projects).toBe(1);

    await adminAgent.delete(`/api/v1/customers/${customer._id}`).expect(200);

    expect(await Contact.countDocuments({ customerId: customer._id })).toBe(before.contacts);
    expect(await Contract.countDocuments({ customerId: customer._id })).toBe(before.contracts);
    expect(await Credential.countDocuments({ customerId: customer._id })).toBe(before.credentials);
    expect(await Project.countDocuments({ customerId: customer._id })).toBe(before.projects);
    expect(await Invoice.countDocuments({ customerId: customer._id })).toBe(before.invoices);
    expect(await Payment.countDocuments({ customerId: customer._id })).toBe(1);
  });

  it("a second delete of the same customer is a 404, and does not overwrite who deleted it", async () => {
    const customer = await createCustomer(salesAgent);
    await salesAgent.delete(`/api/v1/customers/${customer._id}`).expect(200);

    const again = await adminAgent.delete(`/api/v1/customers/${customer._id}`);
    expect(again.status).toBe(404);

    const stored = await rawCustomer(customer._id);
    expect(String(stored.deletedBy)).toBe(String(sales._id));
  });
});

describe("Deleted customers are hidden from every read", () => {
  it("list, search, status filter and get-by-id", async () => {
    const kept = await createCustomer(adminAgent, { companyName: "Kept Power" });
    const gone = await createCustomer(adminAgent, { companyName: "Gone Power" });
    await adminAgent.delete(`/api/v1/customers/${gone._id}`).expect(200);

    const list = await adminAgent.get("/api/v1/customers");
    expect(list.body.data.map((c) => c._id)).toEqual([kept._id]);

    const search = await adminAgent.get("/api/v1/customers").query({ search: "Power" });
    expect(search.body.data.map((c) => c._id)).toEqual([kept._id]);

    const byStatus = await adminAgent.get("/api/v1/customers").query({ status: "active" });
    expect(byStatus.body.data.map((c) => c._id)).toEqual([kept._id]);

    expect((await adminAgent.get(`/api/v1/customers/${gone._id}`)).status).toBe(404);
    expect((await adminAgent.get(`/api/v1/customers/${gone._id}/contacts`)).status).toBe(404);
    expect((await adminAgent.patch(`/api/v1/customers/${gone._id}`).send({ industry: "X" })).status).toBe(404);
  });

  it("a sales associate's own deleted customer is hidden from them too", async () => {
    const gone = await createCustomer(salesAgent, { companyName: "Mine Gone" });
    await salesAgent.delete(`/api/v1/customers/${gone._id}`).expect(200);

    const list = await salesAgent.get("/api/v1/customers");
    expect(list.body.data).toHaveLength(0);
    expect((await salesAgent.get(`/api/v1/customers/${gone._id}`)).status).toBe(404);
  });

  it("customer analytics (growth, status split, contract value) leave deleted customers out", async () => {
    await createCustomer(adminAgent, { companyName: "Kept" });
    const gone = await createCustomer(adminAgent, { companyName: "Gone" });
    await adminAgent.post(`/api/v1/customers/${gone._id}/contracts`).send({ type: "onetime", amount: 70000 });
    await adminAgent.delete(`/api/v1/customers/${gone._id}`).expect(200);

    const split = await adminAgent.get("/api/v1/reports/analytics/customers-status-split");
    expect(split.status).toBe(200);
    expect(split.body.data.active).toBe(1);

    const growth = await adminAgent.get("/api/v1/reports/analytics/customers-growth");
    expect(growth.body.data.reduce((sum, row) => sum + row.newCustomers, 0)).toBe(1);

    const contractValue = await adminAgent.get("/api/v1/reports/analytics/customers-contract-value");
    expect(contractValue.status).toBe(200);
    expect(contractValue.body.data.reduce((sum, row) => sum + row.totalValue, 0)).toBe(0);
  });

  it("the customers export leaves deleted customers out", async () => {
    await createCustomer(adminAgent, { companyName: "Kept Export" });
    const gone = await createCustomer(adminAgent, { companyName: "Gone Export" });
    await adminAgent.delete(`/api/v1/customers/${gone._id}`).expect(200);

    const response = await adminAgent
      .post("/api/v1/reports/generate")
      .send({ module: "customers" })
      .buffer(true)
      .parse(bufferParser);
    expect(response.status).toBe(200);

    const { default: ExcelJS } = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(response.body);
    const names = [];
    workbook.worksheets[0].eachRow((row) => names.push(String(row.getCell(1).value)));
    expect(names).toContain("Kept Export");
    expect(names).not.toContain("Gone Export");
  });

  it("AMC list and AMC renewal analytics leave a deleted customer's AMC out, and no new AMC can be attached", async () => {
    const kept = await createCustomer(adminAgent, { companyName: "Kept AMC" });
    const gone = await createCustomer(adminAgent, { companyName: "Gone AMC" });
    const soon = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
    for (const customer of [kept, gone]) {
      const created = await adminAgent.post("/api/v1/amc").send({
        flow: "existing_customer",
        customerId: customer._id,
        amount: 5000,
        startDate: new Date().toISOString(),
        renewalDate: soon,
      });
      expect(created.status).toBe(201);
    }
    await adminAgent.delete(`/api/v1/customers/${gone._id}`).expect(200);

    const list = await adminAgent.get("/api/v1/amc");
    expect(list.status).toBe(200);
    expect(list.body.data.map((amc) => String(amc.customerId))).toEqual([String(kept._id)]);

    const renewals = await adminAgent.get("/api/v1/reports/analytics/amc-renewals-upcoming");
    expect(renewals.body.data.renewals.map((row) => String(row.customerId))).toEqual([String(kept._id)]);

    const attach = await adminAgent.post("/api/v1/amc").send({
      flow: "existing_customer",
      customerId: gone._id,
      startDate: new Date().toISOString(),
      renewalDate: soon,
    });
    expect(attach.status).toBe(400);
  });

  it("the daily AMC renewal reminder skips a deleted customer's AMC", async () => {
    const kept = await createCustomer(adminAgent, { companyName: "Remind Kept" });
    const gone = await createCustomer(adminAgent, { companyName: "Remind Gone" });
    const soon = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
    for (const customer of [kept, gone]) {
      await adminAgent
        .post("/api/v1/amc")
        .send({ flow: "existing_customer", customerId: customer._id, startDate: new Date().toISOString(), renewalDate: soon })
        .expect(201);
    }
    await adminAgent.delete(`/api/v1/customers/${gone._id}`).expect(200);

    const { sendAmcRenewalReminders } = await import("../amc/amcReminders.service.js");
    const sent = await sendAmcRenewalReminders(new Date(), [{ _id: admin._id }]);

    expect(sent).toBe(1);
  });

  it("complaint and service customer pickers do not offer a deleted customer", async () => {
    await createCustomer(adminAgent, { companyName: "Picker Kept" });
    const gone = await createCustomer(adminAgent, { companyName: "Picker Gone" });
    await adminAgent.delete(`/api/v1/customers/${gone._id}`).expect(200);

    const complaints = await adminAgent.get("/api/v1/complaints/customer-options").query({ search: "Picker" });
    expect(complaints.status).toBe(200);
    expect(complaints.body.data.map((c) => c.companyName)).toEqual(["Picker Kept"]);

    const services = await adminAgent.get("/api/v1/visits/customer-options");
    expect(services.status).toBe(200);
    const serviceNames = services.body.data.map((c) => c.companyName);
    expect(serviceNames).toContain("Picker Kept");
    expect(serviceNames).not.toContain("Picker Gone");
  });

  it("a project cannot be created for a deleted customer, and Payments customer-wise leaves it out", async () => {
    const kept = await createCustomer(adminAgent, { companyName: "Money Kept" });
    const gone = await createCustomer(adminAgent, { companyName: "Money Gone" });
    await adminAgent.delete(`/api/v1/customers/${gone._id}`).expect(200);

    const project = await adminAgent.post("/api/v1/projects").send({
      name: "Rooftop",
      customerId: gone._id,
      baseAmount: 100000,
      projectManagerId: manager._id,
    });
    expect(project.status).toBe(400);

    const money = await adminAgent.get("/api/v1/projects/customer-money");
    expect(money.status).toBe(200);
    const ids = money.body.data.map((row) => String(row.customerId));
    expect(ids).toContain(String(kept._id));
    expect(ids).not.toContain(String(gone._id));
  });

  it("customer-portal self-signup does not match a deleted customer's email domain", async () => {
    const gone = await createCustomer(adminAgent, { companyName: "Domain Gone", email: "office@gonedomain.test" });
    await adminAgent.delete(`/api/v1/customers/${gone._id}`).expect(200);

    const response = await adminAgent.post("/api/v1/auth/customer/signup").send({
      name: "Portal Person",
      email: "person@gonedomain.test",
      password: "Password123",
    });
    expect(response.status).toBe(400);
  });
});

describe("POST /customers/bulk — delete", () => {
  it("is admin-only: 403 for a sales associate even though their template grants customers.delete", async () => {
    const customer = await createCustomer(salesAgent);

    const response = await salesAgent
      .post("/api/v1/customers/bulk")
      .send({ ids: [customer._id], action: "delete", confirmCount: 1 });

    expect(response.status).toBe(403);
    expect((await rawCustomer(customer._id)).isDeleted).not.toBe(true);
  });

  it("rejects more than 20 ids with a clear message", async () => {
    const ids = Array.from({ length: 21 }, () => String(new mongoose.Types.ObjectId()));

    const response = await adminAgent.post("/api/v1/customers/bulk").send({ ids, action: "delete", confirmCount: 21 });

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/at most 20/i);
  });

  it("requires confirmCount equal to the number of ids", async () => {
    const one = await createCustomer(adminAgent);
    const two = await createCustomer(adminAgent);

    const missing = await adminAgent.post("/api/v1/customers/bulk").send({ ids: [one._id, two._id], action: "delete" });
    expect(missing.status).toBe(400);
    expect(missing.body.message).toMatch(/confirmCount/);

    const wrong = await adminAgent
      .post("/api/v1/customers/bulk")
      .send({ ids: [one._id, two._id], action: "delete", confirmCount: 1 });
    expect(wrong.status).toBe(400);

    const asString = await adminAgent
      .post("/api/v1/customers/bulk")
      .send({ ids: [one._id, two._id], action: "delete", confirmCount: "2" });
    expect(asString.status).toBe(400);

    expect((await rawCustomer(one._id)).isDeleted).not.toBe(true);
    expect((await rawCustomer(two._id)).isDeleted).not.toBe(true);
  });

  it("an admin with the right count soft-deletes each customer with its own audit entry", async () => {
    const one = await createCustomer(adminAgent, { companyName: "Bulk One" });
    const two = await createCustomer(adminAgent, { companyName: "Bulk Two" });

    const response = await adminAgent
      .post("/api/v1/customers/bulk")
      .send({ ids: [one._id, two._id], action: "delete", confirmCount: 2 });

    expect(response.status).toBe(200);
    expect(response.body.data.every((row) => row.success)).toBe(true);

    for (const customer of [one, two]) {
      const stored = await rawCustomer(customer._id);
      expect(stored.isDeleted).toBe(true);
      expect(String(stored.deletedBy)).toBe(String(admin._id));
      const audit = await CustomerActivity.find({ customerId: customer._id, action: "deleted" });
      expect(audit).toHaveLength(1);
      expect(audit[0].description).toMatch(/bulk/i);
    }
  });

  it("bulk activate/deactivate keep working for a non-admin with no confirmCount", async () => {
    const customer = await createCustomer(salesAgent);

    const response = await salesAgent.post("/api/v1/customers/bulk").send({ ids: [customer._id], action: "deactivate" });

    expect(response.status).toBe(200);
    expect((await rawCustomer(customer._id)).customerStatus).toBe("inactive");
  });
});

describe("Deleted customers — admin list and restore", () => {
  it("GET /customers/deleted is admin-only and lists only deleted customers with who/when", async () => {
    await createCustomer(adminAgent, { companyName: "Still Here" });
    const gone = await createCustomer(salesAgent, { companyName: "In The Bin" });
    await salesAgent.delete(`/api/v1/customers/${gone._id}`).expect(200);

    expect((await salesAgent.get("/api/v1/customers/deleted")).status).toBe(403);

    const response = await adminAgent.get("/api/v1/customers/deleted");
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].companyName).toBe("In The Bin");
    expect(response.body.data[0].deletedAt).toBeTruthy();
    expect(response.body.data[0].deletedBy._id || response.body.data[0].deletedBy).toBe(String(sales._id));
  });

  it("POST /customers/:id/restore is admin-only, brings the customer back and records restoredAt/restoredBy", async () => {
    const gone = await createCustomer(salesAgent, { companyName: "Comeback Co" });
    await salesAgent.delete(`/api/v1/customers/${gone._id}`).expect(200);

    expect((await salesAgent.post(`/api/v1/customers/${gone._id}/restore`)).status).toBe(403);

    const response = await adminAgent.post(`/api/v1/customers/${gone._id}/restore`);
    expect(response.status).toBe(200);

    const stored = await rawCustomer(gone._id);
    expect(stored.isDeleted).toBe(false);
    expect(stored.restoredAt).toBeInstanceOf(Date);
    expect(String(stored.restoredBy)).toBe(String(admin._id));

    expect((await salesAgent.get(`/api/v1/customers/${gone._id}`)).status).toBe(200);
    expect(await CustomerActivity.countDocuments({ customerId: gone._id, action: "restored" })).toBe(1);
  });

  it("restoring a customer that is not deleted is a 404", async () => {
    const live = await createCustomer(adminAgent);

    const response = await adminAgent.post(`/api/v1/customers/${live._id}/restore`);

    expect(response.status).toBe(404);
  });
});

describe("Customers stored before soft delete existed", () => {
  it("a customer with no isDeleted field at all is still listed and fetchable", async () => {
    const { insertedId } = await Customer.collection.insertOne({
      companyName: "Legacy Ltd",
      customerStatus: "active",
      ownerId: new mongoose.Types.ObjectId(String(admin._id)),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const list = await adminAgent.get("/api/v1/customers");
    expect(list.body.data.map((c) => c.companyName)).toContain("Legacy Ltd");
    expect((await adminAgent.get(`/api/v1/customers/${insertedId}`)).status).toBe(200);
  });
});
