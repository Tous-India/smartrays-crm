import { describe, it, expect } from "vitest";
import dayjs from "dayjs";
import { formatPaymentAmount, formatPaymentDate } from "./paymentFormat";

/**
 * Owner walk-through (11 Dec 2026), Payments → All payments: money received
 * on a project read "₹100,000" (every other money figure reads ₹1,00,000)
 * and "11 Dec 2026, 5:30 AM" — a project receipt is entered as a day only,
 * so the 5:30 AM was midnight UTC, not a time anybody recorded.
 */
describe("payment display", () => {
  it("groups rupees the Indian way, whatever the browser's own language", () => {
    // Node here defaults to Indian grouping; a Chrome set to English (US)
    // does not. Make a bare toLocaleString() behave like that browser.
    const original = Number.prototype.toLocaleString;
    Number.prototype.toLocaleString = function (locales, options) {
      return original.call(this, locales ?? "en-US", options);
    };
    try {
      expect(formatPaymentAmount(100000)).toBe("₹1,00,000");
      expect(formatPaymentAmount(2500)).toBe("₹2,500");
    } finally {
      Number.prototype.toLocaleString = original;
    }
  });

  it("shows only the day for money received on a project", () => {
    const value = "2026-12-11T00:00:00.000Z";
    expect(formatPaymentDate(value, { projectId: "p-1", date: value })).toBe(dayjs(value).format("DD MMM YYYY"));
  });

  it("keeps the time for a payment recorded with one", () => {
    const value = "2026-12-11T09:15:00.000Z";
    expect(formatPaymentDate(value, { date: value })).toBe(dayjs(value).format("DD MMM YYYY, h:mm A"));
    expect(formatPaymentDate(value)).toBe(dayjs(value).format("DD MMM YYYY, h:mm A"));
  });
});
