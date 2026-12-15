import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import mongoose from "mongoose";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import Customer from "./customer.model.js";
import Contact from "./contact.model.js";
import Contract from "./contract.model.js";
import CustomerActivity from "./customerActivity.model.js";
import Project from "../project/project.model.js";
import Payment from "../payment/payment.model.js";
import AMC from "../amc/amc.model.js";
import Lead from "../lead/lead.model.js";
import AuditLog from "../audit/auditLog.model.js";
import { softDeleteCustomersWithLinked } from "./customerCleanup.service.js";

/**
 * The owner-approved test-data cleanup (15 Dec 2026): customers and what
 * hangs off them are hidden together and can be restored together; nothing
 * leaves the database and the named customer to keep is never touched.
 */
const REASON = "cleanup by owner request 15 Dec";
const LINKED = [Project, Contract, Contact, AMC, Payment];
const ALL = [Customer, Lead, ...LINKED];
let adminAgent, admin, doomed, keep, lead, otherLead;

async function makeCustomer(name) {
  const customer = await Customer.create({ companyName: name, ownerId: admin._id, projectManagerId: admin._id });
  const customerId = customer._id;
  await Project.create({ name: `${name} project`, customerId, projectManagerId: admin._id, type: "onetime" });
  await Contract.create({ customerId, type: "onetime", amount: 500 });
  await Contact.create({ customerId, name: `${name} contact` });
  await AMC.create({ customerId, startDate: new Date(), renewalDate: new Date(Date.now() + 1e9), createdFromFlow: "existing_customer" });
  await Payment.create({ customerId, amount: 1000, date: new Date(), recordedBy: admin._id });
  return customer;
}

const rawCounts = () => Promise.all(ALL.map((model) => model.collection.countDocuments({})));
const run = (extra = {}) =>
  softDeleteCustomersWithLinked({ customerIds: [doomed._id], leadIds: [lead._id], keepCustomerIds: [keep._id], reason: REASON, ...extra });

beforeAll(async () => {
  await startTestDatabase();
  const app = await getTestApp();
  admin = await createUserDirectly({ name: "Admin", email: "admin@test.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@test.local", "AdminPass123!");
});

beforeEach(async () => {
  await Promise.all([...ALL, AuditLog, CustomerActivity].map((model) => model.collection.deleteMany({})));
  doomed = await makeCustomer("ABC Pvt ltd");
  keep = await makeCustomer("Hare Krishna Cold Store");
  lead = await Lead.create({ name: "test", clientType: "commercial", ownerId: admin._id, createdBy: admin._id });
  otherLead = await Lead.create({ name: "Real", clientType: "commercial", ownerId: admin._id, createdBy: admin._id });
});

afterAll(stopTestDatabase);

describe("softDeleteCustomersWithLinked", () => {
  it("hides the customer, its project, contract, contact, AMC, payment and the lead; raw counts do not change", async () => {
    const before = await rawCounts();

    const result = await run();

    expect(result).toEqual({ customers: 1, projects: 1, contracts: 1, contacts: 1, amcs: 1, payments: 1, leads: 1 });
    expect(await rawCounts()).toEqual(before);
    for (const model of ALL) {
      const stored = await model.collection.findOne(model === Lead ? { _id: lead._id } : model === Customer ? { _id: doomed._id } : { customerId: doomed._id });
      expect(stored.isDeleted, model.modelName).toBe(true);
      expect(stored.deletedAt, model.modelName).toBeInstanceOf(Date);
      expect(model === Payment ? stored.deletionReason : stored.deleteReason, model.modelName).toBe(REASON);
    }
  });

  it("never touches the customer to keep, its records or another lead", async () => {
    await run();
    for (const model of LINKED) {
      expect((await model.collection.findOne({ customerId: keep._id })).isDeleted, model.modelName).not.toBe(true);
    }
    expect((await Lead.collection.findOne({ _id: otherLead._id })).isDeleted).not.toBe(true);
    await expect(run({ customerIds: [doomed._id, keep._id] })).rejects.toThrow(/must be kept/);
  });

  it("stops before writing anything when the counts are not the approved ones", async () => {
    await expect(run({ expected: { customers: 1, projects: 2 } })).rejects.toThrow(/projects: expected 2, found 1/);
    expect(await Customer.collection.countDocuments({ isDeleted: true })).toBe(0);
    expect(await Payment.collection.countDocuments({ isDeleted: true })).toBe(0);
  });

  it("leaves the lists and Money In with only the kept customer's records", async () => {
    await run();
    const get = async (path) => (await adminAgent.get(`/api/v1${path}`).expect(200)).body.data;
    expect(await get("/projects")).toHaveLength(1);
    const contracts = await Contract.find({});
    expect(contracts).toHaveLength(1);
    expect(await AMC.find({})).toHaveLength(1);
    expect(await Contact.find({})).toHaveLength(1);
    const day = (offset) => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10);
    const money = await get(`/expenses/summary?from=${day(-2)}&to=${day(2)}`);
    expect(JSON.stringify(money)).not.toMatch(/ABC Pvt ltd|Deleted customer/);
  });

  it("keeps the deletion time of a payment that was already deleted", async () => {
    const old = new Date("2026-08-01T00:00:00Z");
    const payment = await Payment.create({ customerId: doomed._id, amount: 5, date: old, recordedBy: admin._id, isDeleted: true, deletedAt: old, deletionReason: "typo" });
    expect((await run()).payments).toBe(1);
    const stored = await Payment.collection.findOne({ _id: payment._id });
    expect(stored.deletedAt).toEqual(old);
    expect(stored.deletionReason).toBe("typo");
  });

  it("writes one audit row per record, named by the reason, and a second run changes nothing", async () => {
    await run();
    const rows = await AuditLog.find({ actorName: REASON });
    expect(rows).toHaveLength(7);
    expect(await run()).toEqual({ customers: 0, projects: 0, contracts: 0, contacts: 0, amcs: 0, payments: 0, leads: 0 });
    expect(await AuditLog.countDocuments({ actorName: REASON })).toBe(7);
  });

  it("restoring the customer brings back everything deleted with it, but not an older deletion", async () => {
    const old = new Date("2026-08-01T00:00:00Z");
    const typo = await Payment.create({ customerId: doomed._id, amount: 5, date: old, recordedBy: admin._id, isDeleted: true, deletedAt: old, deletionReason: "typo" });
    await run();

    await adminAgent.post(`/api/v1/customers/${doomed._id}/restore`).expect(200);

    for (const model of [Project, Contract, Contact, AMC]) {
      expect(await model.countDocuments({ customerId: doomed._id }), model.modelName).toBe(1);
    }
    expect(await Payment.countDocuments({ customerId: doomed._id, isDeleted: { $ne: true } })).toBe(1);
    expect((await Payment.collection.findOne({ _id: new mongoose.Types.ObjectId(String(typo._id)) })).isDeleted).toBe(true);
  });

  it("needs a reason", async () => {
    await expect(run({ reason: " " })).rejects.toThrow(/reason/i);
  });
});
