import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { loginAsAgent, createUserDirectly } from "../../../tests/helpers/authHelpers.js";

// Owner, 2026-12-11 — the AMC tab: cleanings per year and cleaning staff on
// each AMC; a reminder to the admins 30 days before an AMC ends and before a
// customer's system warranty ends (commissioning date + years, computed, never
// stored); optional auto-scheduling of cleaning visits (default OFF).

let app;
let AMC, Customer, Notification, Service, User, ReminderLog;
let runAmcDailyJobs, cleaningDueDates, systemWarrantyEnd;
let admin, admin2, cleanerA, cleanerB, sales;
let adminAgent, salesAgent;

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2027-03-01T04:00:00.000Z");
const days = (count, from = NOW) => new Date(from.getTime() + count * DAY);

async function customer(fields = {}) {
  return Customer.create({ companyName: "Gupta Industries", ownerId: admin._id, projectManagerId: admin._id, ...fields });
}

async function amc(fields = {}) {
  const owner = fields.customerId ? null : await customer();
  return AMC.create({
    customerId: owner?._id,
    amount: 12000,
    startDate: days(-300),
    renewalDate: days(65),
    createdFromFlow: "existing_customer",
    ...fields,
  });
}

beforeAll(async () => {
  await startTestDatabase();
  process.env.CRON_SECRET = "test-cron-secret";
  app = await getTestApp();
  ({ default: AMC } = await import("./amc.model.js"));
  ({ default: ReminderLog } = await import("./reminderLog.model.js"));
  ({ default: Customer } = await import("../customer/customer.model.js"));
  ({ default: Notification } = await import("../notification/notification.model.js"));
  ({ default: Service } = await import("../service/service.model.js"));
  ({ default: User } = await import("../user/user.model.js"));
  ({ runAmcDailyJobs, cleaningDueDates, systemWarrantyEnd } = await import("./amcReminders.service.js"));
  await ReminderLog.init();

  admin = await createUserDirectly({ name: "Vinay Gupta", email: "vinay@amcp.local", password: "AdminPass123!", role: "admin" });
  admin2 = await createUserDirectly({ name: "Second Admin", email: "admin2@amcp.local", password: "AdminPass123!", role: "admin" });
  cleanerA = await createUserDirectly({ name: "Cleaner Amit", email: "amit@amcp.local", password: "Password123", role: "employee" });
  cleanerB = await createUserDirectly({ name: "Cleaner Bablu", email: "bablu@amcp.local", password: "Password123", role: "employee" });
  sales = await createUserDirectly({ name: "Sales Sonu", email: "sonu@amcp.local", password: "Password123", role: "sales_associate" });
  adminAgent = await loginAsAgent(app, "vinay@amcp.local", "AdminPass123!");
  salesAgent = await loginAsAgent(app, "sonu@amcp.local", "Password123");
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await AMC.deleteMany({});
  await Customer.deleteMany({});
  await Notification.deleteMany({});
  await Service.deleteMany({});
  await ReminderLog.deleteMany({});
  await AMC.db.collection("amcsettings").deleteMany({});
});

describe("AMC cleanings per year and cleaning staff", () => {
  it("saves them on create, returns the staff names, and keeps older records readable", async () => {
    const owner = await customer();
    const created = await adminAgent
      .post("/api/v1/amc")
      .send({
        flow: "existing_customer",
        customerId: owner._id,
        amount: 15000,
        startDate: "2027-01-01",
        renewalDate: "2028-01-01",
        cleaningsPerYear: 4,
        cleaningStaffIds: [cleanerA._id, cleanerB._id],
      })
      .expect(201);
    expect(created.body.data).toMatchObject({ cleaningsPerYear: 4, customerName: "Gupta Industries" });
    expect(created.body.data.cleaningStaff.map((person) => person.name).sort()).toEqual(["Cleaner Amit", "Cleaner Bablu"]);

    // An older record, stored before these fields existed.
    await AMC.collection.insertOne({
      customerId: owner._id,
      amount: 9000,
      startDate: new Date("2026-01-01"),
      renewalDate: new Date("2027-01-01"),
      status: "expired",
      createdFromFlow: "existing_customer",
    });

    const rows = (await adminAgent.get("/api/v1/amc").expect(200)).body.data;
    expect(rows).toHaveLength(2);
    const old = rows.find((row) => row.amount === 9000);
    expect(old).toMatchObject({ cleaningsPerYear: null, cleaningStaffIds: [], cleaningStaff: [] });

    const active = (await adminAgent.get("/api/v1/amc?status=active").expect(200)).body.data;
    expect(active.map((row) => row.amount)).toEqual([15000]);
  });

  it("updates them, refuses unknown or inactive staff, and validates the count", async () => {
    const record = await amc();
    const updated = await adminAgent
      .patch(`/api/v1/amc/${record._id}`)
      .send({ cleaningsPerYear: 2, cleaningStaffIds: [cleanerA._id] })
      .expect(200);
    expect(updated.body.data.cleaningStaff).toEqual([{ _id: String(cleanerA._id), name: "Cleaner Amit" }]);

    await User.updateOne({ _id: cleanerB._id }, { $set: { isActive: false } });
    await adminAgent.patch(`/api/v1/amc/${record._id}`).send({ cleaningStaffIds: [cleanerB._id] }).expect(400);
    await User.updateOne({ _id: cleanerB._id }, { $set: { isActive: true } });

    await adminAgent.patch(`/api/v1/amc/${record._id}`).send({ cleaningsPerYear: 2.5 }).expect(400);
    await adminAgent.patch(`/api/v1/amc/${record._id}`).send({ cleaningsPerYear: 60 }).expect(400);
    await adminAgent.patch(`/api/v1/amc/${record._id}`).send({ cleaningStaffIds: ["not-an-id"] }).expect(400);
  });

  it("carries the cleaning plan over on renewal", async () => {
    const record = await amc({ cleaningsPerYear: 3, cleaningStaffIds: [cleanerA._id] });
    const renewed = (await adminAgent.post(`/api/v1/amc/${record._id}/renew`).send({}).expect(201)).body.data;
    expect(renewed.cleaningsPerYear).toBe(3);
    expect(renewed.cleaningStaff.map((person) => person.name)).toEqual(["Cleaner Amit"]);
  });

  it("lists who can be picked as cleaning staff", async () => {
    const people = (await adminAgent.get("/api/v1/amc/cleaning-staff").expect(200)).body.data;
    expect(people.map((person) => person.name)).toEqual(expect.arrayContaining(["Cleaner Amit", "Cleaner Bablu"]));
  });
});

describe("AMC settings — auto-scheduling switch", () => {
  it("is OFF by default and only an admin can change it", async () => {
    expect((await adminAgent.get("/api/v1/amc/settings").expect(200)).body.data.autoScheduleCleaning).toBe(false);
    await salesAgent.put("/api/v1/amc/settings").send({ autoScheduleCleaning: true }).expect(403);
    await adminAgent.put("/api/v1/amc/settings").send({ autoScheduleCleaning: "yes" }).expect(400);
    const saved = await adminAgent.put("/api/v1/amc/settings").send({ autoScheduleCleaning: true }).expect(200);
    expect(saved.body.data.autoScheduleCleaning).toBe(true);
    expect((await adminAgent.get("/api/v1/amc/settings").expect(200)).body.data.autoScheduleCleaning).toBe(true);
  });
});

describe("AMC renewal reminder — 30 days before the end", () => {
  it("tells every active admin once, with in-app notification", async () => {
    const due = await amc({ renewalDate: days(20) });
    await amc({ renewalDate: days(45) }); // too early
    await amc({ renewalDate: days(10), status: "expired" }); // already dealt with
    await amc({ renewalDate: days(-3) }); // already past

    const first = await runAmcDailyJobs(NOW);
    expect(first.amcReminders).toBe(1);
    const second = await runAmcDailyJobs(days(1));
    expect(second.amcReminders).toBe(0);

    for (const person of [admin, admin2]) {
      const notes = await Notification.find({ userId: person._id, type: "amc_renewal_due" }).lean();
      expect(notes).toHaveLength(1);
      expect(notes[0].message).toContain("Gupta Industries");
      expect(notes[0].message).toContain("in 20 days");
      expect(String(notes[0].relatedEntity.id)).toBe(String(due._id));
    }
    expect(await Notification.countDocuments({ userId: sales._id })).toBe(0);
  });

  it("reminds again when the end date is changed", async () => {
    const record = await amc({ renewalDate: days(20) });
    await runAmcDailyJobs(NOW);
    await AMC.updateOne({ _id: record._id }, { $set: { renewalDate: days(25) } });
    expect((await runAmcDailyJobs(NOW)).amcReminders).toBe(1);
  });
});

describe("System warranty — end = commissioning date + years, reminder 30 days before", () => {
  it("computes the end date by the calendar", () => {
    expect(systemWarrantyEnd(new Date("2022-03-15T00:00:00Z"), 5).toISOString()).toBe("2027-03-15T00:00:00.000Z");
    expect(systemWarrantyEnd(null, 5)).toBeNull();
    expect(systemWarrantyEnd(new Date("2022-03-15T00:00:00Z"), undefined)).toBeNull();
    expect(systemWarrantyEnd(new Date("2022-03-15T00:00:00Z"), 0)).toBeNull();
  });

  it("tells the admins once and never writes to the customer", async () => {
    const commissioned = new Date("2022-03-15T00:00:00Z"); // + 5 years = 15 Mar 2027, 14 days after NOW
    const due = await customer({ companyName: "Sharma Farms", commissioningDate: commissioned, systemWarrantyYears: 5 });
    await customer({ companyName: "Later Ltd", commissioningDate: commissioned, systemWarrantyYears: 10 });
    await customer({ companyName: "No Years Ltd", commissioningDate: commissioned });
    await customer({ companyName: "No Date Ltd", systemWarrantyYears: 5 });
    const before = await Customer.collection.findOne({ _id: due._id });

    expect((await runAmcDailyJobs(NOW)).warrantyReminders).toBe(1);
    expect((await runAmcDailyJobs(days(2))).warrantyReminders).toBe(0);

    const notes = await Notification.find({ type: "warranty_ending" }).lean();
    expect(notes).toHaveLength(2); // two admins
    expect(notes[0].message).toBe("System warranty for Sharma Farms ends on 15 Mar 2027 (in 14 days).");
    expect(notes[0].relatedEntity.module).toBe("customers");

    const after = await Customer.collection.findOne({ _id: due._id });
    expect(after).toEqual(before);
  });
});

describe("Cleaning visits — auto-scheduling", () => {
  it("spreads the visits evenly from the start date", () => {
    const dates = cleaningDueDates(new Date("2027-01-10T00:00:00Z"), new Date("2028-01-10T00:00:00Z"), 4);
    expect(dates.map((date) => date.toISOString().slice(0, 10))).toEqual(["2027-01-10", "2027-04-10", "2027-07-10", "2027-10-10"]);
    expect(cleaningDueDates(new Date("2027-01-10T00:00:00Z"), new Date("2028-01-10T00:00:00Z"), 5)).toHaveLength(5);
    expect(cleaningDueDates(new Date("2027-01-10T00:00:00Z"), new Date("2028-01-10T00:00:00Z"), 0)).toEqual([]);
  });

  it("does nothing while the switch is OFF (the default)", async () => {
    await amc({ startDate: days(3), renewalDate: days(368), cleaningsPerYear: 4, cleaningStaffIds: [cleanerA._id] });
    const result = await runAmcDailyJobs(NOW);
    expect(result).toMatchObject({ autoScheduleCleaning: false, cleaningVisits: 0 });
    expect(await Service.countDocuments({})).toBe(0);
  });

  it("when ON, creates a service for each cleaning staff member a week ahead, with a notification, once", async () => {
    await adminAgent.put("/api/v1/amc/settings").send({ autoScheduleCleaning: true }).expect(200);
    const owner = await customer({ companyName: "Sharma Farms", siteAddress: "Plot 9, Sonipat" });
    // Visits due: start (in 3 days) and every 3 months after.
    await amc({
      customerId: owner._id,
      startDate: days(3),
      renewalDate: days(368),
      cleaningsPerYear: 4,
      cleaningStaffIds: [cleanerA._id, cleanerB._id],
    });
    // No staff: never scheduled.
    await amc({ startDate: days(2), renewalDate: days(367), cleaningsPerYear: 4 });

    const first = await runAmcDailyJobs(NOW);
    expect(first).toMatchObject({ autoScheduleCleaning: true, cleaningVisits: 1, cleaningServices: 2 });
    const services = await Service.find({}).lean();
    expect(services).toHaveLength(2);
    expect(services.map((service) => String(service.assignedToId)).sort()).toEqual([String(cleanerA._id), String(cleanerB._id)].sort());
    expect(services[0].title).toBe("Panel cleaning (AMC) — Sharma Farms");
    expect(services[0].dueDate.toISOString()).toBe(days(3).toISOString());
    expect(String(services[0].createdById)).toBe(String(admin._id));

    const notes = await Notification.find({ type: "service_assigned" }).lean();
    expect(notes.map((note) => String(note.userId)).sort()).toEqual([String(cleanerA._id), String(cleanerB._id)].sort());

    // Running again (or the next day) creates nothing new.
    expect((await runAmcDailyJobs(NOW)).cleaningVisits).toBe(0);
    expect((await runAmcDailyJobs(days(1))).cleaningVisits).toBe(0);
    expect(await Service.countDocuments({})).toBe(2);
  });
});

describe("GET /amc/reminders/run — the daily cron endpoint", () => {
  it("needs the cron credential", async () => {
    await request(app).get("/api/v1/amc/reminders/run").expect(401);
    const response = await request(app)
      .get("/api/v1/amc/reminders/run")
      .set("Authorization", "Bearer test-cron-secret")
      .expect(200);
    expect(response.body.data).toMatchObject({ amcReminders: 0, warrantyReminders: 0, autoScheduleCleaning: false });
  });
});
