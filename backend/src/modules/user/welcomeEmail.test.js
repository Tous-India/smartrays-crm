import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import request from "supertest";
import { startTestDatabase, stopTestDatabase, clearAllCollections } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import User from "./user.model.js";

/**
 * Welcome email (2026-12-10): when an admin creates a user, the new user is
 * emailed their name, login email, role, who created it, and a one-time
 * "Set your password" link valid 48 hours (the password-reset token flow —
 * never a password). Account creation succeeds even if the email fails; the
 * admin is told which; and an admin can resend it.
 *
 * The mailer is mocked at the module boundary: no test sends a real email.
 */
const sendWelcomeEmailMock = vi.fn(async () => {});
const isEmailConfiguredMock = vi.fn(() => true);
vi.mock("../../services/email.service.js", () => ({
  sendPasswordResetEmail: vi.fn(async () => {}),
  sendWelcomeEmail: (...args) => sendWelcomeEmailMock(...args),
  isEmailConfigured: () => isEmailConfiguredMock(),
}));

let app;
let adminAgent;

const ADMIN_EMAIL = "admin@test.local";
const ADMIN_PASSWORD = "AdminPass123!";
const NEW_USER = { name: "Ravi Kumar", email: "ravi@test.local", password: "Password123", role: "employee" };

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await clearAllCollections();
  sendWelcomeEmailMock.mockReset();
  sendWelcomeEmailMock.mockResolvedValue(undefined);
  isEmailConfiguredMock.mockReset();
  isEmailConfiguredMock.mockReturnValue(true);
  await createUserDirectly({ name: "Arjun Mehra", email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: "admin" });
  adminAgent = await loginAsAgent(app, ADMIN_EMAIL, ADMIN_PASSWORD);
});

describe("Welcome email on account creation", () => {
  it("emails the new user their details and a 48-hour set-password link — never a password", async () => {
    const response = await adminAgent.post("/api/v1/auth/register").send(NEW_USER);

    expect(response.status).toBe(201);
    expect(response.body.data.welcomeEmail).toEqual({ sent: true });
    expect(sendWelcomeEmailMock).toHaveBeenCalledTimes(1);

    const mail = sendWelcomeEmailMock.mock.calls[0][0];
    expect(mail).toEqual(
      expect.objectContaining({ to: "ravi@test.local", name: "Ravi Kumar", loginEmail: "ravi@test.local", role: "employee", createdBy: "Arjun Mehra" })
    );
    expect(mail.setPasswordUrl).toMatch(/\/reset-password\?token=[a-f0-9]{64}&welcome=1$/);
    expect(JSON.stringify(mail)).not.toContain("Password123");

    const stored = await User.findOne({ email: "ravi@test.local" }).select("+passwordResetToken +passwordResetExpiresAt");
    expect(stored.passwordResetToken).toBeTruthy();
    const hoursLeft = (stored.passwordResetExpiresAt.getTime() - Date.now()) / 3600e3;
    expect(hoursLeft).toBeGreaterThan(47.9);
    expect(hoursLeft).toBeLessThanOrEqual(48);
  });

  it("the link sets the new user's own password, once", async () => {
    await adminAgent.post("/api/v1/auth/register").send(NEW_USER);
    const token = new URL(sendWelcomeEmailMock.mock.calls[0][0].setPasswordUrl).searchParams.get("token");

    const set = await request(app).post("/api/v1/auth/reset-password").send({ token, newPassword: "MyOwnPass123" });
    expect(set.status).toBe(200);
    await loginAsAgent(app, "ravi@test.local", "MyOwnPass123");

    const again = await request(app).post("/api/v1/auth/reset-password").send({ token, newPassword: "Another123" });
    expect(again.status).toBe(400);
  });

  it("the account is still created when the email fails, and the admin is told", async () => {
    sendWelcomeEmailMock.mockRejectedValue(new Error("SMTP down"));

    const response = await adminAgent.post("/api/v1/auth/register").send(NEW_USER);

    expect(response.status).toBe(201);
    expect(response.body.data.welcomeEmail).toEqual({ sent: false });
    expect(await User.countDocuments({ email: "ravi@test.local" })).toBe(1);
  });

  it("with no email settings it does not try to send, and says it was not sent", async () => {
    isEmailConfiguredMock.mockReturnValue(false);

    const response = await adminAgent.post("/api/v1/auth/register").send(NEW_USER);

    expect(response.status).toBe(201);
    expect(response.body.data.welcomeEmail).toEqual({ sent: false });
    expect(sendWelcomeEmailMock).not.toHaveBeenCalled();
  });
});

describe("POST /users/:id/welcome-email (resend)", () => {
  it("an admin can resend it; a new link replaces the old one", async () => {
    const created = await adminAgent.post("/api/v1/auth/register").send(NEW_USER);
    const firstUrl = sendWelcomeEmailMock.mock.calls[0][0].setPasswordUrl;

    const response = await adminAgent.post(`/api/v1/users/${created.body.data._id}/welcome-email`).send({});

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ sent: true });
    expect(sendWelcomeEmailMock).toHaveBeenCalledTimes(2);
    const secondUrl = sendWelcomeEmailMock.mock.calls[1][0].setPasswordUrl;
    expect(secondUrl).not.toBe(firstUrl);

    const oldToken = new URL(firstUrl).searchParams.get("token");
    const old = await request(app).post("/api/v1/auth/reset-password").send({ token: oldToken, newPassword: "MyOwnPass123" });
    expect(old.status).toBe(400);
  });

  it("reports a failed resend without an error page", async () => {
    const created = await adminAgent.post("/api/v1/auth/register").send(NEW_USER);
    sendWelcomeEmailMock.mockRejectedValue(new Error("SMTP down"));

    const response = await adminAgent.post(`/api/v1/users/${created.body.data._id}/welcome-email`).send({});

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ sent: false });
  });

  it("is admin-only, and refuses a deactivated or unknown user", async () => {
    await createUserDirectly({ name: "Neha", email: "neha@test.local", password: "Password123", role: "manager" });
    const created = await adminAgent.post("/api/v1/auth/register").send(NEW_USER);
    const managerAgent = await loginAsAgent(app, "neha@test.local", "Password123");

    const forbidden = await managerAgent.post(`/api/v1/users/${created.body.data._id}/welcome-email`).send({});
    expect(forbidden.status).toBe(403);

    await User.updateOne({ email: "ravi@test.local" }, { isActive: false });
    const inactive = await adminAgent.post(`/api/v1/users/${created.body.data._id}/welcome-email`).send({});
    expect(inactive.status).toBe(400);

    const unknown = await adminAgent.post("/api/v1/users/64b000000000000000000000/welcome-email").send({});
    expect(unknown.status).toBe(404);
  });
});
