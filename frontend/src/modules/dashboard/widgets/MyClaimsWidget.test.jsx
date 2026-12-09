import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import MyClaimsWidget from "./MyClaimsWidget";
import useSessionStore from "../../../store/sessionStore";
import * as expenseApi from "../../expense/api/expenseApi";

vi.mock("../../expense/api/expenseApi", () => ({ listExpenses: vi.fn() }));

function renderWidget() {
  return render(
    <MemoryRouter>
      <MyClaimsWidget />
    </MemoryRouter>
  );
}

const setUser = (permissions) => useSessionStore.setState({ user: { _id: "emp-1", role: "employee", permissions }, isAuthenticated: true, isLoading: false });

describe("MyClaimsWidget — my own expense claims (UI redesign 2026-12)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setUser({ expenses: { view: true } });
  });

  it("shows the server's waiting and owed-back totals and my latest claims (scope own)", async () => {
    expenseApi.listExpenses.mockResolvedValue({
      data: {
        data: {
          items: [{ _id: "c1", kind: "claim", status: "approved", amount: 1800, categoryLabel: "Fuel", date: "2026-12-05" }],
          totals: { pending: 450, owedBack: 1800 },
        },
      },
    });
    renderWidget();

    expect(await screen.findByText("Fuel")).toBeInTheDocument();
    expect(screen.getByTestId("my-claims-pending")).toHaveTextContent("₹450");
    expect(screen.getByTestId("my-claims-owed")).toHaveTextContent("₹1,800");
    expect(screen.getByText("Approved")).toBeInTheDocument();
    expect(expenseApi.listExpenses).toHaveBeenCalledWith({ scope: "own" });
  });

  it("says so when there are no claims yet", async () => {
    expenseApi.listExpenses.mockResolvedValue({ data: { data: { items: [], totals: {} } } });
    renderWidget();

    expect(await screen.findByText("No claims yet.")).toBeInTheDocument();
  });

  it("shows an inline error when the fetch fails", async () => {
    expenseApi.listExpenses.mockRejectedValue(new Error("down"));
    renderWidget();

    expect(await screen.findByText("Couldn't load this widget")).toBeInTheDocument();
  });

  it("renders nothing without expenses.view", () => {
    setUser({});
    const { container } = renderWidget();

    expect(container).toBeEmptyDOMElement();
    expect(expenseApi.listExpenses).not.toHaveBeenCalled();
  });
});
