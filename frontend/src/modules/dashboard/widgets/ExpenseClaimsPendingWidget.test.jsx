import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import ExpenseClaimsPendingWidget from "./ExpenseClaimsPendingWidget";
import useSessionStore from "../../../store/sessionStore";
import * as expenseApi from "../../expense/api/expenseApi";

vi.mock("antd", async (importOriginal) => {
  const actual = await importOriginal();
  const mockMessage = { success: vi.fn(), error: vi.fn() };
  actual.App.useApp = () => ({ message: mockMessage });
  return { ...actual, message: mockMessage };
});

vi.mock("../../expense/api/expenseApi", () => ({ listExpenses: vi.fn(), approveExpense: vi.fn() }));

const CLAIMS = [
  { _id: "x1", kind: "claim", status: "pending", amount: 1250, categoryLabel: "Fuel", date: "2026-12-08", employeeId: { _id: "emp-1", name: "Priya" } },
  { _id: "x2", kind: "claim", status: "pending", amount: 300, categoryLabel: "Food", date: "2026-12-08", employeeId: { _id: "mgr-1", name: "Manager Me" } },
];

function renderWidget() {
  return render(
    <MemoryRouter>
      <ExpenseClaimsPendingWidget />
    </MemoryRouter>
  );
}

const setUser = (user) => useSessionStore.setState({ user, isAuthenticated: true, isLoading: false });

describe("ExpenseClaimsPendingWidget — claims to approve (UI redesign 2026-12)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setUser({ _id: "admin-1", role: "admin", permissions: {} });
  });

  it("lists pending claims (scope all for an admin) and approves one through approveExpense behind a confirm", async () => {
    expenseApi.listExpenses.mockResolvedValue({ data: { data: { items: CLAIMS, totals: {} } } });
    expenseApi.approveExpense.mockResolvedValue({});
    renderWidget();

    expect(await screen.findByText("Priya")).toBeInTheDocument();
    expect(screen.getByText("2 waiting · ₹1,550")).toBeInTheDocument();
    expect(expenseApi.listExpenses).toHaveBeenCalledWith({ scope: "all", status: "pending", kind: "claim" });
    expect(screen.getByRole("link", { name: "Review claim from Priya" })).toHaveAttribute("href", "/expenses?open=x1");

    await userEvent.click(screen.getByRole("button", { name: "Approve claim from Priya" }));
    await userEvent.click(await screen.findByRole("button", { name: "Approve" }));

    await waitFor(() => expect(expenseApi.approveExpense).toHaveBeenCalledWith("x1"));
    await waitFor(() => expect(expenseApi.listExpenses).toHaveBeenCalledTimes(2));
  });

  it("asks for the team's claims for a manager and never offers Approve on their own claim", async () => {
    setUser({ _id: "mgr-1", role: "manager", permissions: { expenses: { view_team: true, approve: true } } });
    expenseApi.listExpenses.mockResolvedValue({ data: { data: { items: CLAIMS, totals: {} } } });
    renderWidget();

    expect(await screen.findByText("Manager Me")).toBeInTheDocument();
    expect(expenseApi.listExpenses).toHaveBeenCalledWith({ scope: "team", status: "pending" });
    expect(screen.getByRole("button", { name: "Approve claim from Priya" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve claim from Manager Me" })).not.toBeInTheDocument();
  });

  it("shows the empty state when nothing is waiting", async () => {
    expenseApi.listExpenses.mockResolvedValue({ data: { data: { items: [], totals: {} } } });
    renderWidget();

    expect(await screen.findByText("No claims waiting")).toBeInTheDocument();
  });

  it("shows an inline error when the fetch fails", async () => {
    expenseApi.listExpenses.mockRejectedValue(new Error("down"));
    renderWidget();

    expect(await screen.findByText("Couldn't load this widget")).toBeInTheDocument();
  });

  it("renders nothing without expenses.approve", () => {
    setUser({ _id: "e1", role: "employee", permissions: { expenses: { view: true, view_team: true } } });
    const { container } = renderWidget();

    expect(container).toBeEmptyDOMElement();
    expect(expenseApi.listExpenses).not.toHaveBeenCalled();
  });
});
