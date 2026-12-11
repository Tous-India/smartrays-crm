import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";

// Owner, 2026-12-11: new optional customer fields — System (text) and System
// warranty (years). Panel warranty is hidden in the web forms, but its stored
// value must never change unless it is actually sent. Existing customers get
// no new values until someone fills the edit form.

let app;
let Customer;
let admin, adminAgent;

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
  ({ default: Customer } = await import("./customer.model.js"));
  admin = await createUserDirectly({ name: "Admin", email: "admin@sysw.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@sysw.local", "AdminPass123!");
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await Customer.deleteMany({});
});

describe("Customer system and system warranty", () => {
  it("saves them from the create form, and leaves them out entirely when not given", async () => {
    const withSystem = await adminAgent
      .post("/api/v1/customers")
      .send({
        companyName: "Sharma Farms",
        projectManagerId: admin._id,
        systemDescription: "10 kW on-grid, 18 x 550 W panels",
        systemWarrantyYears: 5,
        commissioningDate: "2026-04-01",
      })
      .expect(201);
    expect(withSystem.body.data).toMatchObject({ systemDescription: "10 kW on-grid, 18 x 550 W panels", systemWarrantyYears: 5 });

    const plain = await adminAgent.post("/api/v1/customers").send({ companyName: "Plain Ltd", projectManagerId: admin._id }).expect(201);
    const stored = await Customer.collection.findOne({ _id: Customer.castObject({ _id: plain.body.data._id })._id });
    expect(stored).not.toHaveProperty("systemDescription");
    expect(stored).not.toHaveProperty("systemWarrantyYears");
  });

  it("edit sets only the fields that were sent — a hidden panel warranty stays exactly as stored", async () => {
    const panelWarrantyExpiry = new Date("2045-06-30T00:00:00.000Z");
    const customer = await Customer.create({
      companyName: "Gupta Industries",
      ownerId: admin._id,
      projectManagerId: admin._id,
      panelWarrantyExpiry,
    });

    await adminAgent
      .patch(`/api/v1/customers/${customer._id}`)
      .send({ systemDescription: "5 kW hybrid", systemWarrantyYears: 7, commissioningDate: "2025-01-15" })
      .expect(200);

    const stored = await Customer.collection.findOne({ _id: customer._id });
    expect(stored.panelWarrantyExpiry.toISOString()).toBe(panelWarrantyExpiry.toISOString());
    expect(stored).toMatchObject({ systemDescription: "5 kW hybrid", systemWarrantyYears: 7, companyName: "Gupta Industries" });
    expect(stored.commissioningDate.toISOString()).toBe("2025-01-15T00:00:00.000Z");
    // No warranty end date is stored — it is always computed.
    expect(Object.keys(stored).some((key) => /warrantyEnd/i.test(key))).toBe(false);

    // Clearing works through the same form.
    await adminAgent.patch(`/api/v1/customers/${customer._id}`).send({ systemWarrantyYears: null }).expect(200);
    expect((await Customer.collection.findOne({ _id: customer._id })).systemWarrantyYears).toBeNull();
  });

  it("refuses a warranty that is not a whole number of years from 0 to 50", async () => {
    const customer = await Customer.create({ companyName: "Gupta Industries", ownerId: admin._id, projectManagerId: admin._id });
    for (const bad of [-1, 2.5, 51, "five", ""]) {
      await adminAgent.patch(`/api/v1/customers/${customer._id}`).send({ systemWarrantyYears: bad }).expect(400);
    }
    expect(await Customer.collection.findOne({ _id: customer._id })).not.toHaveProperty("systemWarrantyYears");
  });
});
