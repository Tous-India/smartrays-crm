import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import mongoose from "mongoose";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import Customer from "../customer/customer.model.js";
import Project from "./project.model.js";
import AuditLog from "../audit/auditLog.model.js";
import { runProjectDueReminders } from "./project.service.js";

/**
 * Soft delete for projects (owner, 15 Dec 2026): admin only, the document
 * stays with who/when, it leaves every list, and the admin can restore it.
 */
let adminAgent, managerAgent, admin, manager;

beforeAll(async () => {
  await startTestDatabase();
  const app = await getTestApp();
  admin = await createUserDirectly({ name: "Admin", email: "admin@test.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@test.local", "AdminPass123!");
  manager = (
    await adminAgent.post("/api/v1/auth/register").send({ name: "Mia", email: "mia@test.local", password: "Password123", role: "manager" })
  ).body.data;
  managerAgent = await loginAsAgent(app, "mia@test.local", "Password123");
});

afterEach(async () => {
  await Promise.all([Customer, Project, AuditLog].map((model) => model.collection.deleteMany({})));
});

afterAll(stopTestDatabase);

const raw = (id) => Project.collection.findOne({ _id: new mongoose.Types.ObjectId(String(id)) });

async function makeProject(overrides = {}) {
  const customer = await Customer.create({ companyName: "Acme Solar", ownerId: admin._id, projectManagerId: manager._id });
  const project = await Project.create({
    name: "Acme roof", customerId: customer._id, projectManagerId: manager._id, type: "onetime", baseAmount: 1000, ...overrides,
  });
  return { customer, project };
}

describe("DELETE /projects/:id", () => {
  it("keeps the document with who and when, and hides it from the list, detail and customer money", async () => {
    const { project } = await makeProject();

    await adminAgent.delete(`/api/v1/projects/${project._id}`).expect(200);

    const stored = await raw(project._id);
    expect(stored.isDeleted).toBe(true);
    expect(stored.deletedAt).toBeInstanceOf(Date);
    expect(String(stored.deletedBy)).toBe(String(admin._id));
    expect(stored.baseAmount).toBe(1000);

    expect((await adminAgent.get("/api/v1/projects")).body.data).toHaveLength(0);
    await adminAgent.get(`/api/v1/projects/${project._id}`).expect(404);
    await adminAgent.patch(`/api/v1/projects/${project._id}`).send({ name: "x" }).expect(404);
    expect((await adminAgent.get("/api/v1/projects/customer-money")).body.data[0].projects).toBe(0);
  });

  it("is for the admin only, even for the project's own manager", async () => {
    const { project } = await makeProject();
    await managerAgent.delete(`/api/v1/projects/${project._id}`).expect(403);
    await managerAgent.get("/api/v1/projects/deleted").expect(403);
    await managerAgent.post(`/api/v1/projects/${project._id}/restore`).expect(403);
    expect((await raw(project._id)).isDeleted).not.toBe(true);
  });

  it("404s for an unknown, malformed or already deleted project", async () => {
    const { project } = await makeProject();
    await adminAgent.delete(`/api/v1/projects/${new mongoose.Types.ObjectId()}`).expect(404);
    await adminAgent.delete("/api/v1/projects/nope").expect(404);
    await adminAgent.delete(`/api/v1/projects/${project._id}`).expect(200);
    await adminAgent.delete(`/api/v1/projects/${project._id}`).expect(404);
  });

  it("a project saved before soft delete (no isDeleted field) still shows", async () => {
    const { project } = await makeProject();
    await Project.collection.updateOne({ _id: project._id }, { $unset: { isDeleted: "", deletedAt: "", deletedBy: "" } });
    expect((await adminAgent.get("/api/v1/projects")).body.data).toHaveLength(1);
  });

  it("sends no payment-due reminder for a deleted project", async () => {
    const { project } = await makeProject({ pendingDueDate: new Date("2026-01-01") });
    await adminAgent.delete(`/api/v1/projects/${project._id}`).expect(200);
    expect(await runProjectDueReminders()).toEqual({ checked: 0, sent: 0 });
  });
});

describe("restore", () => {
  it("lists deleted projects with customer and who deleted them, restores, and audits both", async () => {
    const { project } = await makeProject();
    await adminAgent.delete(`/api/v1/projects/${project._id}`).expect(200);

    const [row] = (await adminAgent.get("/api/v1/projects/deleted").expect(200)).body.data;
    expect(row.name).toBe("Acme roof");
    expect(row.customerId.companyName).toBe("Acme Solar");
    expect(row.deletedBy.name).toBe("Admin");

    await adminAgent.post(`/api/v1/projects/${project._id}/restore`).expect(200);
    expect((await adminAgent.get("/api/v1/projects")).body.data).toHaveLength(1);
    expect((await AuditLog.find({ entityType: "project" }).sort({ createdAt: 1 })).map((r) => r.action)).toEqual(["deleted", "restored"]);
    await adminAgent.post(`/api/v1/projects/${project._id}/restore`).expect(404);
  });

  it("asks for the customer to be restored first when the customer is deleted too", async () => {
    const { project, customer } = await makeProject();
    await adminAgent.delete(`/api/v1/projects/${project._id}`).expect(200);
    await adminAgent.delete(`/api/v1/customers/${customer._id}`);
    const response = await adminAgent.post(`/api/v1/projects/${project._id}/restore`);
    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/restore the customer first/i);
  });
});
