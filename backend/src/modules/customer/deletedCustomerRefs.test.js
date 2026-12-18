import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";

/**
 * Owner, 18 Dec 2026: 16 test customers were soft-deleted on live. Anything
 * that still points at one — project, receipt, AMC, site visit, service,
 * complaint — must still open, with no crash, and say the customer is gone.
 */
vi.mock("../../services/push.service.js", async (importOriginal) => ({ ...(await importOriginal()), dispatchPush: vi.fn(async () => {}) }));
vi.mock("../../services/cloudinary.service.js", () => ({
  signedAttendancePhotoUrl: vi.fn(() => null),
  signedComplaintPhotoUrl: vi.fn(() => null),
  signedVisitPhotoUrl: vi.fn(() => null),
  uploadComplaintPhoto: vi.fn(async () => ({ publicId: "x" })),
  uploadVisitPhoto: vi.fn(async () => ({ publicId: "v" })),
  deleteCloudinaryAsset: vi.fn(async () => ({ result: "ok" })),
}));

let app, admin, adminAgent, Customer, customer, ids;

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
  ({ default: Customer } = await import("./customer.model.js"));
  admin = await createUserDirectly({ name: "Vinay Admin", email: "admin@dc.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@dc.local", "AdminPass123!");
  customer = await Customer.create({ companyName: "Repro Test Co", ownerId: admin._id, projectManagerId: admin._id, siteAddress: "Sector 5" });
  const project = (await adminAgent.post("/api/v1/projects").send({ name: "Repro 3 kW", customerId: String(customer._id), projectManagerId: String(admin._id), baseAmount: 150000 }).expect(201)).body.data._id;
  await adminAgent.post(`/api/v1/projects/${project}/receipts`).send({ amount: 5000, date: "2026-12-11", paymentMode: "upi" }).expect(201);
  const amc = (await adminAgent.post("/api/v1/amc").send({ flow: "existing_customer", customerId: String(customer._id), amount: 8000, startDate: "2026-12-01", renewalDate: "2027-11-30", cleaningsPerYear: 4 }).expect(201)).body.data._id;
  const visit = (await adminAgent.post("/api/v1/visits").send({ customerId: String(customer._id), assignedToId: String(admin._id), purpose: "Inspection", dueDate: new Date().toISOString(), site: { lat: 28.6, lng: 77.2 } }).expect(201)).body.data._id;
  ids = { project, amc, visit };
  const removed = await adminAgent.delete(`/api/v1/customers/${customer._id}`);
  expect([200, 204]).toContain(removed.status);
  expect(await Customer.countDocuments({ _id: customer._id })).toBe(0);
});
afterAll(stopTestDatabase);

describe("records of a soft-deleted customer still open", () => {
  it.each([
    ["projects list", () => "/api/v1/projects?status=all"],
    ["project detail", () => `/api/v1/projects/${ids.project}`],
    ["payments customer-wise", () => "/api/v1/projects/customer-money"],
    ["payments list", () => "/api/v1/payments"],
    ["AMC list", () => "/api/v1/amc"],
    ["site visits", () => "/api/v1/visits"],
    ["site visit detail", () => `/api/v1/visits/${ids.visit}`],
    ["services", () => "/api/v1/services"],
    ["complaints", () => "/api/v1/complaints"],
  ])("%s", async (label, url) => {
    const response = await adminAgent.get(url());
    expect(response.status, `${label}: ${JSON.stringify(response.body).slice(0, 300)}`).not.toBeGreaterThanOrEqual(500);
  });
});

describe("and say the customer is deleted", () => {
  it("project list and detail name it '… (Customer deleted)'", async () => {
    const list = (await adminAgent.get("/api/v1/projects?status=all").expect(200)).body.data;
    expect(list.find((p) => p._id === ids.project).customerId.companyName).toBe("Repro Test Co (Customer deleted)");
    const detail = (await adminAgent.get(`/api/v1/projects/${ids.project}`).expect(200)).body.data;
    expect(detail.customerId).toMatchObject({ companyName: "Repro Test Co (Customer deleted)", isDeleted: true });
  });

  it("payments carry the customer name, marked", async () => {
    const items = (await adminAgent.get("/api/v1/payments").expect(200)).body.data.items;
    expect(items[0].customerName).toBe("Repro Test Co (Customer deleted)");
  });

  it("site visits name it too", async () => {
    const visit = (await adminAgent.get(`/api/v1/visits/${ids.visit}`).expect(200)).body.data;
    expect(visit.customer.companyName).toBe("Repro Test Co (Customer deleted)");
    expect(visit.target.name).toBe("Repro Test Co (Customer deleted)");
  });

  it("a live customer's name is unchanged", async () => {
    const live = await Customer.create({ companyName: "Sharma Residence", ownerId: admin._id, projectManagerId: admin._id, siteAddress: "DLF" });
    const id = (await adminAgent.post("/api/v1/projects").send({ name: "Sharma 5 kW", customerId: String(live._id), projectManagerId: String(admin._id), baseAmount: 1 }).expect(201)).body.data._id;
    const detail = (await adminAgent.get(`/api/v1/projects/${id}`).expect(200)).body.data;
    expect(detail.customerId.companyName).toBe("Sharma Residence");
    expect(detail.customerId.isDeleted).toBeUndefined();
  });
});
