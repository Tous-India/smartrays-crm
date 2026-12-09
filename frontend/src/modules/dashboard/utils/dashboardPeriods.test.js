import { describe, it, expect } from "vitest";
import dayjs from "dayjs";
import { fillMonths, lastMonthKeys, lastMonthsRange, percentChange, shortRupees, startOfWeekMonday, todayLine, weekWindows } from "./dashboardPeriods";

describe("dashboard periods (UI redesign 2026-12)", () => {
  const wednesday = dayjs("2026-12-09T15:30:00");

  it("weeks start on Monday, and last week is compared up to the same moment", () => {
    expect(startOfWeekMonday(wednesday).format("YYYY-MM-DD HH:mm")).toBe("2026-12-07 00:00");
    expect(startOfWeekMonday(dayjs("2026-12-13T10:00:00")).format("YYYY-MM-DD")).toBe("2026-12-07"); // Sunday
    expect(startOfWeekMonday(dayjs("2026-12-07T00:00:00")).format("YYYY-MM-DD")).toBe("2026-12-07"); // Monday
    const { lastStart, lastEnd } = weekWindows(wednesday);
    expect(lastStart.format("YYYY-MM-DD")).toBe("2026-11-30");
    expect(lastEnd.format("YYYY-MM-DD HH:mm")).toBe("2026-12-02 15:30");
  });

  it("covers whole months, this month included, and fills quiet months with zero", () => {
    expect(lastMonthsRange(6, wednesday)).toEqual({ from: "2026-07-01", to: "2026-12-31" });
    expect(lastMonthKeys(3, wednesday)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(fillMonths([{ month: "2026-11", moneyIn: 5, moneyOut: 2 }], ["2026-10", "2026-11"])).toEqual([
      { month: "2026-10", moneyIn: 0, moneyOut: 0 },
      { month: "2026-11", moneyIn: 5, moneyOut: 2 },
    ]);
  });

  it("gives a whole-number change, or nothing when there is nothing to compare with", () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(0, 0)).toBe(0);
    expect(percentChange(3, 0)).toBeNull();
    expect(percentChange(undefined, 4)).toBeNull();
  });

  it("formats the date line and short Indian money for chart axes", () => {
    expect(todayLine(wednesday)).toBe("Wednesday, 9 December");
    expect(shortRupees(950)).toBe("₹950");
    expect(shortRupees(12500)).toBe("₹12.5K");
    expect(shortRupees(420000)).toBe("₹4.2L");
    expect(shortRupees(13000000)).toBe("₹1.3Cr");
  });
});
