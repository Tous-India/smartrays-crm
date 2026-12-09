import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import dayjs from "dayjs";
import MoneyKpisWidget from "./MoneyKpisWidget";
import useSessionStore from "../../../store/sessionStore";
import * as expenseApi from "../../expense/api/expenseApi";

vi.mock("../../expense/api/expenseApi", () => ({ getMoneySummary: vi.fn() }));

const THIS_MONTH = dayjs().format("YYYY-MM");
const LAST_MONTH = dayjs().subtract(1, "month").format("YYYY-MM");

function renderWidget() {
  return render(
    <MemoryRouter>
      <MoneyKpisWidget />
    </MemoryRouter>
  );
}

const setUser = (user) => useSessionStore.setState({ user, isAuthenticated: true, isLoading: false });

describe("MoneyKpisWidget — Money In / Money Out this month (UI redesign 2026-12)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setUser({ _id: "admin-1", role: "admin", permissions: {} });
  });

  it("shows a skeleton first, then this month's money in Indian format against last month, linking to Money In vs Out", async () => {
    expenseApi.getMoneySummary.mockResolvedValue({
      data: {
        data: {
          byMonth: [
            { month: THIS_MONTH, moneyIn: 150000, moneyOut: 40000, net: 110000 },
            { month: LAST_MONTH, moneyIn: 100000, moneyOut: 50000, net: 50000 },
          ],
        },
      },
    });
    const { container } = renderWidget();
    expect(container.querySelector(".ant-skeleton")).toBeInTheDocument();

    expect(await screen.findByText("₹1,50,000")).toBeInTheDocument();
    expect(screen.getByTestId("kpi-money-in")).toHaveTextContent("50%");
    expect(screen.getByTestId("kpi-money-out")).toHaveTextContent("₹40,000");
    expect(screen.getByTestId("kpi-money-out")).toHaveTextContent("20%");
    expect(screen.getAllByRole("link")[0]).toHaveAttribute("href", "/expenses?tab=money");
    // One call for both tiles: last month and this month.
    expect(expenseApi.getMoneySummary).toHaveBeenCalledTimes(1);
    expect(expenseApi.getMoneySummary.mock.calls[0][0].from).toBe(`${LAST_MONTH}-01`);
  });

  it("shows ₹0 and no change for a quiet month (the summary lists no months)", async () => {
    expenseApi.getMoneySummary.mockResolvedValue({ data: { data: { byMonth: [] } } });
    renderWidget();

    await waitFor(() => expect(screen.getByTestId("kpi-money-in")).toHaveTextContent("₹0"));
    expect(screen.getByTestId("kpi-money-in")).toHaveTextContent("No change");
  });

  it("shows an inline error on both tiles when the summary fails", async () => {
    expenseApi.getMoneySummary.mockRejectedValue(new Error("down"));
    renderWidget();

    expect(await screen.findAllByText("Couldn't load")).toHaveLength(2);
  });

  it("renders nothing without BOTH expenses.view_all and payments.view (what the server needs)", () => {
    setUser({ _id: "m-1", role: "manager", permissions: { expenses: { view_all: true } } });
    const { container } = renderWidget();

    expect(container).toBeEmptyDOMElement();
    expect(expenseApi.getMoneySummary).not.toHaveBeenCalled();
  });
});
