import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import mongoose from "mongoose";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import User from "./user.model.js";
import DeletedUserAuditLog from "./deletedUserAuditLog.model.js";
import RefreshToken from "../auth/refreshToken.model.js";

/**
 * "Delete user" used to remove the User document for good (§7.28), keeping
 * only a snapshot in DeletedUserAuditLog. Since 14 Dec 2026 it is a soft
 * delete: the document stays, marked deleted, the person can no longer sign
 * in anywhere, and every list/picker behaves as if they were gone. An admin
 * can list deleted users and restore one (as inactive).
 */

let app;
let adminAgent;
let admin, manager;
let counter = 0;

async function rawUser(id) {
  return User.collection.findOne({ _id: new mongoose.Types.ObjectId(String(id)) });
}

/** A fresh employee reporting to `manager`, plus an agent logged in as them. */
async function createEmployee() {
  counter += 1;
  const email = `leaver${counter}@test.local`;
  const created = await adminAgent.post("/api/v1/auth/register").send({
    name: `Leaver ${counter}`,
    email,
    password: "Password123",
    role: "employee",
    managerId: manager._id,
  });
  expect(created.status).toBe(201);
  const agent = await loginAsAgent(app, email, "Password123");
  return { user: created.body.data, email, agent };
}

/** The existing web flow: deactivate first, then delete with a reason. */
async function deactivateAndDelete(userId, reason = "Left the company") {
  const deactivated = await adminAgent.patch(`/api/v1/users/${userId}/deactivate`).send({});
  expect(deactivated.status).toBe(200);
  return adminAgent.delete(`/api/v1/users/${userId}`).send({ reason });
}

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();

  admin = await createUserDirectly({ name: "Admin", email: "admin@test.local", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@test.local", "AdminPass123!");

  manager = (
    await adminAgent.post("/api/v1/auth/register").send({
      name: "Manager",
      email: "manager@test.local",
      password: "Password123",
      role: "manager",
    })
  ).body.data;
});

beforeEach(async () => {
  await DeletedUserAuditLog.collection.deleteMany({});
});

afterAll(async () => {
  await stopTestDatabase();
});

describe("DELETE /users/:id — soft delete", () => {
  it("keeps the document, marks it deleted and inactive, and still writes the audit snapshot", async () => {
    const { user } = await createEmployee();

    const response = await deactivateAndDelete(user._id);
    expect(response.status).toBe(200);

    const stored = await rawUser(user._id);
    expect(stored).not.toBeNull();
    expect(stored.isDeleted).toBe(true);
    expect(stored.isActive).toBe(false);
    expect(stored.deletedAt).toBeInstanceOf(Date);
    expect(String(stored.deletedBy)).toBe(String(admin._id));

    const logs = await DeletedUserAuditLog.find({ deletedUserId: user._id });
    expect(logs).toHaveLength(1);
    expect(logs[0].reason).toBe("Left the company");
    expect(String(logs[0].deletedBy)).toBe(String(admin._id));
    expect(logs[0].snapshot.email).toBe(user.email);
  });

  it("still requires a reason and still refuses an active user", async () => {
    const { user } = await createEmployee();

    const active = await adminAgent.delete(`/api/v1/users/${user._id}`).send({ reason: "x" });
    expect(active.status).toBe(400);

    await adminAgent.patch(`/api/v1/users/${user._id}/deactivate`).send({}).expect(200);
    const noReason = await adminAgent.delete(`/api/v1/users/${user._id}`).send({ reason: "  " });
    expect(noReason.status).toBe(400);
    expect((await rawUser(user._id)).isDeleted).not.toBe(true);
  });

  it("revokes every refresh token the user still holds", async () => {
    const { user } = await createEmployee();
    await adminAgent.patch(`/api/v1/users/${user._id}/deactivate`).send({}).expect(200);
    // A token that somehow survived deactivation (e.g. issued by an older build).
    await RefreshToken.create({
      userId: user._id,
      tokenHash: `hash-${user._id}`,
      deviceId: "phone-1",
      expiresAt: new Date(Date.now() + 86400000),
    });

    await adminAgent.delete(`/api/v1/users/${user._id}`).send({ reason: "Left" }).expect(200);

    const live = await RefreshToken.countDocuments({ userId: user._id, revokedAt: null });
    expect(live).toBe(0);
  });

  it("a second delete is a 404", async () => {
    const { user } = await createEmployee();
    await deactivateAndDelete(user._id);

    const again = await adminAgent.delete(`/api/v1/users/${user._id}`).send({ reason: "again" });

    expect(again.status).toBe(404);
  });
});

describe("A deleted user cannot sign in anywhere", () => {
  it("web login, mobile login, mobile refresh and /auth/me all answer 401", async () => {
    const { user, email, agent } = await createEmployee();
    const mobile = await agent.post("/api/v1/auth/mobile/login").send({ email, password: "Password123", deviceId: "d1" });
    expect(mobile.status).toBe(200);
    const { refreshToken } = mobile.body.data;

    await deactivateAndDelete(user._id);

    const web = await agent.post("/api/v1/auth/login").send({ email, password: "Password123" });
    expect(web.status).toBe(401);

    const mobileAgain = await agent.post("/api/v1/auth/mobile/login").send({ email, password: "Password123" });
    expect(mobileAgain.status).toBe(401);

    const refresh = await agent.post("/api/v1/auth/mobile/refresh").send({ refreshToken });
    expect(refresh.status).toBe(401);

    const me = await agent.get("/api/v1/auth/me");
    expect(me.status).toBe(401);
  });
});

describe("Deleted users are hidden from lists and pickers", () => {
  it("users list (incl. the inactive filter), get by id, dropdown and team members", async () => {
    const { user } = await createEmployee();
    const team = await adminAgent.post("/api/v1/teams").send({ name: "Field Team", headManagerId: manager._id });
    expect(team.status).toBe(201);

    await deactivateAndDelete(user._id);

    const all = await adminAgent.get("/api/v1/users");
    expect(all.body.data.map((u) => u._id)).not.toContain(user._id);

    const inactive = await adminAgent.get("/api/v1/users").query({ isActive: "false" });
    expect(inactive.body.data.map((u) => u._id)).not.toContain(user._id);

    expect((await adminAgent.get(`/api/v1/users/${user._id}`)).status).toBe(404);
    expect((await adminAgent.patch(`/api/v1/users/${user._id}`).send({ name: "Back" })).status).toBe(404);
    expect((await adminAgent.patch(`/api/v1/users/${user._id}/reactivate`).send({})).status).toBe(404);

    const dropdown = await adminAgent.get("/api/v1/users/dropdown");
    expect(dropdown.body.data.map((u) => u._id)).not.toContain(user._id);

    const members = await adminAgent.get(`/api/v1/teams/${team.body.data._id}/members`);
    expect(members.status).toBe(200);
    const memberIds = (members.body.data.members || members.body.data).map((m) => String(m._id));
    expect(memberIds).not.toContain(String(user._id));
  });

  it("a manager's view of their direct reports leaves the deleted one out", async () => {
    const { user } = await createEmployee();
    await deactivateAndDelete(user._id);

    const managerAgent = await loginAsAgent(app, "manager@test.local", "Password123");
    const reports = await managerAgent.get("/api/v1/users").query({ managerId: manager._id });

    expect(reports.body.data.map((u) => u._id)).not.toContain(user._id);
  });
});

describe("Re-using a deleted user's email", () => {
  it("creating a user with it is a clear 400 that points at restoring", async () => {
    const { user, email } = await createEmployee();
    await deactivateAndDelete(user._id);

    const response = await adminAgent.post("/api/v1/auth/register").send({
      name: "Someone New",
      email,
      password: "Password123",
      role: "employee",
    });

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/deleted user/i);
    expect(response.body.message).toMatch(/restore/i);
  });

  it("changing another user's email to it is refused the same way", async () => {
    const { user, email } = await createEmployee();
    await deactivateAndDelete(user._id);
    const { user: other } = await createEmployee();

    const response = await adminAgent.patch(`/api/v1/users/${other._id}`).send({ email });

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/deleted user/i);
  });
});

describe("Deleted users — admin list and restore", () => {
  it("GET /users/deleted is admin-only and lists deleted users with who/when", async () => {
    const { user, agent } = await createEmployee();
    await deactivateAndDelete(user._id);

    const managerAgent = await loginAsAgent(app, "manager@test.local", "Password123");
    expect((await managerAgent.get("/api/v1/users/deleted")).status).toBe(403);
    expect((await agent.get("/api/v1/users/deleted")).status).toBe(401);

    const response = await adminAgent.get("/api/v1/users/deleted");
    expect(response.status).toBe(200);
    const row = response.body.data.find((u) => u._id === user._id);
    expect(row).toBeTruthy();
    expect(row.deletedAt).toBeTruthy();
    expect(String(row.deletedBy?._id || row.deletedBy)).toBe(String(admin._id));
    expect(row.passwordHash).toBeUndefined();
    expect(response.body.data.every((u) => u.isDeleted === true)).toBe(true);
  });

  it("POST /users/:id/restore is admin-only and restores as INACTIVE until an admin re-activates", async () => {
    const { user, email } = await createEmployee();
    await deactivateAndDelete(user._id);

    const managerAgent = await loginAsAgent(app, "manager@test.local", "Password123");
    expect((await managerAgent.post(`/api/v1/users/${user._id}/restore`)).status).toBe(403);

    const response = await adminAgent.post(`/api/v1/users/${user._id}/restore`);
    expect(response.status).toBe(200);

    const stored = await rawUser(user._id);
    expect(stored.isDeleted).toBe(false);
    expect(stored.isActive).toBe(false);
    expect(stored.restoredAt).toBeInstanceOf(Date);
    expect(String(stored.restoredBy)).toBe(String(admin._id));

    // Visible again, but still cannot sign in until re-activated.
    expect((await adminAgent.get(`/api/v1/users/${user._id}`)).status).toBe(200);
    const blocked = await adminAgent.post("/api/v1/auth/login").send({ email, password: "Password123" });
    expect(blocked.status).toBe(403);

    await adminAgent.patch(`/api/v1/users/${user._id}/reactivate`).send({}).expect(200);
    const fresh = await loginAsAgent(app, email, "Password123");
    expect((await fresh.get("/api/v1/auth/me")).status).toBe(200);
  });

  it("restoring a user who is not deleted is a 404", async () => {
    const { user } = await createEmployee();

    expect((await adminAgent.post(`/api/v1/users/${user._id}/restore`)).status).toBe(404);
  });
});

describe("Users stored before soft delete existed", () => {
  it("a user with no isDeleted field at all can still sign in and is listed", async () => {
    const bcrypt = (await import("bcryptjs")).default;
    await User.collection.insertOne({
      name: "Legacy Person",
      email: "legacy@test.local",
      passwordHash: await bcrypt.hash("Password123", 10),
      role: "employee",
      isActive: true,
      permissions: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const legacyAgent = await loginAsAgent(app, "legacy@test.local", "Password123");
    expect((await legacyAgent.get("/api/v1/auth/me")).status).toBe(200);

    const list = await adminAgent.get("/api/v1/users");
    expect(list.body.data.map((u) => u.email)).toContain("legacy@test.local");
  });
});
