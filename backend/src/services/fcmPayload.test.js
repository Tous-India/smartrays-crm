import { describe, it, expect, vi } from "vitest";

const send = vi.fn(async () => "id");
vi.mock("firebase-admin/app", () => ({ cert: vi.fn(() => ({})), initializeApp: vi.fn(() => ({})) }));
vi.mock("firebase-admin/messaging", () => ({ getMessaging: () => ({ send }) }));
const { sendFcm } = await import("./fcm.service.js");

// Android itself shows a message with a `notification` block while the app is
// closed. A data-only one would need the app running.
describe("the FCM payload", () => {
  it("is a high-priority notification message with its channel, not data-only", async () => {
    await sendFcm({ token: "t", title: "T", body: "B", data: { type: "x" }, channelId: "smartrays_work" });
    expect(send).toHaveBeenCalledWith({
      token: "t",
      notification: { title: "T", body: "B" },
      data: { type: "x" },
      android: { priority: "high", notification: { channelId: "smartrays_work", sound: "default", priority: "high" } },
    });
  });
});
