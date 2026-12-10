import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ComingUpWidget from "./ComingUpWidget";
import useSessionStore from "../../../store/sessionStore";
import * as amcApi from "../../amc/api/amcApi";
import * as payrollApi from "../../payroll/api/payrollApi";

vi.mock("../../amc/api/amcApi", () => ({ listAmc: vi.fn() }));
vi.mock("../../payroll/api/payrollApi", () => ({ listPayroll: vi.fn() }));

const day = 24 * 60 * 60 * 1000;
const at = (offsetDays) => new Date(Date.now() + offsetDays * day).toISOString();

function renderWidget() {
  return render(
    <MemoryRouter>
      <ComingUpWidget />
    </MemoryRouter>
  );
}

function setUser(user) {
  useSessionStore.setState({ user, isAuthenticated: true, isLoading: false });
}

describe("ComingUpWidget", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    amcApi.listAmc.mockResolvedValue({ data: { data: [{ renewalDate: at(10) }, { renewalDate: at(60) }, { renewalDate: at(-1) }] } });
    payrollApi.listPayroll.mockResolvedValue({ data: { data: [{ _id: "p1" }, { _id: "p2" }] } });
    setUser({ _id: "admin-1", role: "admin", permissions: {} });
  });

  it("shows AMC renewals due in 30 days and this month's payroll in one card", async () => {
    renderWidget();

    const amcRow = await screen.findByTestId("coming-up-amc");
    expect(within(amcRow).getByText("1 due in the next 30 days")).toBeInTheDocument();
    expect(within(amcRow).getByRole("link", { name: "View AMC renewals" })).toHaveAttribute("href", "/customers");

    const payrollRow = screen.getByTestId("coming-up-payroll");
    expect(within(payrollRow).getByText("2 employees processed")).toBeInTheDocument();
    expect(within(payrollRow).getByText("Run")).toBeInTheDocument();
    expect(payrollApi.listPayroll).toHaveBeenCalledWith(expect.objectContaining({ scope: "all" }));
  });

  it("says payroll has not been run when there are no records this month", async () => {
    payrollApi.listPayroll.mockResolvedValue({ data: { data: [] } });
    renderWidget();

    const payrollRow = await screen.findByTestId("coming-up-payroll");
    expect(within(payrollRow).getByText("Not run yet this month")).toBeInTheDocument();
  });

  it("shows only the AMC row for a user without payroll.run, and never fetches payroll", async () => {
    setUser({ _id: "mgr-1", role: "manager", permissions: { amc: { view: true } } });
    renderWidget();

    await screen.findByTestId("coming-up-amc");
    expect(screen.queryByTestId("coming-up-payroll")).not.toBeInTheDocument();
    expect(payrollApi.listPayroll).not.toHaveBeenCalled();
  });

  it("renders nothing with neither permission", () => {
    setUser({ _id: "emp-1", role: "employee", permissions: {} });
    const { container } = renderWidget();

    expect(container).toBeEmptyDOMElement();
    expect(amcApi.listAmc).not.toHaveBeenCalled();
  });
});
