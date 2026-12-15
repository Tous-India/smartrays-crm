import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { loginAsAgent, createUserDirectly } from "../../../tests/helpers/authHelpers.js";

// Owner, 15 Dec 2026 — an AMC covers more than panel cleaning: "services
// included", each with its own visits per year and (optionally) its own staff
// member. An AMC saved before this has no `servicesIncluded` and must behave
// exactly as it did: panel cleaning at its cleanings per year.

let app;
let AMC, Customer, Notification, Service, User, ReminderLog;
let runAmcDailyJobs;
let admin, cleanerA, cleanerB, engineer, salesOne;
let adminAgent, salesAgent;

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2027-03-01T04:00:00.000Z");
const days = (count, from = NOW) => new Date(from.getTime() + count * DAY);

async function customer(fields = {}) {
  return Customer.create({ companyName: "Sharma Farms", ownerId: admin._id, projectManagerId: admin._id, ...fields });
}

/** Written straight to the collection: exactly the shape saved before 15 Dec. */
async function oldShapeAmc(fields = {}) {
  const owner = await customer();
  const { insertedId } = await AMC.collection.insertOne({
    customerId: owner._id,
    amount: 12000,
    startDate: days(3),
    renewalDate: days(368),
    status: "active",
    createdFromFlow: "existing_customer",
    previousAmcId: null,
    cleaningsPerYear: 4,
    cleaningStaffIds: [cleanerA._id, cleanerB._id],
    createdAt: days(-1),
    updatedAt: days(-1),
    __v: 0,
    ...fields,
  });
  return insertedId;
}

async function createAmc(servicesIncluded, fields = {}) {
  const owner = await customer();
  return adminAgent.post("/api/v1/amc").send({
    flow: "existing_customer",
    customerId: owner._id,
    amount: 20000,
    startDate: days(3),
    renewalDate: days(368),
    cleaningStaffIds: [cleanerA._id],
    servicesIncluded,
    ...fields,
  });
}

const switchOn = () => adminAgent.put("/api/v1/amc/settings").send({ autoScheduleCleaning: true }).expect(200);

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
  ({ default: AMC } = await import("./amc.model.js"));
  ({ default: ReminderLog } = await import("./reminderLog.model.js"));
  ({ default: Customer } = await import("../customer/customer.model.js"));
  ({ default: Notification } = await import("../notification/notification.model.js"));
  ({ default: Service } = await import("../service/service.model.js"));
  ({ default: User } = await import("../user/user.model.js"));
  ({ runAmcDailyJobs } = await import("./amcReminders.service.js"));
  await ReminderLog.init();

  admin = await createUserDirectly({ name: "Vinay Gupta", email: "vinay@amcs.local", password: "AdminPass123!", role: "admin" });
  cleanerA = await createUserDirectly({ name: "Cleaner Amit", email: "amit@amcs.local", password: "Password123", role: "employee" });
  cleanerB = await createUserDirectly({ name: "Cleaner Bablu", email: "bablu@amcs.local", password: "Password123", role: "employee" });
  engineer = await createUserDirectly({ name: "Engineer Esha", email: "esha@amcs.local", password: "Password123", role: "employee" });
  salesOne = await createUserDirectly({ name: "Sales Sonu", email: "sonu@amcs.local", password: "Password123", role: "sales_associate", permissions: { amc: { view: true } } });
  adminAgent = await loginAsAgent(app, "vinay@amcs.local", "AdminPass123!");
  salesAgent = await loginAsAgent(app, "sonu@amcs.local", "Password123");
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  for (const model of [AMC, Customer, Notification, Service, ReminderLog]) await model.deleteMany({});
  await AMC.db.collection("amcsettings").deleteMany({});
  await User.updateMany({}, { $set: { isActive: true } });
});

describe("AMC services included — saving", () => {
  it("saves each service with its visits, staff member and note, and returns names", async () => {
    const created = await createAmc([
      { type: "panel_cleaning", visitsPerYear: 4 },
      { type: "inverter_check", visitsPerYear: 2, staffId: engineer._id },
      { type: "breakdown_support", visitsPerYear: 0 },
      { type: "other", visitsPerYear: 1, note: "Battery top-up" },
    ]);
    expect(created.status).toBe(201);
    const services = created.body.data.servicesIncluded;
    expect(services.map((item) => [item.type, item.label, item.visitsPerYear])).toEqual([
      ["panel_cleaning", "Panel cleaning", 4],
      ["inverter_check", "Inverter check", 2],
      ["breakdown_support", "Breakdown support", 0],
      ["other", "Battery top-up", 1],
    ]);
    expect(services[1]).toMatchObject({ staffId: String(engineer._id), staffName: "Engineer Esha" });
    expect(services[0]).toMatchObject({ staffId: null, staffName: null });
    // The older field follows panel cleaning, for screens that still read it.
    expect(created.body.data.cleaningsPerYear).toBe(4);
  });

  it("refuses wrong input in plain words", async () => {
    const bad = [
      [[], /at least one service/],
      ["panel_cleaning", /at least one service/],
      [[{ type: "seo", visitsPerYear: 1 }], /not a service/],
      [[{ type: "inverter_check", visitsPerYear: 1 }, { type: "inverter_check", visitsPerYear: 2 }], /only once/],
      [[{ type: "inverter_check", visitsPerYear: 53 }], /0 to 52/],
      [[{ type: "inverter_check", visitsPerYear: 1.5 }], /0 to 52/],
      [[{ type: "other", visitsPerYear: 1, note: "  " }], /Other/],
      [[{ type: "inverter_check", visitsPerYear: 1, staffId: "nope" }], /staff member/],
    ];
    for (const [servicesIncluded, message] of bad) {
      const response = await createAmc(servicesIncluded);
      expect(response.status).toBe(400);
      expect(response.body.message).toMatch(message);
    }
    await User.updateOne({ _id: engineer._id }, { $set: { isActive: false } });
    expect((await createAmc([{ type: "inverter_check", visitsPerYear: 1, staffId: engineer._id }])).status).toBe(400);
    expect(await AMC.countDocuments({})).toBe(0);
  });

  it("edits them, keeps them on an unrelated edit, and follows an older client's cleanings per year", async () => {
    const id = (await createAmc([{ type: "panel_cleaning", visitsPerYear: 4 }, { type: "inverter_check", visitsPerYear: 2 }])).body.data._id;
    const visits = (body) => body.data.servicesIncluded.map((item) => [item.type, item.visitsPerYear]);

    const amount = await adminAgent.patch(`/api/v1/amc/${id}`).send({ amount: 500 }).expect(200);
    expect(visits(amount.body)).toEqual([["panel_cleaning", 4], ["inverter_check", 2]]);

    const older = await adminAgent.patch(`/api/v1/amc/${id}`).send({ cleaningsPerYear: 6 }).expect(200);
    expect(visits(older.body)).toEqual([["panel_cleaning", 6], ["inverter_check", 2]]);

    const edited = await adminAgent.patch(`/api/v1/amc/${id}`).send({ servicesIncluded: [{ type: "generation_report", visitsPerYear: 12 }] }).expect(200);
    expect(visits(edited.body)).toEqual([["generation_report", 12]]);
    expect(edited.body.data.cleaningsPerYear).toBeNull();
  });

  it("carries the services over on renewal", async () => {
    const id = (await createAmc([{ type: "inverter_check", visitsPerYear: 2, staffId: engineer._id }])).body.data._id;
    const renewed = await adminAgent.post(`/api/v1/amc/${id}/renew`).send({}).expect(201);
    expect(renewed.body.data.servicesIncluded).toMatchObject([{ type: "inverter_check", visitsPerYear: 2, staffName: "Engineer Esha" }]);
  });
});

describe("AMC services included — automatic visits", () => {
  it("makes visits per service at its own frequency, for the right staff, once", async () => {
    await switchOn();
    const id = (
      await createAmc([
        { type: "panel_cleaning", visitsPerYear: 4 },
        { type: "inverter_check", visitsPerYear: 2, staffId: engineer._id },
        { type: "breakdown_support", visitsPerYear: 0 },
        { type: "other", visitsPerYear: 1, note: "Battery top-up" },
      ])
    ).body.data._id;

    // Every day for a whole year, each day run twice.
    for (let day = 0; day <= 368; day += 1) {
      await runAmcDailyJobs(days(day));
      await runAmcDailyJobs(days(day));
    }

    const made = await Service.find({}).sort({ dueDate: 1 }).lean();
    const count = (type) => made.filter((service) => service.serviceType === type);
    expect(made.every((service) => String(service.amcId) === id)).toBe(true);
    expect(count("panel_cleaning")).toHaveLength(4);
    expect(count("panel_cleaning").every((service) => String(service.assignedToId) === String(cleanerA._id))).toBe(true);
    expect(count("inverter_check").map((service) => service.dueDate.toISOString())).toEqual([
      "2027-03-04T04:00:00.000Z",
      "2027-09-04T04:00:00.000Z",
    ]);
    expect(count("inverter_check").every((service) => String(service.assignedToId) === String(engineer._id))).toBe(true);
    expect(count("inverter_check")[0].title).toBe("Inverter check (AMC) — Sharma Farms");
    expect(count("breakdown_support")).toHaveLength(0);
    expect(count("other")).toHaveLength(1);
    expect(count("other")[0].title).toBe("Battery top-up (AMC) — Sharma Farms");
    expect(made).toHaveLength(7);

    const notes = await Notification.find({ userId: engineer._id, type: "service_assigned" }).lean();
    expect(notes).toHaveLength(2);
    expect(notes[0].message).toBe("AMC visit (Inverter check) for Sharma Farms on 4 Mar 2027 has been added to your services.");
  }, 120000);

  it("gives a service to the AMC's own staff when its staff member has left", async () => {
    await switchOn();
    await createAmc([{ type: "inverter_check", visitsPerYear: 1, staffId: engineer._id }]);
    await User.updateOne({ _id: engineer._id }, { $set: { isActive: false } });
    await runAmcDailyJobs(NOW);
    const made = await Service.find({}).lean();
    expect(made.map((service) => String(service.assignedToId))).toEqual([String(cleanerA._id)]);
  });

  it("does not repeat a cleaning already made when the services are added to an older AMC", async () => {
    await switchOn();
    const id = await oldShapeAmc();
    expect((await runAmcDailyJobs(NOW)).cleaningVisits).toBe(1);
    await adminAgent
      .patch(`/api/v1/amc/${id}`)
      .send({ servicesIncluded: [{ type: "panel_cleaning", visitsPerYear: 4 }, { type: "earthing_wiring_check", visitsPerYear: 1, staffId: engineer._id }] })
      .expect(200);
    const again = await runAmcDailyJobs(NOW);
    expect(again).toMatchObject({ cleaningVisits: 0, otherVisits: 1 });
    expect(await Service.countDocuments({ serviceType: "panel_cleaning" })).toBe(2);
    expect(await Service.countDocuments({ serviceType: "earthing_wiring_check" })).toBe(1);
  });
});

describe("A soft-deleted AMC", () => {
  it("makes no visits, sends no renewal reminder and shows no history", async () => {
    await switchOn();
    const id = (await createAmc([{ type: "inverter_check", visitsPerYear: 2, staffId: engineer._id }], { startDate: days(-346), renewalDate: days(19) })).body.data._id;
    const cleaning = await oldShapeAmc();
    await AMC.updateMany({ _id: { $in: [id, cleaning] } }, { $set: { isDeleted: true } });

    expect(await runAmcDailyJobs(NOW)).toMatchObject({ amcReminders: 0, cleaningVisits: 0, otherVisits: 0 });
    expect(await Service.countDocuments({})).toBe(0);
    await adminAgent.get(`/api/v1/amc/${id}/visits`).expect(404);
  });
});

describe("An AMC saved before services included", () => {
  it("reads as panel cleaning, and neither reading nor the daily run writes to it", async () => {
    await switchOn();
    const id = await oldShapeAmc();
    const before = await AMC.collection.findOne({ _id: id });

    const [row] = (await adminAgent.get("/api/v1/amc").expect(200)).body.data;
    expect(row.servicesIncluded).toEqual([
      { type: "panel_cleaning", label: "Panel cleaning", visitsPerYear: 4, staffId: null, staffName: null, note: "" },
    ]);
    expect(row.cleaningsPerYear).toBe(4);

    const run = await runAmcDailyJobs(NOW);
    expect(run).toMatchObject({ cleaningVisits: 1, cleaningServices: 2, otherVisits: 0 });
    await runAmcDailyJobs(NOW);

    const made = await Service.find({}).lean();
    expect(made).toHaveLength(2);
    expect(made.map((service) => String(service.assignedToId)).sort()).toEqual([String(cleanerA._id), String(cleanerB._id)].sort());
    expect(made[0]).toMatchObject({
      title: "Panel cleaning (AMC) — Sharma Farms",
      description: "AMC cleaning visit, scheduled automatically.",
      dueDate: days(3),
      serviceType: "panel_cleaning",
    });
    const [log] = await ReminderLog.find({}).lean();
    expect(log).toMatchObject({ kind: "amc_cleaning", key: "2027-03-04" });
    const note = await Notification.findOne({ type: "service_assigned" }).lean();
    expect(note.message).toBe("AMC cleaning visit for Sharma Farms on 4 Mar 2027 has been added to your services.");

    expect(await AMC.collection.findOne({ _id: id })).toEqual(before);
  });

  it("makes no visits without staff or cleanings per year, as before", async () => {
    await switchOn();
    await oldShapeAmc({ cleaningStaffIds: [] });
    await oldShapeAmc({ cleaningsPerYear: null });
    expect(await runAmcDailyJobs(NOW)).toMatchObject({ cleaningVisits: 0, otherVisits: 0 });
    expect(await Service.countDocuments({})).toBe(0);
  });

  it("stays an older record when it is renewed without choosing services", async () => {
    const id = await oldShapeAmc();
    const renewed = await adminAgent.post(`/api/v1/amc/${id}/renew`).send({}).expect(201);
    const stored = await AMC.collection.findOne({ previousAmcId: id });
    expect(String(stored._id)).toBe(renewed.body.data._id);
    expect(stored).not.toHaveProperty("servicesIncluded");
    expect(stored.cleaningsPerYear).toBe(4);
  });
});

describe("GET /amc/:id/visits — visit history per service", () => {
  it("groups past, coming and planned visits by service", async () => {
    const id = (
      await createAmc(
        [
          { type: "panel_cleaning", visitsPerYear: 4 },
          { type: "inverter_check", visitsPerYear: 2, staffId: engineer._id },
          { type: "breakdown_support", visitsPerYear: 0 },
        ],
        { startDate: new Date(Date.now() - 100 * DAY), renewalDate: new Date(Date.now() + 265 * DAY) }
      )
    ).body.data._id;
    const base = { createdById: admin._id, amcId: id };
    await Service.create({ ...base, title: "a", serviceType: "panel_cleaning", assignedToId: cleanerA._id, dueDate: new Date(Date.now() - 100 * DAY), status: "completed", completedAt: new Date(Date.now() - 99 * DAY) });
    await Service.create({ ...base, title: "b", serviceType: "panel_cleaning", assignedToId: cleanerA._id, dueDate: new Date(Date.now() - 9 * DAY) });
    await Service.create({ ...base, title: "c", serviceType: "inverter_check", assignedToId: engineer._id, dueDate: new Date(Date.now() + 2 * DAY) });
    await Service.create({ title: "not this AMC", createdById: admin._id, assignedToId: cleanerA._id });

    const { data } = (await adminAgent.get(`/api/v1/amc/${id}/visits`).expect(200)).body;
    expect(data.autoSchedule).toBe(false);
    expect(data.services.map((group) => group.type)).toEqual(["panel_cleaning", "inverter_check", "breakdown_support"]);

    const [cleaning, inverter, breakdown] = data.services;
    expect(cleaning.visits.map((visit) => visit.status)).toEqual(["completed", "overdue", "planned", "planned"]);
    expect(cleaning.visits[0].staff).toEqual([{ _id: String(cleanerA._id), name: "Cleaner Amit" }]);
    expect(cleaning.visits[2].staff).toEqual([{ _id: String(cleanerA._id), name: "Cleaner Amit" }]);
    expect(inverter.visits.map((visit) => visit.status)).toEqual(["todo", "planned"]);
    expect(inverter.visits[0].staff[0].name).toBe("Engineer Esha");
    expect(breakdown.visits).toEqual([]);
  });

  it("finds an older AMC's cleanings from the run's own log, and still shows a service that was removed", async () => {
    const id = await oldShapeAmc({ startDate: new Date(Date.now() - 30 * DAY), renewalDate: new Date(Date.now() + 335 * DAY) });
    // Made before 15 Dec: no amcId and no serviceType on the service.
    const made = await Service.create({ title: "Panel cleaning (AMC) — Sharma Farms", createdById: admin._id, assignedToId: cleanerB._id, dueDate: new Date(Date.now() - 30 * DAY), status: "completed" });
    await ReminderLog.create({ kind: "amc_cleaning", entityId: id, key: new Date(Date.now() - 30 * DAY).toISOString().slice(0, 10), serviceIds: [made._id] });

    let data = (await adminAgent.get(`/api/v1/amc/${id}/visits`).expect(200)).body.data;
    expect(data.services).toHaveLength(1);
    expect(data.services[0].visits[0]).toMatchObject({ serviceId: String(made._id), status: "completed", staff: [{ name: "Cleaner Bablu" }] });

    await adminAgent.patch(`/api/v1/amc/${id}`).send({ servicesIncluded: [{ type: "inverter_check", visitsPerYear: 1 }] }).expect(200);
    data = (await adminAgent.get(`/api/v1/amc/${id}/visits`).expect(200)).body.data;
    expect(data.services.map((group) => [group.type, group.included])).toEqual([["inverter_check", true], ["panel_cleaning", false]]);
  });

  it("follows the AMC's own scope", async () => {
    const id = await oldShapeAmc();
    await salesAgent.get(`/api/v1/amc/${id}/visits`).expect(404);
    const own = await customer({ ownerId: salesOne._id, companyName: "Own Ltd" });
    const mine = await oldShapeAmc({ customerId: own._id });
    await salesAgent.get(`/api/v1/amc/${mine}/visits`).expect(200);
  });
});
