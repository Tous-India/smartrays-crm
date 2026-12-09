import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import dayjs from "dayjs";
import TodayVisitsWidget from "./TodayVisitsWidget";
import useSessionStore from "../../../store/sessionStore";
import * as visitApi from "../../visit/api/visitApi";

vi.mock("../../visit/api/visitApi", () => ({ listVisits: vi.fn() }));

function renderWidget() {
  return render(
    <MemoryRouter>
      <TodayVisitsWidget />
    </MemoryRouter>
  );
}

const visit = (id, status, company) => ({ _id: id, status, customer: { companyName: company }, assignee: { name: "Ravi" }, purpose: "Installation" });

describe("TodayVisitsWidget — today's site visits (UI redesign 2026-12)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSessionStore.setState({ user: { _id: "admin-1", role: "admin", permissions: {} }, isAuthenticated: true, isLoading: false });
  });

  it("asks for today, counts by status and lists problems first with the visit status words", async () => {
    visitApi.listVisits.mockResolvedValue({
      data: { data: [visit("v1", "verified", "Sharma Traders"), visit("v2", "not_at_site", "Gupta Mills"), visit("v3", "verified", "Rao House")] },
    });
    renderWidget();

    expect(await screen.findByText("Gupta Mills")).toBeInTheDocument();
    expect(visitApi.listVisits).toHaveBeenCalledWith(dayjs().format("YYYY-MM-DD"));
    expect(screen.getByTestId("visits-count-verified")).toHaveTextContent("Verified2");
    expect(screen.getByTestId("visits-count-not_at_site")).toHaveTextContent("Not at site1");
    const rows = screen.getAllByTestId("dashboard-visit-row");
    expect(rows[0]).toHaveTextContent("Gupta Mills");
    expect(rows[0]).toHaveTextContent("Not at site");
    expect(screen.getByRole("link", { name: "Gupta Mills" })).toHaveAttribute("href", "/visits/v2");
  });

  it("shows the empty state on a day with no visits", async () => {
    visitApi.listVisits.mockResolvedValue({ data: { data: [] } });
    renderWidget();

    expect(await screen.findByText("No site visits today")).toBeInTheDocument();
  });

  it("shows an inline error when the fetch fails", async () => {
    visitApi.listVisits.mockRejectedValue(new Error("down"));
    renderWidget();

    expect(await screen.findByText("Couldn't load this widget")).toBeInTheDocument();
  });

  it("renders nothing without services.view (the Site visits page's grant)", () => {
    useSessionStore.setState({ user: { _id: "m", role: "manager", permissions: {} }, isAuthenticated: true, isLoading: false });
    const { container } = renderWidget();

    expect(container).toBeEmptyDOMElement();
    expect(visitApi.listVisits).not.toHaveBeenCalled();
  });
});
