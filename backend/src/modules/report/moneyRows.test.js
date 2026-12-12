import { describe, it, expect } from "vitest";
import { buildMoneyRows } from "./report.service.js";

/**
 * Owner, 2026-12-12: the Money In vs Out export shows where Money In came
 * from: project receipts and "Other payments" (older payments with no project).
 */
describe("Money In vs Out export rows", () => {
  it("lists Money In by source right after the total", () => {
    const rows = buildMoneyRows({
      totals: { moneyIn: 105000, moneyOut: 40000, net: 65000 },
      moneyInBreakdown: { projectReceipts: 100000, otherPayments: 5000 },
      byMonth: [],
      byCategory: [],
      byCustomer: [],
      byProject: [],
    });

    expect(rows.slice(0, 3)).toEqual([
      { section: "Total", item: "All", moneyIn: 105000, moneyOut: 40000, net: 65000 },
      { section: "Money In by source", item: "Project receipts", moneyIn: 100000, moneyOut: null, net: null },
      { section: "Money In by source", item: "Other payments", moneyIn: 5000, moneyOut: null, net: null },
    ]);
  });
});
