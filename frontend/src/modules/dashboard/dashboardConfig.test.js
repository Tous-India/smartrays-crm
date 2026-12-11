import { describe, it, expect, vi } from "vitest";

vi.mock("./widgets/MoneyKpisWidget", () => ({ default: function MoneyKpisWidget() { return null; } }));
vi.mock("./widgets/MoneyInOutChartWidget", () => ({ default: function MoneyInOutChartWidget() { return null; } }));
vi.mock("./widgets/ExpenseClaimsPendingWidget", () => ({ default: function ExpenseClaimsPendingWidget() { return null; } }));
vi.mock("./widgets/MyLeaveWidget", () => ({ default: function MyLeaveWidget() { return null; } }));

import { getDashboardWidgetsForRole } from "./dashboardConfig";
import MoneyKpisWidget from "./widgets/MoneyKpisWidget";
import MoneyInOutChartWidget from "./widgets/MoneyInOutChartWidget";
import ExpenseClaimsPendingWidget from "./widgets/ExpenseClaimsPendingWidget";
import MyLeaveWidget from "./widgets/MyLeaveWidget";

// App parity B0 (2026-12-11): the accountant role had NO dashboard at all.
describe("dashboard config — accountant", () => {
  it("gives the accountant the money tiles, the money chart, claims to check and their own leave", () => {
    const widgets = getDashboardWidgetsForRole("accountant").map((entry) => entry.widget);
    expect(widgets).toContain(MoneyKpisWidget);
    expect(widgets).toContain(MoneyInOutChartWidget);
    expect(widgets).toContain(ExpenseClaimsPendingWidget);
    expect(widgets).toContain(MyLeaveWidget);
    expect(getDashboardWidgetsForRole("accountant")[0].size).toBe("kpi");
  });

  it("every configured role has a non-empty dashboard except the customer portal", () => {
    for (const role of ["admin", "manager", "sales_associate", "employee", "accountant"]) {
      expect(getDashboardWidgetsForRole(role).length).toBeGreaterThan(0);
    }
  });
});
