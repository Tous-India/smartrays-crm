import { describe, it, expect } from "vitest";
import { presentationFor } from "./push.service.js";
import { NOTIFICATION_TYPES } from "../modules/notification/notification.model.js";

/**
 * App redesign (2026-12-10): every CRM notification also arrives as a phone
 * pop-up, so every type needs its own title and channel — none may fall back
 * to the bare "Smartrays" default.
 */
describe("push presentation", () => {
  it("gives every notification type its own title and a known channel", () => {
    const channels = ["smartrays_work", "smartrays_leave", "smartrays_attendance", "smartrays_reminders", "smartrays_general"];
    const missing = NOTIFICATION_TYPES.filter((type) => presentationFor(type).title === "Smartrays");
    expect(missing).toEqual([]);
    NOTIFICATION_TYPES.forEach((type) => expect(channels).toContain(presentationFor(type).channelId));
  });
});
