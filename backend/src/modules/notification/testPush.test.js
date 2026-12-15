import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import mongoose from "mongoose";
import { startTestDatabase, stopTestDatabase, clearAllCollections } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";

vi.mock("../../services/webPush.service.js", () => ({ sendPush: vi.fn(async () => {}) }));

const fcmState = { enabled: true };
vi.mock("../../services/fcm.service.js", async () => ({
  ...(await vi.importActual("../../services/fcm.service.js")),
  isFcmEnabled: vi.fn(() => fcmState.enabled),
  sendFcm: vi.fn(async () => "projects/x/messages/1"),
}));

/**
 * "Send test notification" (owner, 15 Dec 2026): one push straight to a
 * person's phones, no business record, and a plain answer about what happened.
 */
let app, DeviceToken, createNotification, sendFcm, admin, employee, adminAgent, employeeAgent;
const TEXT = "Test from Smartrays CRM — notifications are working ✓";

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
  ({ default: DeviceToken } = await import("./deviceToken.model.js"));
  ({ createNotification } = await import("./notification.service.js"));
  ({ sendFcm } = await import("../../services/fcm.service.js"));
});
afterAll(stopTestDatabase);

beforeEach(async () => {
  await clearAllCollections();
  vi.clearAllMocks();
  sendFcm.mockImplementation(async () => "projects/x/messages/1");
  fcmState.enabled = true;
  admin = await createUserDirectly({ name: "Admin", email: "admin@test.local", password: "password123", role: "admin" });
  employee = await createUserDirectly({ name: "Emp", email: "emp@test.local", password: "password123", role: "employee" });
  adminAgent = await loginAsAgent(app, "admin@test.local", "password123");
  employeeAgent = await loginAsAgent(app, "emp@test.local", "password123");
});

const toEmployee = async () => (await adminAgent.post(`/api/v1/users/${employee._id}/test-notification`).expect(200)).body.data;

describe("send test notification", () => {
  it("sends one push to each of the person's phones and creates no record anywhere", async () => {
    await DeviceToken.create({ userId: employee._id, token: "phone-1", appVersion: "2.6" });
    await DeviceToken.create({ userId: admin._id, token: "someone-else" });
    const counts = async () => {
      const result = {};
      for (const { name } of await mongoose.connection.db.listCollections().toArray()) result[name] = await mongoose.connection.db.collection(name).countDocuments();
      return result;
    };
    const before = await counts();

    const data = await toEmployee();

    expect(data).toMatchObject({ sent: 1, message: "Sent to 1 device" });
    expect(sendFcm).toHaveBeenCalledTimes(1);
    expect(sendFcm.mock.calls[0][0]).toMatchObject({ token: "phone-1", body: TEXT, data: { type: "test_notification" }, channelId: "smartrays_general_v2" });
    expect(await counts()).toEqual(before);
    expect(JSON.stringify(data)).not.toContain("phone-1");
  });

  it("anyone can test their own phone; only the admin can test someone else's", async () => {
    await DeviceToken.create({ userId: employee._id, token: "mine" });
    expect((await employeeAgent.post("/api/v1/notifications/test").expect(200)).body.data.sent).toBe(1);
    await employeeAgent.post(`/api/v1/users/${admin._id}/test-notification`).expect(403);
    await adminAgent.post(`/api/v1/users/${new mongoose.Types.ObjectId()}/test-notification`).expect(404);
  });

  it("says when the app was never signed in on a phone", async () => {
    expect(await toEmployee()).toMatchObject({ sent: 0, reason: "no_app", message: expect.stringMatching(/no app installed/i) });
    expect(sendFcm).not.toHaveBeenCalled();
  });

  it("says when every phone is signed out", async () => {
    await DeviceToken.create({ userId: employee._id, token: "old", isActive: false });
    expect(await toEmployee()).toMatchObject({ sent: 0, reason: "signed_out", message: expect.stringMatching(/sign in/i) });
  });

  it("says when the token has expired, and stops using it", async () => {
    await DeviceToken.create({ userId: employee._id, token: "dead" });
    sendFcm.mockRejectedValue(Object.assign(new Error("gone"), { code: "messaging/registration-token-not-registered" }));
    expect(await toEmployee()).toMatchObject({ sent: 0, reason: "token_expired", message: expect.stringMatching(/token expired/i) });
    expect((await DeviceToken.findOne({ token: "dead" })).isActive).toBe(false);
  });

  it("gives Firebase's error code for any other failure", async () => {
    await DeviceToken.create({ userId: employee._id, token: "t" });
    sendFcm.mockRejectedValue(Object.assign(new Error("x"), { code: "messaging/third-party-auth-error" }));
    expect(await toEmployee()).toMatchObject({ sent: 0, reason: "failed", message: expect.stringContaining("messaging/third-party-auth-error") });
  });

  it("warns when notifications are off on the phone", async () => {
    await employeeAgent.post("/api/v1/notifications/devices").send({ token: "muted", appVersion: "2.6", notificationsAllowed: false }).expect(201);
    expect(await toEmployee()).toMatchObject({ sent: 1, reason: "notifications_off", message: expect.stringMatching(/notifications are off/i) });
    await employeeAgent.post("/api/v1/notifications/devices").send({ token: "muted", notificationsAllowed: "no" }).expect(400);
  });

  it("says when push is not switched on for the server", async () => {
    fcmState.enabled = false;
    await DeviceToken.create({ userId: employee._id, token: "t" });
    expect(await toEmployee()).toMatchObject({ sent: 0, reason: "push_disabled" });
  });
});

describe("Android channel by app version", () => {
  it("2.6 and later get the high-importance channels, older apps keep the channels they have", async () => {
    await DeviceToken.create({ userId: employee._id, token: "new", appVersion: "2.10" });
    await DeviceToken.create({ userId: employee._id, token: "old", appVersion: "0.0.1" });
    await DeviceToken.create({ userId: employee._id, token: "unknown" });
    await createNotification(employee._id, "attendance_check_out", "Checked out");
    await createNotification(employee._id, "service_assigned", "Job");
    const channels = sendFcm.mock.calls.map(([m]) => `${m.token}:${m.channelId}`).sort();
    expect(channels).toEqual([
      "new:smartrays_attendance_v2",
      "new:smartrays_work",
      "old:smartrays_attendance",
      "old:smartrays_work",
      "unknown:smartrays_attendance",
      "unknown:smartrays_work",
    ]);
  });
});
