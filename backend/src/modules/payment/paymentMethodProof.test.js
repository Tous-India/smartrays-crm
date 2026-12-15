import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import Payment from "./payment.model.js";
import Customer from "../customer/customer.model.js";
import Project from "../project/project.model.js";

// Owner, 15 Dec 2026: how a payment was made (required), its reference number
// and an optional proof (photo or PDF, 5 MB), on POST /payments and on a
// project's receipt; and a payment for a project recorded from Payments.
const { uploadPaymentProof } = vi.hoisted(() => ({ uploadPaymentProof: vi.fn() }));
vi.mock("../../services/cloudinary.service.js", async (importOriginal) => ({
  ...(await importOriginal()),
  uploadPaymentProof,
  signedPaymentProofUrl: (publicId, type) => `https://signed.test/${publicId}.${type}`,
}));

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
const PDF = Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.alloc(64)]);
const FIVE_MB = 5 * 1024 * 1024;

let app, admin, adminAgent, accountantAgent, salesAgent, otherSalesAgent, field, customer, otherCustomer, project, otherProject;

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
  admin = await createUserDirectly({ name: "Admin", email: "admin@pm.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@pm.local", "AdminPass123!");
  const person = async (name, email, role) => {
    const user = (await adminAgent.post("/api/v1/auth/register").send({ name, email, password: "Password123", role }).expect(201)).body.data;
    return { user, agent: await loginAsAgent(app, email, "Password123") };
  };
  accountantAgent = (await person("Asha", "asha@pm.local", "accountant")).agent;
  const sales = await person("Sunil", "sunil@pm.local", "sales_associate");
  salesAgent = sales.agent;
  otherSalesAgent = (await person("Other", "other@pm.local", "sales_associate")).agent;
  field = await person("Eshan", "eshan@pm.local", "employee");
  customer = await Customer.create({ companyName: "Sharma Farm", ownerId: sales.user._id, projectManagerId: admin._id });
  otherCustomer = await Customer.create({ companyName: "Verma Villa", ownerId: admin._id, projectManagerId: admin._id });
});

beforeEach(async () => {
  await Payment.deleteMany({});
  await Project.deleteMany({});
  uploadPaymentProof.mockReset().mockResolvedValue({ publicId: "smartrays/payments/abc" });
  const make = (name, customerId) =>
    Project.create({ name, customerId, baseAmount: 100000, gst: { mode: "single", rate: 18 }, projectManagerId: admin._id, createdBy: admin._id, type: "onetime" });
  project = await make("10 kW rooftop", customer._id);
  otherProject = await make("3 kW rooftop", otherCustomer._id);
});

afterAll(async () => {
  await stopTestDatabase();
});

const body = (extra = {}) => ({ customerId: String(customer._id), date: "2026-12-15", amount: 5000, paymentMode: "upi", ...extra });
const multipart = (agent, url, fields, file, options) => {
  const request = agent.post(url);
  Object.entries(fields).forEach(([key, value]) => request.field(key, String(value)));
  return file ? request.attach("proof", file, options) : request;
};

describe("POST /payments: method and reference", () => {
  it("needs a method from the list, and keeps it with the reference no.", async () => {
    const missing = await adminAgent.post("/api/v1/payments").send(body({ paymentMode: undefined }));
    expect(missing.status).toBe(400);
    expect(missing.body.message).toBe("Pick how it was paid");
    expect((await adminAgent.post("/api/v1/payments").send(body({ paymentMode: "barter" }))).status).toBe(400);

    const saved = await adminAgent.post("/api/v1/payments").send(body({ referenceNo: "  UTR123 " }));
    expect(saved.status).toBe(201);
    expect(saved.body.data).toMatchObject({ paymentMode: "upi", referenceNo: "UTR123", hasProof: false, proofUrl: null });
  });

  it("a payment made before methods existed still lists, untouched", async () => {
    const { insertedId } = await Payment.collection.insertOne({ customerId: customer._id, date: new Date("2026-07-01"), amount: 700, recordedBy: admin._id });
    const { items } = (await adminAgent.get("/api/v1/payments")).body.data;
    expect(items).toHaveLength(1);
    expect(items[0].paymentMode).toBeUndefined();
    expect(items[0].hasProof).toBe(false);
    expect(Object.keys(await Payment.collection.findOne({ _id: insertedId })).sort()).toEqual(["_id", "amount", "customerId", "date", "recordedBy"]);
  });

  it("the method and reference can be corrected, with the reason kept", async () => {
    const id = (await adminAgent.post("/api/v1/payments").send(body())).body.data._id;
    expect((await adminAgent.patch(`/api/v1/payments/${id}`).send({ paymentMode: "barter", reason: "x" })).status).toBe(400);
    const edited = await adminAgent.patch(`/api/v1/payments/${id}`).send({ paymentMode: "cheque", referenceNo: "000123", reason: "Was a cheque" });
    expect(edited.body.data).toMatchObject({ paymentMode: "cheque", referenceNo: "000123" });
    const log = (await adminAgent.get(`/api/v1/payments/${id}/audit-log`)).body.data;
    expect(log[0].previousValues.paymentMode).toBe("upi");
  });
});

describe("proof of payment", () => {
  it.each([
    ["a photo", PNG, "shot.png", "image"],
    ["a PDF", PDF, "advice.pdf", "pdf"],
  ])("keeps %s privately and gives a signed link, never the storage id", async (_name, file, filename, type) => {
    const response = await multipart(accountantAgent, "/api/v1/payments", body(), file, { filename });
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ amount: 5000, hasProof: true, proofType: type });
    expect(response.body.data.proofUrl).toMatch(/^https:\/\/signed\.test\//);
    expect(uploadPaymentProof).toHaveBeenCalledWith(expect.any(Buffer), expect.any(String));

    const row = (await accountantAgent.get("/api/v1/payments")).body.data.items[0];
    expect(row.proofUrl).toMatch(/^https:\/\/signed\.test\//);
    expect(JSON.stringify(row)).not.toContain("proofPublicId");
  });

  it("refuses a file that is not a photo or PDF, whatever its name says", async () => {
    const response = await multipart(adminAgent, "/api/v1/payments", body(), Buffer.from("<html><script>1</script></html>"), { filename: "proof.pdf", contentType: "application/pdf" });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("The proof must be a photo (JPG, PNG or WebP) or a PDF.");
    expect(uploadPaymentProof).not.toHaveBeenCalled();
    expect(await Payment.countDocuments()).toBe(0);
  });

  it("refuses more than 5 MB", async () => {
    const response = await multipart(adminAgent, "/api/v1/payments", body(), Buffer.concat([PDF, Buffer.alloc(FIVE_MB)]), { filename: "big.pdf" });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("The proof must be 5 MB or smaller.");
    expect(await Payment.countDocuments()).toBe(0);
  });

  it("is readable only by people who may see the payment", async () => {
    await multipart(adminAgent, "/api/v1/payments", body({ projectId: project._id }), PNG, { filename: "a.png" }).expect(201);

    expect((await salesAgent.get("/api/v1/payments")).status).toBe(403);
    // The customer's own sales person sees that customer's payments, proof included.
    const own = await salesAgent.get(`/api/v1/customers/${customer._id}/payments`);
    expect(own.body.data.items[0].proofUrl).toMatch(/^https:\/\/signed\.test\//);
    expect((await otherSalesAgent.get(`/api/v1/customers/${customer._id}/payments`)).status).toBe(404);

    // On the project's team but not a money person: no receipts, so no proof.
    await Project.updateOne({ _id: project._id }, { $set: { teamMemberIds: [field.user._id] } });
    const seen = await field.agent.get(`/api/v1/projects/${project._id}`);
    expect(seen.status).toBe(200);
    expect(JSON.stringify(seen.body)).not.toContain("signed.test");
  });
});

describe("POST /payments for a project", () => {
  it("links the payment to the project, and the project counts it", async () => {
    const response = await accountantAgent.post("/api/v1/payments").send(body({ projectId: String(project._id) }));
    expect(response.status).toBe(201);
    const detail = (await accountantAgent.get(`/api/v1/projects/${project._id}`)).body.data;
    expect(detail.money.received).toBe(5000);
    expect(detail.receipts[0]).toMatchObject({ paymentMode: "upi", hasProof: false });
  });

  it("refuses more than is pending, with nothing uploaded or saved", async () => {
    const response = await multipart(adminAgent, "/api/v1/payments", body({ projectId: project._id, amount: 118001 }), PNG, { filename: "a.png" });
    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/^Only ₹1,18,000 is pending on this project\./);
    expect(uploadPaymentProof).not.toHaveBeenCalled();
    expect(await Payment.countDocuments()).toBe(0);
  });

  it("refuses another customer's project, or a project without a customer", async () => {
    const wrong = await adminAgent.post("/api/v1/payments").send(body({ projectId: String(otherProject._id) }));
    expect(wrong.status).toBe(400);
    expect(wrong.body.message).toBe("That project belongs to a different customer.");
    const manual = await adminAgent.post("/api/v1/payments").send(body({ customerId: undefined, manualClientName: "Walk-in", projectId: String(project._id) }));
    expect(manual.status).toBe(400);
  });

  it("the same Idempotency-Key twice records the money once", async () => {
    const send = () => adminAgent.post("/api/v1/payments").set("Idempotency-Key", "payment-key-0001").send(body());
    const [first, second] = [await send(), await send()];
    expect([first.status, second.status]).toEqual([201, 201]);
    expect(second.body.data._id).toBe(first.body.data._id);
    expect(await Payment.countDocuments()).toBe(1);
  });
});

describe("POST /projects/:id/receipts", () => {
  it("takes the reference, the collector and a proof", async () => {
    const response = await multipart(
      accountantAgent,
      `/api/v1/projects/${project._id}/receipts`,
      { date: "2026-12-15", amount: 9000, paymentMode: "cheque", referenceNo: "000777", collectedBy: admin._id },
      PDF,
      { filename: "cheque.pdf" }
    );
    expect(response.status).toBe(201);
    const [receipt] = response.body.data.receipts;
    expect(receipt).toMatchObject({ amount: 9000, referenceNo: "000777", hasProof: true, proofType: "pdf" });
    expect(receipt.collectedBy._id || receipt.collectedBy).toBe(String(admin._id));
    expect(JSON.stringify(response.body)).not.toContain("proofPublicId");
  });

  it("the same Idempotency-Key twice records the receipt once", async () => {
    const send = () =>
      accountantAgent.post(`/api/v1/projects/${project._id}/receipts`).set("Idempotency-Key", "receipt-key-0001").send({ date: "2026-12-15", amount: 9000, paymentMode: "upi" });
    await send();
    expect((await send()).status).toBe(201);
    expect(await Payment.countDocuments()).toBe(1);
  });
});

describe("GET /projects filters used by the table's download", () => {
  it("narrows by search (project, customer, site) and by overdue", async () => {
    await Project.updateOne({ _id: project._id }, { $set: { pendingDueDate: new Date("2026-01-01") } });
    const names = async (query) => (await adminAgent.get("/api/v1/projects").query(query)).body.data.map((row) => row.name);
    expect(await names({ search: "verma" })).toEqual(["3 kW rooftop"]);
    expect(await names({ search: "10 KW" })).toEqual(["10 kW rooftop"]);
    expect(await names({ overdue: "true" })).toEqual(["10 kW rooftop"]);
  });
});
