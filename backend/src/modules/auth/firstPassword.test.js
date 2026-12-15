import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import request from "supertest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";

/**
 * First sign-in (owner, 15 Dec 2026): the office gives everyone the same first
 * password, so a password an admin typed or reset only opens one screen —
 * "Please set your own password to continue." — until the person sets theirs.
 */
const { resetEmail } = vi.hoisted(() => ({ resetEmail: vi.fn() }));
vi.mock("../../services/email.service.js", () => ({
  sendPasswordResetEmail: resetEmail,
  sendWelcomeEmail: resetEmail,
  isEmailConfigured: () => true,
}));

const FIRST = "Welcome@123";
const OWN = "MyOwn#Pass9";
let app;
let User;
let adminAgent;
let email;
let counter = 0;

const signIn = async (password, address = email) => {
  const agent = request.agent(app);
  const response = await agent.post("/api/v1/auth/login").send({ email: address, password });
  return { agent, response };
};
const codes = (response) => (response.body.errors || []).map((entry) => entry.code);

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
  ({ default: User } = await import("../user/user.model.js"));
  await createUserDirectly({ name: "Admin", email: "admin@test.local", password: "Password123", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@test.local", "Password123");
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  resetEmail.mockReset();
  counter += 1;
  email = `new${counter}@test.local`;
  const created = await adminAgent.post("/api/v1/auth/register").send({ name: `New ${counter}`, email, password: FIRST, role: "manager" });
  expect(created.status).toBe(201);
});

describe("a password the admin typed", () => {
  it("signs in, says a new password is needed, and opens nothing else", async () => {
    const { agent, response } = await signIn(FIRST);
    expect(response.status).toBe(200);
    expect(response.body.data.mustChangePassword).toBe(true);
    expect((await agent.get("/api/v1/auth/me")).body.data.mustChangePassword).toBe(true);

    for (const path of ["/leads", "/users/dropdown", "/attendance/me?month=2026-12", "/users/me/permissions", "/notifications"]) {
      const refused = await agent.get(`/api/v1${path}`);
      expect(refused.status, path).toBe(403);
      expect(codes(refused), path).toContain("PASSWORD_CHANGE_REQUIRED");
      expect(refused.body.message).toMatch(/set your own password to continue/i);
    }
    expect((await agent.patch("/api/v1/users/me").send({ name: "X" })).status).toBe(403);
  });

  it("refuses a short password and the same one again", async () => {
    const { agent } = await signIn(FIRST);
    expect((await agent.post("/api/v1/auth/set-own-password").send({ newPassword: "short" })).status).toBe(400);
    const same = await agent.post("/api/v1/auth/set-own-password").send({ newPassword: FIRST });
    expect(same.status).toBe(400);
    expect(same.body.message).toMatch(/different/i);
    expect((await agent.get("/api/v1/users/dropdown")).status).toBe(403);
  });

  it("opens everything after the person sets their own, and the first password stops working", async () => {
    const { agent } = await signIn(FIRST);
    const set = await agent.post("/api/v1/auth/set-own-password").send({ newPassword: OWN });
    expect(set.status).toBe(200);
    expect(set.body.data.mustChangePassword).toBe(false);
    expect(set.body.data.passwordHash).toBeUndefined();
    expect((await agent.get("/api/v1/users/dropdown")).status).toBe(200);

    expect((await signIn(FIRST)).response.status).toBe(401);
    expect((await signIn(OWN)).response.body.data.mustChangePassword).toBe(false);
  });

  it("can still sign out from that screen", async () => {
    const { agent } = await signIn(FIRST);
    expect((await agent.post("/api/v1/auth/logout")).status).toBe(200);
  });

  it("is cleared by the link in the welcome email", async () => {
    const link = resetEmail.mock.calls.at(-1)[0].setPasswordUrl;
    const token = new URL(link).searchParams.get("token");
    expect((await request(app).post("/api/v1/auth/reset-password").send({ token, newPassword: FIRST })).status).toBe(400);
    expect((await request(app).post("/api/v1/auth/reset-password").send({ token, newPassword: OWN })).status).toBe(200);
    const { agent, response } = await signIn(OWN);
    expect(response.body.data.mustChangePassword).toBe(false);
    expect((await agent.get("/api/v1/users/dropdown")).status).toBe(200);
  });
});

describe("an admin's Reset password", () => {
  it("asks for a new one at the next sign-in and ends the older sessions", async () => {
    const before = await signIn(FIRST);
    await before.agent.post("/api/v1/auth/set-own-password").send({ newPassword: OWN });
    const user = await User.findOne({ email });
    await new Promise((resolve) => setTimeout(resolve, 1100));

    const reset = await adminAgent.patch(`/api/v1/users/${user._id}/reset-password`).send({ newPassword: FIRST });
    expect(reset.status).toBe(200);

    // Whoever held the old session must not be the one to set the new password.
    const old = await before.agent.post("/api/v1/auth/set-own-password").send({ newPassword: "Stolen#Pass1" });
    expect(old.status).toBe(401);
    expect(codes(old)).toContain("SESSION_EXPIRED");

    const { agent, response } = await signIn(FIRST);
    expect(response.body.data.mustChangePassword).toBe(true);
    expect((await agent.post("/api/v1/auth/set-own-password").send({ newPassword: "Another#Pass2" })).status).toBe(200);
  });

  it("does not ask an admin who reset their own password", async () => {
    const admin = await createUserDirectly({ name: "Second", email: `second${counter}@test.local`, password: "Password123", role: "admin" });
    const agent = await loginAsAgent(app, admin.email, "Password123");
    await agent.patch(`/api/v1/users/${admin._id}/reset-password`).send({ newPassword: OWN });
    expect((await User.findById(admin._id)).mustChangePassword).toBe(false);
  });
});

describe("the mobile app", () => {
  it("gets the same answer, keeps its own session and ends the others", async () => {
    const login = (deviceId) => request(app).post("/api/v1/auth/mobile/login").send({ email, password: FIRST, deviceId, deviceLabel: "Phone" });
    const mine = (await login("phone-a")).body.data;
    const other = (await login("phone-b")).body.data;
    expect(mine.user.mustChangePassword).toBe(true);

    const bearer = { Authorization: `Bearer ${mine.accessToken}` };
    const refused = await request(app).get("/api/v1/users/dropdown").set(bearer);
    expect(refused.status).toBe(403);
    expect(codes(refused)).toContain("PASSWORD_CHANGE_REQUIRED");

    const set = await request(app).post("/api/v1/auth/set-own-password").set(bearer).send({ newPassword: OWN, refreshToken: mine.refreshToken });
    expect(set.status).toBe(200);
    expect((await request(app).get("/api/v1/users/dropdown").set(bearer)).status).toBe(200);
    expect((await request(app).post("/api/v1/auth/mobile/refresh").send({ refreshToken: mine.refreshToken })).status).toBe(200);
    expect((await request(app).post("/api/v1/auth/mobile/refresh").send({ refreshToken: other.refreshToken })).status).toBe(401);
  });
});

describe("everyone else", () => {
  it("is not asked, has no stored flag, and cannot use the first-password endpoint", async () => {
    await createUserDirectly({ name: "Existing", email: `existing${counter}@test.local`, password: "Password123", role: "manager" });
    await User.collection.updateOne({ email: `existing${counter}@test.local` }, { $unset: { mustChangePassword: "", mustChangePasswordSince: "" } });
    const { agent, response } = await signIn("Password123", `existing${counter}@test.local`);
    expect(response.body.data.mustChangePassword).toBe(false);
    expect((await agent.get("/api/v1/users/dropdown")).status).toBe(200);

    const refused = await agent.post("/api/v1/auth/set-own-password").send({ newPassword: OWN });
    expect(refused.status).toBe(400);
    expect((await signIn(OWN, `existing${counter}@test.local`)).response.status).toBe(401);
  });
});
