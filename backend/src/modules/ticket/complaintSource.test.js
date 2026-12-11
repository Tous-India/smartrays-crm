import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { loginAsAgent, createUserDirectly } from "../../../tests/helpers/authHelpers.js";

// Owner, 2026-12-11: "New complaint" for Admin and the Service department,
// with a SOURCE (Online / Manual / Customer call / Customer filled / Self
// observed). The public form sets "Customer filled" itself. The source shows
// in the list and is a filter; older complaints have none (never backfilled).

vi.mock("../../services/cloudinary.service.js", () => ({
  signedAttendancePhotoUrl: vi.fn(() => null),
  signedComplaintPhotoUrl: vi.fn(() => null),
  signedVisitPhotoUrl: vi.fn(() => null),
  uploadTicketAttachment: vi.fn(async () => "https://fake.test/a.pdf"),
  uploadComplaintPhoto: vi.fn(async () => ({ publicId: "x" })),
  uploadVisitPhoto: vi.fn(async () => ({ publicId: "visit" })),
  deleteCloudinaryAsset: vi.fn(async () => ({ result: "ok" })),
}));

let app;
let Ticket, Customer, Notification, User;
let admin, serviceStaff, salesStaff, coordinator;
let adminAgent, serviceAgent, salesAgent;

const body = (overrides = {}) => ({
  complaintSource: "customer_call",
  contactName: "Ramesh Sharma",
  contactPhone: "98100 12345",
  companyName: "Sharma household",
  address: "Dwarka",
  description: "Inverter shows a red light since morning.",
  ...overrides,
});

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
  ({ default: Ticket } = await import("./ticket.model.js"));
  ({ default: Customer } = await import("../customer/customer.model.js"));
  ({ default: Notification } = await import("../notification/notification.model.js"));
  ({ default: User } = await import("../user/user.model.js"));

  admin = await createUserDirectly({ name: "Vinay Gupta", email: "vinay@src.local", password: "AdminPass123!", role: "admin" });
  serviceStaff = await createUserDirectly({ name: "Service Sunil", email: "sunil@src.local", password: "Password123", role: "employee" });
  await User.updateOne({ _id: serviceStaff._id }, { $set: { department: "service" } });
  salesStaff = await createUserDirectly({ name: "Sales Sonu", email: "sonu@src.local", password: "Password123", role: "employee" });
  await User.updateOne({ _id: salesStaff._id }, { $set: { department: "sales" } });
  coordinator = await createUserDirectly({
    name: "Office Coordinator",
    email: "coord@src.local",
    password: "Password123",
    role: "employee",
    permissions: { complaints: { view_all: true, assign: true } },
  });

  adminAgent = await loginAsAgent(app, "vinay@src.local", "AdminPass123!");
  serviceAgent = await loginAsAgent(app, "sunil@src.local", "Password123");
  salesAgent = await loginAsAgent(app, "sonu@src.local", "Password123");
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await Ticket.deleteMany({});
  await Customer.deleteMany({});
  await Notification.deleteMany({});
  await mongoose.connection.db.collection("ratelimithits").deleteMany({}).catch(() => {});
});

describe("POST /complaints — New complaint", () => {
  it("lets an admin add one with its source; it joins the list as Received and the assigners are told", async () => {
    const response = await adminAgent.post("/api/v1/complaints").send(body()).expect(201);
    expect(response.body.data).toMatchObject({ complaintSource: "customer_call" });

    const stored = await Ticket.findById(response.body.data._id).lean();
    expect(stored).toMatchObject({ source: "complaint_link", complaintSource: "customer_call", status: "open", contactName: "Ramesh Sharma" });
    expect(stored.unassignedSince).toBeTruthy();
    expect(stored.history[0]).toMatchObject({ type: "comment", comment: "Inverter shows a red light since morning." });

    const rows = (await adminAgent.get("/api/v1/complaints").expect(200)).body.data;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ complaintSource: "customer_call", status: "open" });

    // The coordinator (an assigner) hears about it; the admin who added it does not.
    expect(await Notification.countDocuments({ userId: coordinator._id, type: "complaint_new" })).toBe(1);
    expect(await Notification.countDocuments({ userId: admin._id, type: "complaint_new" })).toBe(0);
  });

  it("lets the Service department add one, and refuses other departments", async () => {
    await serviceAgent.post("/api/v1/complaints").send(body({ complaintSource: "self_observed" })).expect(201);
    await salesAgent.post("/api/v1/complaints").send(body()).expect(403);
    expect(await Ticket.countDocuments({})).toBe(1);
  });

  it("links a chosen customer and uses its site address", async () => {
    const customer = await Customer.create({
      companyName: "Gupta Industries",
      ownerId: admin._id,
      projectManagerId: admin._id,
      siteAddress: "Plot 4, Okhla",
    });
    const response = await adminAgent
      .post("/api/v1/complaints")
      .send(body({ customerId: customer._id, companyName: "", contactName: "", contactPhone: "", address: "", complaintSource: "online" }))
      .expect(201);
    const stored = await Ticket.findById(response.body.data._id).lean();
    expect(String(stored.customerId)).toBe(String(customer._id));
    expect(stored.address).toBe("Plot 4, Okhla");
    expect(stored.companyName).toBeNull();
  });

  it("requires a valid source, a description, and a customer or a name", async () => {
    await adminAgent.post("/api/v1/complaints").send(body({ complaintSource: undefined })).expect(400);
    await adminAgent.post("/api/v1/complaints").send(body({ complaintSource: "walk_in" })).expect(400);
    await adminAgent.post("/api/v1/complaints").send(body({ description: "" })).expect(400);
    await adminAgent.post("/api/v1/complaints").send(body({ contactName: "", companyName: "" })).expect(400);
    expect(await Ticket.countDocuments({})).toBe(0);
  });

  it("lets the Service department search customers to link", async () => {
    await Customer.create({ companyName: "Gupta Industries", ownerId: admin._id, projectManagerId: admin._id });
    const rows = (await serviceAgent.get("/api/v1/complaints/customer-options?search=gup").expect(200)).body.data;
    expect(rows.map((row) => row.companyName)).toEqual(["Gupta Industries"]);
    await salesAgent.get("/api/v1/complaints/customer-options?search=gup").expect(403);
  });
});

describe("Complaint source on the public form, the list and the filter", () => {
  it("marks a public-form complaint as Customer filled", async () => {
    const response = await request(app)
      .post("/api/v1/public/complaints")
      .field("kind", "complaint")
      .field("name", "Meena Joshi")
      .field("phone", "98765 43210")
      .field("address", "Rohini")
      .field("companyName", "Joshi household")
      .field("description", "Panels look dusty and output is low.")
      .expect(201);
    const stored = await Ticket.findOne({ number: response.body.data.number }).lean();
    expect(stored.complaintSource).toBe("customer_filled");
  });

  it("shows no source for an older complaint and filters by source (and by 'none')", async () => {
    // An older complaint, stored before the field existed — no complaintSource at all.
    await Ticket.collection.insertOne({
      subject: "Old one",
      source: "complaint_link",
      status: "open",
      number: 900,
      customerId: null,
      history: [{ type: "comment", byCustomer: true, comment: "Old one", createdAt: new Date() }],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await adminAgent.post("/api/v1/complaints").send(body({ complaintSource: "manual" })).expect(201);
    await adminAgent.post("/api/v1/complaints").send(body({ complaintSource: "online" })).expect(201);

    const all = (await adminAgent.get("/api/v1/complaints").expect(200)).body.data;
    expect(all).toHaveLength(3);
    expect(all.find((row) => row.number === 900).complaintSource).toBeNull();

    const manual = (await adminAgent.get("/api/v1/complaints?source=manual").expect(200)).body.data;
    expect(manual.map((row) => row.complaintSource)).toEqual(["manual"]);
    const none = (await adminAgent.get("/api/v1/complaints?source=none").expect(200)).body.data;
    expect(none.map((row) => row.number)).toEqual([900]);

    // Reading the list never writes a source onto the old complaint.
    const old = await Ticket.collection.findOne({ number: 900 });
    expect(old).not.toHaveProperty("complaintSource");

    const detail = (await adminAgent.get(`/api/v1/complaints/${old._id}`).expect(200)).body.data;
    expect(detail.complaintSource).toBeNull();
  });
});
