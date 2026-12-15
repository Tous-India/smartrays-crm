import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import process from "node:process";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import FilterBar from "./FilterBar";

const SRC = resolve(process.cwd(), "src");
const css = readFileSync(join(SRC, "styles/index.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

// Every filter / export bar of the CRM. The Payments and Projects pages adopt
// it with their own rework (15 Dec 2026).
const BARS = [
  "modules/expense/components/ExpenseList.jsx",
  "modules/reports/components/ExportForm.jsx",
  "modules/reports/components/DateRangeFilter.jsx",
  "modules/reports/components/LeadDetailReportPage.jsx",
  "modules/lead/components/LeadFiltersBar.jsx",
  "modules/customer/components/CustomersFiltersBar.jsx",
  "modules/attendance/components/AdminAttendanceView.jsx",
  "modules/attendance/components/TeamAttendanceView.jsx",
  "modules/attendance/components/PersonalAttendanceView.jsx",
  "modules/attendance/components/DailyAttendanceView.jsx",
  "modules/attendance/components/MonthlySheetView.jsx",
  "modules/leave/components/LeaveSection.jsx",
  "modules/location/components/LocationHistoryMap.jsx",
  "modules/complaint/components/ComplaintsPage.jsx",
  "modules/visit/components/VisitsPage.jsx",
  "modules/admin/components/AuditLogPage.jsx",
  "modules/team/components/TeamManagementPage.jsx",
  "modules/user/components/UserManagementPage.jsx",
];

describe("FilterBar", () => {
  it("filters first, the actions together at the end", () => {
    render(
      <FilterBar boxed actions={<button>Download</button>} data-testid="bar">
        <span>Status</span>
      </FilterBar>
    );
    const bar = screen.getByTestId("bar");
    expect(bar).toHaveClass("app-filter-bar", "bg-ink-50");
    expect(bar.lastElementChild).toHaveClass("app-filter-bar-actions");
    expect(bar.lastElementChild).toContainElement(screen.getByRole("button", { name: "Download" }));
  });

  it("wraps on a small screen and is one line from 1280 px", () => {
    expect(css).toMatch(/\.app-filter-bar,\s*\.app-filter-bar-actions\s*\{[^}]*flex-wrap:\s*wrap/);
    const desktop = css.slice(css.indexOf("@media (min-width: 1280px)", css.indexOf(".app-filter-bar-actions")));
    expect(desktop).toMatch(/^[^{]*\{\s*\.app-filter-bar,\s*\.app-filter-bar-actions\s*\{[^}]*flex-wrap:\s*nowrap/);
  });

  it.each(BARS)("%s uses it", (file) => {
    expect(readFileSync(join(SRC, file), "utf8")).toMatch(/<FilterBar\b/);
  });
});
