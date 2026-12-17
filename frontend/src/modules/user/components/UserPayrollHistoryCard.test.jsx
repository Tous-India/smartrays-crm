import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import UserPayrollHistoryCard from "./UserPayrollHistoryCard";
import * as payrollApi from "../../payroll/api/payrollApi";

vi.mock("../../payroll/api/payrollApi", () => ({ listPayroll: vi.fn() }));

// An employee record's Payroll History linked every month to a payslip,
// including a month still under review, whose payslip the server refuses
// (2026-12-07 overnight E2E). Only final months link; the rest say why not.
describe("UserPayrollHistoryCard", () => {
  it("links approved and paid months, and marks a month not final yet", async () => {
    payrollApi.listPayroll.mockResolvedValue({
      data: {
        data: [
          { _id: "p-dec", employeeId: "u1", year: 2026, month: 12, status: "review", netAmount: 26000 },
          { _id: "p-nov", employeeId: "u1", year: 2026, month: 11, status: "approved", netAmount: 26000 },
          { _id: "x", employeeId: "u2", year: 2026, month: 11, status: "paid", netAmount: 1 },
        ],
      },
    });
    render(
      <MemoryRouter>
        <UserPayrollHistoryCard userId="u1" />
      </MemoryRouter>
    );

    const november = await screen.findByRole("link", { name: "November 2026" });
    expect(november).toHaveAttribute("href", "/payroll/p-nov/payslip");
    expect(screen.getByText("December 2026")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "December 2026" })).not.toBeInTheDocument();
    expect(screen.getByText("Not final yet")).toBeInTheDocument();
  });
});
