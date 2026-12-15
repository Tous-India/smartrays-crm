import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import PayrollPage from "./PayrollPage";
import PayslipDetailPage from "./PayslipDetailPage";
import useSessionStore from "../store/sessionStore";
import * as payrollApi from "../modules/payroll/api/payrollApi";
import * as reportApi from "../services/reportApi";

// Staff hold payroll.view ("own payslip only") and see Payroll in the
// sidebar, but the page and the payslip link both said "This page is coming
// soon" (2026-12-07 overnight E2E). Now: their approved payslips, each a PDF.
vi.mock("../modules/payroll/api/payrollApi", async (importOriginal) => ({
  ...(await importOriginal()),
  listPayroll: vi.fn(),
  downloadPayslip: vi.fn(),
}));
vi.mock("../services/reportApi", () => ({ generateReport: vi.fn(), triggerBlobDownload: vi.fn() }));
vi.mock("../modules/payroll/components/PayrollYearView", () => ({ default: () => <div>Pay runs</div> }));

const EMPLOYEE = { _id: "emp-1", name: "Deepak", role: "employee", permissions: { payroll: { view: true } } };
const PDF = new Blob(["%PDF"]);

beforeEach(() => {
  vi.clearAllMocks();
  payrollApi.listPayroll.mockResolvedValue({
    data: {
      data: [
        { _id: "p-dec", year: 2026, month: 12, status: "review", netAmount: 30000 },
        { _id: "p-nov", year: 2026, month: 11, status: "approved", netAmount: 29581 },
        { _id: "p-oct", year: 2026, month: 10, status: "paid", netAmount: 31000 },
      ],
    },
  });
  payrollApi.downloadPayslip.mockResolvedValue({ data: PDF });
});

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/payroll" element={<PayrollPage />} />
        <Route path="/payroll/:id/payslip" element={<PayslipDetailPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe("Payroll for staff", () => {
  it("lists their own approved and paid payslips, newest first, and downloads one", async () => {
    useSessionStore.setState({ user: EMPLOYEE });
    renderAt("/payroll");

    expect(await screen.findByText("November 2026")).toBeInTheDocument();
    expect(screen.getByText("October 2026")).toBeInTheDocument();
    // Under review: no payslip yet (the server refuses one on purpose).
    expect(screen.queryByText("December 2026")).not.toBeInTheDocument();
    expect(screen.queryByText(/coming soon/)).not.toBeInTheDocument();
    expect(payrollApi.listPayroll).toHaveBeenCalledWith({ scope: "own" });

    await userEvent.click(screen.getAllByRole("button", { name: /Download PDF/ })[0]);
    await waitFor(() => expect(payrollApi.downloadPayslip).toHaveBeenCalledWith("p-nov"));
    expect(reportApi.triggerBlobDownload).toHaveBeenCalledWith(PDF, "payslip-2026-11.pdf");
  });

  it("says so when there is no payslip yet", async () => {
    useSessionStore.setState({ user: EMPLOYEE });
    payrollApi.listPayroll.mockResolvedValue({ data: { data: [] } });
    renderAt("/payroll");
    expect(await screen.findByText("No approved payslips yet")).toBeInTheDocument();
  });

// Owner decision 15 Dec 2026: managers see their own payslips by default.
  it("a manager with no payroll grant still gets their own payslips", async () => {
    useSessionStore.setState({ user: { _id: "m-1", name: "Ritu", role: "manager", permissions: {} } });
    renderAt("/payroll");

    expect(await screen.findByText("November 2026")).toBeInTheDocument();
    expect(screen.queryByText("Pay runs")).not.toBeInTheDocument();
    expect(payrollApi.listPayroll).toHaveBeenCalledWith({ scope: "own" });
  });

  it("someone with no payroll access is told so, not 'coming soon'", () => {
    useSessionStore.setState({ user: { _id: "s-1", name: "Asha", role: "sales_associate", permissions: {} } });
    renderAt("/payroll");

    expect(screen.getByText("You do not have permission to view payroll.")).toBeInTheDocument();
    expect(payrollApi.listPayroll).not.toHaveBeenCalled();
  });

  it("whoever runs payroll still gets the pay runs", () => {
    useSessionStore.setState({ user: { _id: "a", role: "admin", permissions: {} } });
    renderAt("/payroll");
    expect(screen.getByText("Pay runs")).toBeInTheDocument();
  });

  it("a payslip link downloads that payslip", async () => {
    useSessionStore.setState({ user: EMPLOYEE });
    renderAt("/payroll/p-nov/payslip");

    expect(screen.queryByText(/coming soon/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Download PDF/ }));
    await waitFor(() => expect(payrollApi.downloadPayslip).toHaveBeenCalledWith("p-nov"));
    expect(reportApi.triggerBlobDownload).toHaveBeenCalledWith(PDF, "payslip.pdf");
  });
});
