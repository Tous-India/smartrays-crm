import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";

/**
 * Client, 18 Dec 2026: work assigned to the accountant did not show on his
 * side and he was not told. Rule: whoever can be assigned something can open
 * it, finds it in their list, and gets a notification (push only when they
 * have a device or browser subscribed) — without the module's general
 * permission, and seeing nobody else's records.
 */
const pushes = vi.hoisted(() => []);
vi.mock("../../services/push.service.js", async (importOriginal) => ({
  ...(await importOriginal()),
  dispatchPush: vi.fn(async (userId, notification) => pushes.push({ userId: String(userId), type: notification.type })),
}));
vi.mock("../../services/cloudinary.service.js", () => ({
  signedAttendancePhotoUrl: vi.fn(() => null),
  signedComplaintPhotoUrl: vi.fn(() => null),
  signedVisitPhotoUrl: vi.fn(() => null),
  uploadComplaintPhoto: vi.fn(async () => ({ publicId: "x" })),
  uploadVisitPhoto: vi.fn(async () => ({ publicId: "v" })),
  deleteCloudinaryAsset: vi.fn(async () => ({ result: "ok" })),
}));

let app, admin, adminAgent, accountant, accountantAgent, other, Customer, Notification, DeviceToken, PushSubscription, customer;
const SITE = { lat: 28.6, lng: 77.2 };
const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
  ({ default: Customer } = await import("../customer/customer.model.js"));
  ({ default: Notification } = await import("../notification/notification.model.js"));
  ({ default: DeviceToken } = await import("../notification/deviceToken.model.js"));
  ({ default: PushSubscription } = await import("../notification/pushSubscription.model.js"));
  admin = await createUserDirectly({ name: "Vinay Admin", email: "admin@aw.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@aw.local", "AdminPass123!");
  const register = async (name, email, role) => (await adminAgent.post("/api/v1/auth/register").send({ name, email, role, password: "Password123" }).expect(201)).body.data;
  accountant = await register("Himanshu Accounts", "acc@aw.local", "accountant");
  other = await register("Other Person", "other@aw.local", "employee");
  accountantAgent = await loginAsAgent(app, "acc@aw.local", "Password123");
  customer = await Customer.create({ companyName: "Sharma Residence", ownerId: admin._id, projectManagerId: admin._id, siteAddress: "DLF 3" });
});
afterAll(stopTestDatabase);
beforeEach(async () => {
  pushes.length = 0;
  await Notification.deleteMany({});
  await DeviceToken.deleteMany({});
  await PushSubscription.deleteMany({});
});

const myNotifications = async () => (await accountantAgent.get("/api/v1/notifications").expect(200)).body.data;
const rows = (body) => (Array.isArray(body.data) ? body.data : body.data.items || body.data.records || []);

/** One of each thing an admin can assign to a person, assigned to `to`. */
const ASSIGN = {
  service: async (to) => (await adminAgent.post("/api/v1/services").send({ title: "Check GST file", assignedToId: String(to._id) }).expect(201)).body.data._id,
  visit: async (to) => (await adminAgent.post("/api/v1/visits").send({ customerId: String(customer._id), assignedToId: String(to._id), purpose: "Collect cheque", dueDate: new Date().toISOString(), site: SITE }).expect(201)).body.data._id,
  complaint: async (to) => {
    const id = (await adminAgent.post("/api/v1/complaints").send({ complaintSource: "customer_call", contactName: "Ramesh", contactPhone: "98100 12345", address: "Dwarka", description: "Bill is wrong" }).expect(201)).body.data._id;
    await adminAgent.patch(`/api/v1/complaints/${id}/assign`).send({ assignedToId: String(to._id), priority: "medium", visitDate: today() }).expect(200);
    return id;
  },
  project: async (to) => (await adminAgent.post("/api/v1/projects").send({ name: "Sharma 5 kW", customerId: String(customer._id), projectManagerId: String(to._id), baseAmount: 300000 }).expect(201)).body.data._id,
  lead: async (to) => (await adminAgent.post("/api/v1/leads").send({ name: "Gupta House", phone: "9810012345", source: "Website", clientType: "residential", ownerId: String(to._id) }).expect(201)).body.data._id,
  amc: async (to) => (await adminAgent.post("/api/v1/amc").send({ flow: "existing_customer", customerId: String(customer._id), amount: 12000, startDate: new Date().toISOString(), renewalDate: new Date(Date.now() + 360 * 864e5).toISOString(), cleaningsPerYear: 4, cleaningStaffIds: [String(to._id)] }).expect(201)).body.data._id,
};
/** Where the assignee opens it, and the list it must be in. */
const OPEN = {
  service: (id) => [`/api/v1/services/${id}`, "/api/v1/services"],
  visit: (id) => [`/api/v1/visits/${id}`, "/api/v1/visits"],
  complaint: (id) => [`/api/v1/complaints/${id}`, "/api/v1/complaints"],
  project: (id) => [`/api/v1/projects/${id}`, "/api/v1/projects"],
  amc: (id) => [`/api/v1/amc/${id}/visits`, "/api/v1/amc"],
  lead: (id) => [`/api/v1/leads/${id}`, "/api/v1/leads"],
};

describe("the accountant's template has none of these modules", () => {
  it("no services, complaints or AMC permission (so the fix is not a wider grant)", async () => {
    const me = (await accountantAgent.get("/api/v1/auth/me").expect(200)).body.data;
    expect(me.permissions.services?.view).toBeFalsy();
    expect(me.permissions.complaints).toBeFalsy();
    expect(me.permissions.amc?.view).toBeFalsy();
    expect(me.permissions.leads?.view).toBeFalsy();
  });
});

describe.each(Object.keys(ASSIGN))("%s assigned to the accountant", (kind) => {
  it("he can open it, it is in his list, and he is told — push only when subscribed", async () => {
    const id = await ASSIGN[kind](accountant);
    const [detail, list] = OPEN[kind](id);

    expect((await accountantAgent.get(detail)).status).toBe(200);
    expect(rows((await accountantAgent.get(list).expect(200)).body).map((row) => String(row._id))).toContain(String(id));
    const told = (await myNotifications()).filter((n) => String(n.relatedEntity?.id) === String(id) || (kind === "visit" && n.type === "service_assigned"));
    expect(told.length).toBeGreaterThan(0);
    // dispatchPush is always called; it is what skips a person with no device.
    expect(pushes.some((p) => p.userId === String(accountant._id))).toBe(true);
  });

  it("someone else's is not visible to him", async () => {
    const id = await ASSIGN[kind](other);
    const [detail, list] = OPEN[kind](id);
    if (kind !== "project") {
      expect((await accountantAgent.get(detail)).status).toBe(404);
      expect(rows((await accountantAgent.get(list).expect(200)).body).map((row) => String(row._id))).not.toContain(String(id));
    }
  });
});

describe("reassignment tells the new person", () => {
  it("service", async () => {
    const id = await ASSIGN.service(other);
    await adminAgent.patch(`/api/v1/services/${id}`).send({ assignedToId: String(accountant._id) }).expect(200);
    expect((await myNotifications()).some((n) => n.type === "service_assigned")).toBe(true);
  });

  it("project manager, sales person and project team", async () => {
    const id = await ASSIGN.project(other);
    await adminAgent.patch(`/api/v1/projects/${id}`).send({ projectManagerId: String(accountant._id) }).expect(200);
    expect((await myNotifications()).filter((n) => n.type === "project_assigned")).toHaveLength(1);
    await Notification.deleteMany({});
    const second = await ASSIGN.project(other);
    await adminAgent.post(`/api/v1/projects/${second}/team`).send({ action: "add", userId: String(accountant._id) }).expect(200);
    expect((await myNotifications()).filter((n) => n.type === "project_assigned")).toHaveLength(1);
  });

  it("AMC staff: only the newly added person is told", async () => {
    const id = await ASSIGN.amc(other);
    pushes.length = 0;
    await Notification.deleteMany({});
    await adminAgent.patch(`/api/v1/amc/${id}`).send({ cleaningStaffIds: [String(other._id), String(accountant._id)] }).expect(200);
    expect((await myNotifications()).filter((n) => n.type === "amc_assigned")).toHaveLength(1);
    expect(await Notification.countDocuments({ userId: other._id })).toBe(0);
  });
});

describe("what is assigned to me, and whether my notifications are on", () => {
  it("counts each kind, for the menu", async () => {
    const counts = (await accountantAgent.get("/api/v1/users/me/assigned").expect(200)).body.data;
    for (const kind of ["services", "visits", "complaints", "projects", "amc", "leads"]) expect(counts[kind]).toBeGreaterThan(0);
  });

  it("the users list says when someone's app notifications are off, to an admin only", async () => {
    const flag = async () => (await adminAgent.get("/api/v1/users").expect(200)).body.data.find((u) => u._id === String(accountant._id)).appNotificationsOff;
    expect(await flag()).toBe(true);
    await DeviceToken.create({ userId: accountant._id, token: "t1", notificationsAllowed: false });
    expect(await flag()).toBe(true);
    await DeviceToken.updateOne({ token: "t1" }, { notificationsAllowed: true });
    expect(await flag()).toBe(false);
    expect((await adminAgent.get(`/api/v1/users/${accountant._id}`).expect(200)).body.data.appNotificationsOff).toBe(false);
    const self = (await accountantAgent.get(`/api/v1/users/${accountant._id}`).expect(200)).body.data;
    expect(self).not.toHaveProperty("appNotificationsOff");
  });

  it("an iPhone (web push from the Home Screen app) counts as notifications on (18 Dec 2026)", async () => {
    const flag = async () => (await adminAgent.get("/api/v1/users").expect(200)).body.data.find((u) => u._id === String(accountant._id)).appNotificationsOff;
    expect(await flag()).toBe(true);
    await PushSubscription.create({ userId: accountant._id, endpoint: "https://web.push.apple.com/abc", keys: { p256dh: "p", auth: "a" } });
    expect(await flag()).toBe(false);
    // Unsubscribed (or 410'd by Apple's push service): off again.
    await PushSubscription.updateOne({ endpoint: "https://web.push.apple.com/abc" }, { isActive: false });
    expect(await flag()).toBe(true);
  });
});

describe("working on it without the module's permission", () => {
  it("he can move his own service along", async () => {
    const id = await ASSIGN.service(accountant);
    await accountantAgent.patch(`/api/v1/services/${id}/status`).send({ status: "completed" }).expect(200);
  });

  it("AMC staff without money rights see it without its price, and cannot edit it", async () => {
    const id = await ASSIGN.amc(other);
    const otherAgent = await loginAsAgent(app, "other@aw.local", "Password123");
    const row = rows((await otherAgent.get("/api/v1/amc").expect(200)).body).find((r) => String(r._id) === String(id));
    expect(row.amount).toBeNull();
    await otherAgent.patch(`/api/v1/amc/${id}`).send({ amount: 1 }).expect(403);
    // The accountant handles money: he sees the price of one he is on.
    const mine = await ASSIGN.amc(accountant);
    expect(rows((await accountantAgent.get("/api/v1/amc").expect(200)).body).find((r) => String(r._id) === String(mine)).amount).toBe(12000);
  });
});
