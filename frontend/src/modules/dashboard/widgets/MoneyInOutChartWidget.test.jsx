import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import dayjs from "dayjs";
import MoneyInOutChartWidget from "./MoneyInOutChartWidget";
import useSessionStore from "../../../store/sessionStore";
import * as expenseApi from "../../expense/api/expenseApi";

vi.mock("../../expense/api/expenseApi", () => ({ getMoneySummary: vi.fn() }));

// jsdom has no canvas (see reports/analyticsCharts.test.jsx): the chart is a
// stub that prints the series and colours it was given.
vi.mock("@ant-design/charts", () => ({
  Column: (props) => <div data-testid="chart-stub">{JSON.stringify({ data: props.data, range: props.scale.color.range })}</div>,
}));

const THIS_MONTH = dayjs().format("YYYY-MM");

function renderWidget() {
  return render(
    <MemoryRouter>
      <MoneyInOutChartWidget />
    </MemoryRouter>
  );
}

const setUser = (user) => useSessionStore.setState({ user, isAuthenticated: true, isLoading: false });

describe("MoneyInOutChartWidget — last 6 months (UI redesign 2026-12)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setUser({ _id: "admin-1", role: "admin", permissions: {} });
  });

  it("asks for six whole months, fills quiet months with zero, and draws In in navy and Out in the danger tone", async () => {
    expenseApi.getMoneySummary.mockResolvedValue({ data: { data: { byMonth: [{ month: THIS_MONTH, moneyIn: 250000, moneyOut: 100000, net: 150000 }] } } });
    const { container } = renderWidget();
    expect(container.querySelector(".ant-skeleton")).toBeInTheDocument();

    // The chart is lazy-loaded; the first dynamic import is slow under the test runner.
    const chart = await screen.findByTestId("chart-stub", {}, { timeout: 15000 });
    const { data, range } = JSON.parse(chart.textContent);
    expect(data).toHaveLength(12); // 6 months × In/Out
    expect(data.filter((point) => point.amount === 0)).toHaveLength(10);
    expect(range).toEqual(["#163b78", "#f04438"]);

    expect(screen.getByTestId("money-chart-totals")).toHaveTextContent("₹2,50,000");
    expect(screen.getByTestId("money-chart-totals")).toHaveTextContent("₹1,50,000");
    expect(expenseApi.getMoneySummary).toHaveBeenCalledWith({
      from: dayjs().subtract(5, "month").startOf("month").format("YYYY-MM-DD"),
      to: dayjs().endOf("month").format("YYYY-MM-DD"),
    });
  }, 30000);

  it("shows the empty state when no money moved in six months", async () => {
    expenseApi.getMoneySummary.mockResolvedValue({ data: { data: { byMonth: [] } } });
    renderWidget();

    expect(await screen.findByText("No money in or out in the last 6 months")).toBeInTheDocument();
  });

  it("shows an inline error with a retry when the summary fails", async () => {
    expenseApi.getMoneySummary.mockRejectedValue(new Error("down"));
    renderWidget();

    expect(await screen.findByText("Couldn't load this widget")).toBeInTheDocument();
    expenseApi.getMoneySummary.mockResolvedValue({ data: { data: { byMonth: [] } } });
    screen.getByRole("button", { name: /Try again/ }).click();
    await waitFor(() => expect(expenseApi.getMoneySummary).toHaveBeenCalledTimes(2));
  });

  it("renders nothing without payments.view as well as expenses.view_all", () => {
    setUser({ _id: "x", role: "manager", permissions: { expenses: { view_all: true } } });
    const { container } = renderWidget();

    expect(container).toBeEmptyDOMElement();
    expect(expenseApi.getMoneySummary).not.toHaveBeenCalled();
  });
});
