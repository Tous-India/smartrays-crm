import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { loginAsAgent, createUserDirectly } from "../../../tests/helpers/authHelpers.js";

// Site surveys (11 Dec 2026, owner's brief part 5): filled by field staff
// after a visit, saved on a lead or a customer (exactly one), editable in the
// CRM, never written into the lead/customer itself. Cloudinary is MOCKED —
// no test ever reaches the real service.

const uploadSurveyRoofPhoto = vi.fn(async () => ({ publicId: `smartrays/site-surveys/fake-${Math.random()}` }));
vi.mock("../../services/cloudinary.service.js", () => ({
  signedAttendancePhotoUrl: vi.fn((id) => (id ? `https://signed.test/${id}` : null)),
  signedComplaintPhotoUrl: vi.fn((id) => (id ? `https://signed.test/${id}` : null)),
  signedVisitPhotoUrl: vi.fn((id) => (id ? `https://signed.test/${id}` : null)),
  signedExpenseReceiptUrl: vi.fn((id) => (id ? `https://signed.test/${id}` : null)),
  signedSurveyRoofPhotoUrl: vi.fn((id) => (id ? `https://signed.test/${id}` : null)),
  uploadSurveyRoofPhoto: (...args) => uploadSurveyRoofPhoto(...args),
  uploadTicketAttachment: vi.fn(async () => "https://fake.test/a.pdf"),
  uploadComplaintPhoto: vi.fn(async () => ({ publicId: "c" })),
  uploadVisitPhoto: vi.fn(async () => ({ publicId: "v" })),
  uploadExpenseReceipt: vi.fn(async () => ({ publicId: "e" })),
  uploadAttendancePhoto: vi.fn(async () => ({ secureUrl: "https://fake.test/p.jpg", publicId: "p" })),
  deleteCloudinaryAsset: vi.fn(async () => ({ result: "ok" })),
}));

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 1)]);
const SITE = { lat: 28.4949, lng: 77.0937 };

let app;
let SiteSurvey, Lead, Customer, Visit, Service;
let adminAgent, managerAgent, outsiderManagerAgent, salesAgent, techAgent, otherTechAgent;
let manager, sales, tech;
let lead, customer;

const FORM = {
  surveyDate: "2026-12-11",
  sanctionedLoadKw: 5,
  systemType: "on_grid",
  customerName: "Ramesh Sharma",
  email: "ramesh@example.com",
  mobile: "9876543210",
  billingAddress: "House 12, Sector 4, Rohtak",
  proposedCapacityKw: 4,
  netMeterRequired: true,
  discom: "dhbvn",
  plantType: "domestic",
  specialInstruction: "Call before coming",
};

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
  ({ default: SiteSurvey } = await import("./siteSurvey.model.js"));
  ({ default: Lead } = await import("../lead/lead.model.js"));
  ({ default: Customer } = await import("../customer/customer.model.js"));
  ({ default: Visit } = await import("../visit/visit.model.js"));
  ({ default: Service } = await import("../service/service.model.js"));

  await createUserDirectly({ name: "Admin", email: "admin@test.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@test.local", "AdminPass123!");
  const register = async (payload) =>
    (await adminAgent.post("/api/v1/auth/register").send({ password: "Password123", ...payload }).expect(201)).body.data;

  manager = await register({ name: "Sales Manager", email: "manager@test.local", role: "manager" });
  await register({ name: "Other Manager", email: "manager2@test.local", role: "manager" });
  sales = await register({ name: "Sales Person", email: "sales@test.local", role: "sales_associate", managerId: manager._id });
  tech = await register({ name: "Field Tech", email: "tech@test.local", role: "employee", managerId: manager._id });
  await register({ name: "Other Tech", email: "tech2@test.local", role: "employee", managerId: manager._id });

  managerAgent = await loginAsAgent(app, "manager@test.local", "Password123");
  outsiderManagerAgent = await loginAsAgent(app, "manager2@test.local", "Password123");
  salesAgent = await loginAsAgent(app, "sales@test.local", "Password123");
  techAgent = await loginAsAgent(app, "tech@test.local", "Password123");
  otherTechAgent = await loginAsAgent(app, "tech2@test.local", "Password123");
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await Promise.all([SiteSurvey.deleteMany({}), Lead.deleteMany({}), Customer.deleteMany({}), Visit.deleteMany({}), Service.deleteMany({})]);
  uploadSurveyRoofPhoto.mockClear();
  lead = await Lead.create({ name: "Ramesh Sharma", phone: "9876543210", ownerId: sales._id, clientType: "residential", source: "Website" });
  customer = await Customer.create({ companyName: "Gupta Traders", ownerId: sales._id, projectManagerId: manager._id });
});

/** The manager sends the tech on a visit — to the lead by default. */
async function sendTech(target = { leadId: String(lead._id) }) {
  const response = await managerAgent
    .post("/api/v1/visits")
    .send({ ...target, assignedToId: String(tech._id), purpose: "Site survey", dueDate: new Date().toISOString(), site: SITE })
    .expect(201);
  return response.body.data;
}

const createSurvey = (agent, body) => agent.post("/api/v1/site-surveys").send(body);

async function snapshot() {
  return {
    lead: JSON.stringify(await Lead.findById(lead._id).lean()),
    customer: JSON.stringify(await Customer.findById(customer._id).lean()),
  };
}

describe("Lead or customer — exactly one", () => {
  it("refuses a survey with both, or with neither", async () => {
    const both = await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id), customerId: String(customer._id) }).expect(400);
    expect(both.body.message).toMatch(/exactly one of leadId or customerId/);
    await createSurvey(managerAgent, FORM).expect(400);
    expect(await SiteSurvey.countDocuments({})).toBe(0);
  });

  it("saves on a lead, and on a customer", async () => {
    const onLead = (await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id) }).expect(201)).body.data;
    expect(onLead.kind).toBe("lead");
    expect(onLead.target).toEqual(expect.objectContaining({ kind: "lead", name: "Ramesh Sharma" }));
    expect(onLead.customerId).toBeNull();

    const onCustomer = (await createSurvey(managerAgent, { ...FORM, customerId: String(customer._id) }).expect(201)).body.data;
    expect(onCustomer.kind).toBe("customer");
    expect(onCustomer.target.name).toBe("Gupta Traders");
  });

  it("a 404 for a lead that does not exist", async () => {
    await createSurvey(adminAgent, { ...FORM, leadId: "64b000000000000000000000" }).expect(404);
  });
});

describe("Required fields and the form's rules", () => {
  it("lists every missing required field", async () => {
    const response = await createSurvey(managerAgent, { leadId: String(lead._id), systemType: "on_grid" }).expect(400);
    expect(response.body.message).toMatch(/Date of survey/);
    expect(response.body.message).toMatch(/Sanctioned load/);
    expect(response.body.message).toMatch(/Mobile/);
    expect(response.body.message).toMatch(/Billing address/);
    expect(response.body.message).toMatch(/Proposed capacity/);
  });

  it("checks the system type, numbers and phone", async () => {
    await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id), systemType: "solar" }).expect(400);
    await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id), sanctionedLoadKw: -2 }).expect(400);
    await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id), mobile: "12345" }).expect(400);
    await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id), email: "not-an-email" }).expect(400);
    expect(await SiteSurvey.countDocuments({})).toBe(0);
  });

  it("Hybrid needs backup Y/N and the battery; critical load is optional", async () => {
    const noBackup = await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id), systemType: "hybrid", batteryType: "lithium" }).expect(400);
    expect(noBackup.body.message).toMatch(/backup/i);
    const noBattery = await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id), systemType: "hybrid", backupRequired: true }).expect(400);
    expect(noBattery.body.message).toMatch(/battery/i);

    const hybrid = (
      await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id), systemType: "hybrid", backupRequired: false, batteryType: "lead_acid" }).expect(201)
    ).body.data;
    expect(hybrid).toEqual(expect.objectContaining({ systemType: "hybrid", backupRequired: false, batteryType: "lead_acid", criticalLoad: null }));
  });

  it("Hybrid-only fields are not kept for On-grid / Off-grid, and are cleared when switching away from Hybrid", async () => {
    const onGrid = (
      await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id), systemType: "on_grid", backupRequired: true, batteryType: "lithium", criticalLoad: "Fridge" }).expect(201)
    ).body.data;
    expect(onGrid).toEqual(expect.objectContaining({ backupRequired: null, batteryType: null, criticalLoad: null }));

    const hybrid = (
      await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id), systemType: "hybrid", backupRequired: true, batteryType: "lithium", criticalLoad: "Fridge, 2 fans" }).expect(201)
    ).body.data;
    expect(hybrid.criticalLoad).toBe("Fridge, 2 fans");

    const switched = (await managerAgent.patch(`/api/v1/site-surveys/${hybrid._id}`).send({ systemType: "off_grid" }).expect(200)).body.data;
    expect(switched).toEqual(expect.objectContaining({ systemType: "off_grid", backupRequired: null, batteryType: null, criticalLoad: null }));
    const stored = await SiteSurvey.findById(hybrid._id).lean();
    expect(stored.batteryType).toBeUndefined();
  });

  it("'same as billing' copies the billing address; Discom 'Others' needs its name", async () => {
    const same = (await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id), shippingSameAsBilling: true, shippingAddress: "ignored" }).expect(201)).body.data;
    expect(same.shippingAddress).toBe(FORM.billingAddress);

    const noName = await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id), discom: "other" }).expect(400);
    expect(noName.body.message).toMatch(/Discom/);
    const named = (await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id), discom: "other", discomOther: "PSPCL" }).expect(201)).body.data;
    expect(named.discomOther).toBe("PSPCL");
    const uhbvn = (await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id), discom: "uhbvn", discomOther: "PSPCL" }).expect(201)).body.data;
    expect(uhbvn.discomOther).toBeNull();
  });

  it("an edit changes only what is sent, keeps required fields filled, and never moves the survey", async () => {
    const survey = (await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id) }).expect(201)).body.data;
    const edited = (await managerAgent.patch(`/api/v1/site-surveys/${survey._id}`).send({ proposedCapacityKw: 6, mobile2: "9811122233" }).expect(200)).body.data;
    expect(edited).toEqual(expect.objectContaining({ proposedCapacityKw: 6, mobile2: "9811122233", mobile: FORM.mobile, sanctionedLoadKw: 5 }));
    expect(edited.updatedBy.name).toBe("Sales Manager");

    await managerAgent.patch(`/api/v1/site-surveys/${survey._id}`).send({ mobile: "" }).expect(400);
    await managerAgent.patch(`/api/v1/site-surveys/${survey._id}`).send({ customerId: String(customer._id) }).expect(400);
  });
});

describe("Who may see and change surveys", () => {
  it("the field staff who did the visit can fill it in, see it and edit it; another tech cannot see it", async () => {
    const visit = await sendTech();
    const survey = (await createSurvey(techAgent, { ...FORM, leadId: String(lead._id), visitId: visit._id }).expect(201)).body.data;
    expect(survey.visitId).toBe(visit._id);
    expect(survey.createdBy.name).toBe("Field Tech");
    expect(survey.canEdit).toBe(true);

    const mine = (await techAgent.get(`/api/v1/site-surveys?leadId=${lead._id}`).expect(200)).body.data;
    expect(mine).toHaveLength(1);
    const byVisit = (await techAgent.get(`/api/v1/site-surveys?visitId=${visit._id}`).expect(200)).body.data;
    expect(byVisit).toHaveLength(1);
    await techAgent.patch(`/api/v1/site-surveys/${survey._id}`).send({ areaAvailable: "800 sq ft" }).expect(200);

    await otherTechAgent.get(`/api/v1/site-surveys?leadId=${lead._id}`).expect(404);
    await otherTechAgent.get(`/api/v1/site-surveys/${survey._id}`).expect(404);
    await createSurvey(otherTechAgent, { ...FORM, leadId: String(lead._id) }).expect(404);
  });

  it("field staff without a visit there cannot fill one in", async () => {
    await createSurvey(techAgent, { ...FORM, leadId: String(lead._id) }).expect(404);
  });

  it("the lead's owner (sales) can view its surveys but not create or edit them", async () => {
    const survey = (await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id) }).expect(201)).body.data;
    const list = (await salesAgent.get(`/api/v1/site-surveys?leadId=${lead._id}`).expect(200)).body.data;
    expect(list).toHaveLength(1);
    expect(list[0].canEdit).toBe(false);
    await createSurvey(salesAgent, { ...FORM, leadId: String(lead._id) }).expect(403);
    await salesAgent.patch(`/api/v1/site-surveys/${survey._id}`).send({ areaAvailable: "x" }).expect(403);
  });

  it("a manager outside the lead's team gets a 404; the admin sees and edits everything", async () => {
    const survey = (await createSurvey(managerAgent, { ...FORM, customerId: String(customer._id) }).expect(201)).body.data;
    await outsiderManagerAgent.get(`/api/v1/site-surveys?customerId=${customer._id}`).expect(404);
    await createSurvey(outsiderManagerAgent, { ...FORM, customerId: String(customer._id) }).expect(404);
    await adminAgent.patch(`/api/v1/site-surveys/${survey._id}`).send({ plantType: "commercial" }).expect(200);
    const list = (await adminAgent.get(`/api/v1/site-surveys?customerId=${customer._id}`).expect(200)).body.data;
    expect(list[0].plantType).toBe("commercial");
  });

  it("a visit for another lead or customer cannot be linked", async () => {
    const customerVisit = await sendTech({ customerId: String(customer._id) });
    const response = await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id), visitId: customerVisit._id }).expect(400);
    expect(response.body.message).toMatch(/not for this lead/);
  });

  it("the list needs exactly one of leadId, customerId or visitId", async () => {
    await managerAgent.get("/api/v1/site-surveys").expect(400);
    await managerAgent.get(`/api/v1/site-surveys?leadId=${lead._id}&customerId=${customer._id}`).expect(400);
  });
});

describe("Roof photo (Cloudinary mocked)", () => {
  it("a multipart create carries the roof photo; it is served as a signed link", async () => {
    const response = await managerAgent
      .post("/api/v1/site-surveys")
      .field("leadId", String(lead._id))
      .field("surveyDate", FORM.surveyDate)
      .field("sanctionedLoadKw", "5")
      .field("systemType", "hybrid")
      .field("backupRequired", "true")
      .field("batteryType", "lithium")
      .field("mobile", FORM.mobile)
      .field("billingAddress", FORM.billingAddress)
      .field("proposedCapacityKw", "4.5")
      .field("netMeterRequired", "false")
      .attach("roofPhoto", JPEG, { filename: "roof.jpg", contentType: "image/jpeg" })
      .expect(201);

    const survey = response.body.data;
    expect(uploadSurveyRoofPhoto).toHaveBeenCalledTimes(1);
    expect(survey.roofPhoto.url).toMatch(/^https:\/\/signed\.test\/smartrays\/site-surveys\//);
    expect(survey).toEqual(expect.objectContaining({ backupRequired: true, netMeterRequired: false, proposedCapacityKw: 4.5 }));

    const removed = (await managerAgent.delete(`/api/v1/site-surveys/${survey._id}/roof-photo`).expect(200)).body.data;
    expect(removed.roofPhoto).toBeNull();
  });

  it("an edit can replace the photo; something that is not a photo is refused before any upload", async () => {
    const survey = (await createSurvey(managerAgent, { ...FORM, leadId: String(lead._id) }).expect(201)).body.data;
    expect(survey.roofPhoto).toBeNull();

    await managerAgent
      .patch(`/api/v1/site-surveys/${survey._id}`)
      .attach("roofPhoto", Buffer.from("not an image at all, just text"), { filename: "roof.jpg", contentType: "image/jpeg" })
      .expect(400);
    expect(uploadSurveyRoofPhoto).not.toHaveBeenCalled();

    const replaced = (
      await managerAgent.patch(`/api/v1/site-surveys/${survey._id}`).attach("roofPhoto", JPEG, { filename: "roof.jpg", contentType: "image/jpeg" }).expect(200)
    ).body.data;
    expect(replaced.roofPhoto.url).toMatch(/signed\.test/);
    expect(uploadSurveyRoofPhoto).toHaveBeenCalledTimes(1);
  });
});

describe("Real data: the lead and customer are never written", () => {
  it("creating, editing and photo changes leave the lead and customer documents exactly as they were", async () => {
    const before = await snapshot();

    const visit = await sendTech();
    const onLead = (await createSurvey(techAgent, { ...FORM, leadId: String(lead._id), visitId: visit._id }).expect(201)).body.data;
    await techAgent.patch(`/api/v1/site-surveys/${onLead._id}`).send({ systemType: "hybrid", backupRequired: true, batteryType: "lithium" }).expect(200);
    await managerAgent.patch(`/api/v1/site-surveys/${onLead._id}`).attach("roofPhoto", JPEG, { filename: "r.jpg", contentType: "image/jpeg" }).expect(200);
    const onCustomer = (await createSurvey(managerAgent, { ...FORM, customerId: String(customer._id) }).expect(201)).body.data;
    await managerAgent.patch(`/api/v1/site-surveys/${onCustomer._id}`).send({ discom: "uhbvn" }).expect(200);

    expect(await snapshot()).toEqual(before);
  });
});
