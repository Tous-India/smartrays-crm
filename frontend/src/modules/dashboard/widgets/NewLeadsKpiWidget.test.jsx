import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import dayjs from "dayjs";
import NewLeadsKpiWidget from "./NewLeadsKpiWidget";
import useSessionStore from "../../../store/sessionStore";
import * as leadApi from "../../lead/api/leadApi";
import { startOfWeekMonday } from "../utils/dashboardPeriods";

vi.mock("../../lead/api/leadApi", () => ({ listLeads: vi.fn() }));

function renderWidget() {
  return render(
    <MemoryRouter>
      <NewLeadsKpiWidget />
    </MemoryRouter>
  );
}

describe("NewLeadsKpiWidget — new leads this week (UI redesign 2026-12)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSessionStore.setState({ user: { _id: "admin-1", role: "admin", permissions: {} }, isAuthenticated: true, isLoading: false });
  });

  it("counts leads created since Monday against the same stretch of last week, and links to Leads", async () => {
    const monday = startOfWeekMonday(dayjs());
    leadApi.listLeads.mockResolvedValue({
      data: {
        data: [
          // This week: two (Monday morning counts).
          { _id: "a", createdAt: monday.add(1, "minute").toISOString() },
          { _id: "b", createdAt: dayjs().subtract(1, "second").toISOString() },
          // Last week, same stretch: one.
          { _id: "c", createdAt: monday.subtract(7, "day").add(1, "minute").toISOString() },
          // Older: not counted.
          { _id: "d", createdAt: monday.subtract(30, "day").toISOString() },
        ],
      },
    });
    renderWidget();

    await waitFor(() => expect(screen.getByTestId("kpi-new-leads")).toHaveTextContent("2"));
    expect(screen.getByTestId("kpi-new-leads")).toHaveTextContent("100%");
    expect(screen.getByTestId("kpi-new-leads")).toHaveTextContent("vs last week");
    expect(screen.getByRole("link", { name: "New leads this week" })).toHaveAttribute("href", "/leads");
    expect(leadApi.listLeads).toHaveBeenCalledWith({});
  });

  it("shows an inline error when the fetch fails", async () => {
    leadApi.listLeads.mockRejectedValue(new Error("down"));
    renderWidget();

    expect(await screen.findByText("Couldn't load")).toBeInTheDocument();
  });

  it("renders nothing without leads.view", () => {
    useSessionStore.setState({ user: { _id: "e1", role: "employee", permissions: {} }, isAuthenticated: true, isLoading: false });
    const { container } = renderWidget();

    expect(container).toBeEmptyDOMElement();
    expect(leadApi.listLeads).not.toHaveBeenCalled();
  });
});
