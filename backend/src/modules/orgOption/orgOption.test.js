import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import mongoose from "mongoose";
import { startTestDatabase, stopTestDatabase, clearAllCollections } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";

/**
 * Owner, 2026-12-14 — client issues A, B and C:
 *  A) New User: Reporting Manager on create, and every refusal names its field.
 *  B) Designations: 11 built-ins in a fixed order, the admin may add more.
 *  C) Departments: Sales, Projects, Services, Finance, Accounts — "service"
 *     keeps its stored value — and the admin may add more.
 */

let app;
let adminAgent, managerAgent, employeeAgent;
let manager;

const BUILT_IN_DESIGNATION_LABELS = [
  "CEO / MD",
  "Sr. Manager - Projects",
  "Manager - Projects",
  "Sr. Executive - Projects",
  "Executive - Projects",
  "Sr. Manager - Service",
  "Sr. Executive - Service",
  "Executive - Service",
  "Manager - Sales",
  "Executive - Sales",
  "Accountant",
];

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await clearAllCollections();

  await createUserDirectly({ name: "Admin", email: "admin@org.test", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@org.test", "AdminPass123!");

  manager = await createUserDirectly({ name: "Mona Manager", email: "mona@org.test", password: "Password123", role: "manager" });
  managerAgent = await loginAsAgent(app, "mona@org.test", "Password123");

  await createUserDirectly({ name: "Eshan Employee", email: "eshan@org.test", password: "Password123", role: "employee" });
  employeeAgent = await loginAsAgent(app, "eshan@org.test", "Password123");
});

async function orgOptionCollectionExists() {
  const collections = await mongoose.connection.db.listCollections({ name: "orgoptions" }).toArray();
  return collections.length > 0;
}

async function storedOptionCount() {
  return (await orgOptionCollectionExists()) ? mongoose.connection.db.collection("orgoptions").countDocuments() : 0;
}

describe("GET /org-options", () => {
  it("returns the 11 built-in designations in the owner's order, each with its suggested role", async () => {
    const response = await employeeAgent.get("/api/v1/org-options");

    expect(response.status).toBe(200);
    expect(response.body.data.designations.map((option) => option.label)).toEqual(BUILT_IN_DESIGNATION_LABELS);

    const roleOf = Object.fromEntries(response.body.data.designations.map((option) => [option.label, option.suggestedRole]));
    expect(roleOf["CEO / MD"]).toBe("admin");
    expect(roleOf["Sr. Manager - Projects"]).toBe("manager");
    expect(roleOf["Manager - Sales"]).toBe("manager");
    expect(roleOf["Sr. Executive - Service"]).toBe("employee");
    expect(roleOf["Executive - Projects"]).toBe("employee");
    expect(roleOf["Executive - Sales"]).toBe("sales_associate");
    expect(roleOf.Accountant).toBe("accountant");
  });

  it("returns exactly the 5 departments; Services keeps the stored value 'service'", async () => {
    const response = await employeeAgent.get("/api/v1/org-options");

    expect(response.body.data.departments).toEqual([
      { value: "sales", label: "Sales", builtIn: true },
      { value: "projects", label: "Projects", builtIn: true },
      { value: "service", label: "Services", builtIn: true },
      { value: "finance", label: "Finance", builtIn: true },
      { value: "accounts", label: "Accounts", builtIn: true },
    ]);
  });

  it("reading never creates the collection", async () => {
    // clearAllCollections empties collections but keeps them, so start clean.
    if (await orgOptionCollectionExists()) {
      await mongoose.connection.db.dropCollection("orgoptions");
    }

    await employeeAgent.get("/api/v1/org-options").expect(200);

    expect(await orgOptionCollectionExists()).toBe(false);
  });

  it("needs a signed-in user", async () => {
    const { default: request } = await import("supertest");
    const response = await request(app).get("/api/v1/org-options");
    expect(response.status).toBe(401);
  });
});

describe("POST /org-options/designations", () => {
  it("the admin adds one — it is listed after the built-ins, with its suggested role", async () => {
    const response = await adminAgent
      .post("/api/v1/org-options/designations")
      .send({ name: "  Site   Supervisor ", suggestedRole: "employee" });

    expect(response.status).toBe(201);
    expect(response.body.data).toEqual({ value: "Site Supervisor", label: "Site Supervisor", suggestedRole: "employee", builtIn: false });

    const list = await employeeAgent.get("/api/v1/org-options");
    const labels = list.body.data.designations.map((option) => option.label);
    expect(labels.slice(0, 11)).toEqual(BUILT_IN_DESIGNATION_LABELS);
    expect(labels[11]).toBe("Site Supervisor");
  });

  it("only the admin may add — a manager and an employee get 403 and nothing is stored", async () => {
    expect((await managerAgent.post("/api/v1/org-options/designations").send({ name: "Boss" })).status).toBe(403);
    expect((await employeeAgent.post("/api/v1/org-options/designations").send({ name: "Boss" })).status).toBe(403);
    expect(await storedOptionCount()).toBe(0);
  });

  it("refuses a duplicate of a built-in or an added one (case-insensitive)", async () => {
    const builtIn = await adminAgent.post("/api/v1/org-options/designations").send({ name: "accountant" });
    expect(builtIn.status).toBe(409);
    expect(builtIn.body.errors[0].field).toBe("name");

    await adminAgent.post("/api/v1/org-options/designations").send({ name: "Draftsman" }).expect(201);
    const again = await adminAgent.post("/api/v1/org-options/designations").send({ name: "DRAFTSMAN" });
    expect(again.status).toBe(409);
  });

  it("refuses an empty name and an unknown suggested role", async () => {
    const empty = await adminAgent.post("/api/v1/org-options/designations").send({ name: "  " });
    expect(empty.status).toBe(400);
    expect(empty.body.errors[0].field).toBe("name");

    const badRole = await adminAgent.post("/api/v1/org-options/designations").send({ name: "Helper", suggestedRole: "customer" });
    expect(badRole.status).toBe(400);
    expect(badRole.body.errors[0].field).toBe("suggestedRole");
  });
});

describe("POST /org-options/departments", () => {
  it("the admin adds one; a user can then be put in it", async () => {
    const response = await adminAgent.post("/api/v1/org-options/departments").send({ name: "Human Resources" });

    expect(response.status).toBe(201);
    expect(response.body.data).toEqual({ value: "human_resources", label: "Human Resources", builtIn: false });

    const list = await employeeAgent.get("/api/v1/org-options");
    expect(list.body.data.departments.map((option) => option.label)).toEqual([
      "Sales",
      "Projects",
      "Services",
      "Finance",
      "Accounts",
      "Human Resources",
    ]);

    const created = await adminAgent.post("/api/v1/auth/register").send({
      name: "Hema HR",
      email: "hema@org.test",
      password: "Password123",
      role: "employee",
      department: "human_resources",
    });
    expect(created.status).toBe(201);
    expect(created.body.data.department).toBe("human_resources");
  });

  it("only the admin may add", async () => {
    expect((await managerAgent.post("/api/v1/org-options/departments").send({ name: "Legal" })).status).toBe(403);
    expect((await employeeAgent.post("/api/v1/org-options/departments").send({ name: "Legal" })).status).toBe(403);
  });

  it("refuses a duplicate label or value — including the old 'Service' and the new built-ins", async () => {
    for (const name of ["services", "Finance", "Service"]) {
      const response = await adminAgent.post("/api/v1/org-options/departments").send({ name });
      expect(response.status, name).toBe(409);
    }
  });
});

describe("Department and designation on a user", () => {
  it("Finance is accepted on create and on edit; an unknown department is refused under its field", async () => {
    const created = await adminAgent.post("/api/v1/auth/register").send({
      name: "Farah Finance",
      email: "farah@org.test",
      password: "Password123",
      role: "accountant",
      department: "finance",
    });
    expect(created.status).toBe(201);
    expect(created.body.data.department).toBe("finance");

    const bad = await adminAgent.patch(`/api/v1/users/${created.body.data._id}`).send({ department: "marketing" });
    expect(bad.status).toBe(400);
    expect(bad.body.errors[0].field).toBe("department");

    const badCreate = await adminAgent.post("/api/v1/auth/register").send({
      name: "Mark",
      email: "mark@org.test",
      password: "Password123",
      role: "employee",
      department: "marketing",
    });
    expect(badCreate.status).toBe(400);
    expect(badCreate.body.errors[0].field).toBe("department");
  });

  it("an existing 'service' user still loads and re-saves unchanged", async () => {
    const created = await adminAgent.post("/api/v1/auth/register").send({
      name: "Sunil Service",
      email: "sunil@org.test",
      password: "Password123",
      role: "employee",
      department: "service",
    });
    const saved = await adminAgent.patch(`/api/v1/users/${created.body.data._id}`).send({ department: "service", name: "Sunil S" });
    expect(saved.status).toBe(200);
    expect(saved.body.data.department).toBe("service");
  });

  it("designation is saved on create and edit; an old free-text title still saves", async () => {
    const created = await adminAgent.post("/api/v1/auth/register").send({
      name: "Pooja Projects",
      email: "pooja@org.test",
      password: "Password123",
      role: "manager",
      designation: "Manager - Projects",
    });
    expect(created.status).toBe(201);
    expect(created.body.data.designation).toBe("Manager - Projects");

    const edited = await adminAgent.patch(`/api/v1/users/${created.body.data._id}`).send({ designation: "Field Technician" });
    expect(edited.status).toBe(200);
    expect(edited.body.data.designation).toBe("Field Technician");
  });

  it("GET /users?department= filters by the real department; the picker list carries department and designation", async () => {
    await adminAgent.post("/api/v1/auth/register").send({
      name: "Fin One",
      email: "fin1@org.test",
      password: "Password123",
      role: "accountant",
      department: "finance",
      designation: "Accountant",
    });

    const list = await adminAgent.get("/api/v1/users?department=finance");
    expect(list.status).toBe(200);
    expect(list.body.data.map((user) => user.name)).toEqual(["Fin One"]);

    const dropdown = await employeeAgent.get("/api/v1/users/dropdown");
    const fin = dropdown.body.data.find((user) => user.name === "Fin One");
    expect(fin).toMatchObject({ department: "finance", designation: "Accountant" });
    expect(fin.email).toBeUndefined();
  });

  it("a user created without a designation has none (no backfill)", async () => {
    const created = await adminAgent.post("/api/v1/auth/register").send({
      name: "Nina",
      email: "nina@org.test",
      password: "Password123",
      role: "employee",
    });
    expect(created.body.data.designation).toBe("");
  });

  it("only the admin can set a designation (an employee on their own record gets 403)", async () => {
    const me = await employeeAgent.get("/api/v1/auth/me");
    const myId = me.body.data._id || me.body.data.user?._id;
    const response = await employeeAgent.patch(`/api/v1/users/${myId}`).send({ designation: "CEO / MD" });
    expect(response.status).toBe(403);
  });
});

describe("POST /auth/register — every refusal is clear (issue A)", () => {
  const valid = { name: "New Person", email: "new@org.test", password: "Password123", role: "employee" };

  it("a new email creates the user, with the Reporting Manager saved", async () => {
    const response = await adminAgent.post("/api/v1/auth/register").send({ ...valid, managerId: String(manager._id) });

    expect(response.status).toBe(201);
    expect(String(response.body.data.managerId)).toBe(String(manager._id));
  });

  it("a Reporting Manager who is not a manager or admin is refused under managerId", async () => {
    const employee = await createUserDirectly({ name: "Plain", email: "plain@org.test", password: "Password123", role: "employee" });
    const response = await adminAgent.post("/api/v1/auth/register").send({ ...valid, managerId: String(employee._id) });

    expect(response.status).toBe(400);
    expect(response.body.errors[0].field).toBe("managerId");
  });

  it("an existing ACTIVE email is a 409 naming that person", async () => {
    const response = await adminAgent.post("/api/v1/auth/register").send({ ...valid, email: "mona@org.test" });

    expect(response.status).toBe(409);
    expect(response.body.errors[0]).toMatchObject({ field: "email", existingUser: { name: "Mona Manager", isActive: true } });
  });

  it("an INACTIVE email is a 409 that says inactive", async () => {
    const { default: User } = await import("../user/user.model.js");
    await User.updateOne({ email: "eshan@org.test" }, { $set: { isActive: false } });

    const response = await adminAgent.post("/api/v1/auth/register").send({ ...valid, email: "eshan@org.test" });

    expect(response.status).toBe(409);
    expect(response.body.message).toContain("(inactive)");
    expect(response.body.errors[0]).toMatchObject({ field: "email", existingUser: { isActive: false } });
  });

  it("a missing role says 'Role is required' under role", async () => {
    const { role, ...withoutRole } = valid;
    const response = await adminAgent.post("/api/v1/auth/register").send(withoutRole);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Role is required");
    expect(response.body.errors[0].field).toBe("role");
  });

  it("a weak password states the rule under password", async () => {
    const response = await adminAgent.post("/api/v1/auth/register").send({ ...valid, password: "short" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Password must be at least 8 characters long");
    expect(response.body.errors[0].field).toBe("password");
  });

  it("a missing name and a bad email name their fields", async () => {
    const noName = await adminAgent.post("/api/v1/auth/register").send({ ...valid, name: "" });
    expect(noName.body.errors[0].field).toBe("name");

    const badEmail = await adminAgent.post("/api/v1/auth/register").send({ ...valid, email: "not-an-email" });
    expect(badEmail.body.errors[0].field).toBe("email");
  });

  it("only the admin can create users", async () => {
    const response = await managerAgent.post("/api/v1/auth/register").send(valid);
    expect(response.status).toBe(403);
  });
});
