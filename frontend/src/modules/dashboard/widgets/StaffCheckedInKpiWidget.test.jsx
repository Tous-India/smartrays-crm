import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import StaffCheckedInKpiWidget from "./StaffCheckedInKpiWidget";
import useSessionStore from "../../../store/sessionStore";
import * as locationApi from "../../location/api/locationApi";

vi.mock("../../location/api/locationApi", () => ({ fetchLiveStatus: vi.fn() }));

function renderWidget() {
  return render(
    <MemoryRouter>
      <StaffCheckedInKpiWidget />
    </MemoryRouter>
  );
}

const setUser = (user) => useSessionStore.setState({ user, isAuthenticated: true, isLoading: false });

describe("StaffCheckedInKpiWidget — staff checked in now / total (UI redesign 2026-12)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setUser({ _id: "admin-1", role: "admin", permissions: {} });
  });

  it("counts on-shift statuses out of everyone, flags who needs attention, and links to the Live Map", async () => {
    locationApi.fetchLiveStatus.mockResolvedValue({
      data: {
        data: {
          people: [{ status: "moving" }, { status: "at_site" }, { status: "location_off" }, { status: "not_checked_in" }, { status: "checked_out" }, { status: "on_leave" }],
        },
      },
    });
    renderWidget();

    await waitFor(() => expect(screen.getByTestId("kpi-staff-checked-in")).toHaveTextContent("3 / 6"));
    expect(screen.getByText("1 needs attention")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Staff checked in" })).toHaveAttribute("href", "/attendance?tab=live-map");
  });

  it("shows 0 / 0 for an empty team", async () => {
    locationApi.fetchLiveStatus.mockResolvedValue({ data: { data: { people: [] } } });
    renderWidget();

    await waitFor(() => expect(screen.getByTestId("kpi-staff-checked-in")).toHaveTextContent("0 / 0"));
  });

  it("shows an inline error when the fetch fails", async () => {
    locationApi.fetchLiveStatus.mockRejectedValue(new Error("down"));
    renderWidget();

    expect(await screen.findByText("Couldn't load")).toBeInTheDocument();
  });

  it("renders nothing for someone without a team-location grant", () => {
    setUser({ _id: "e1", role: "employee", permissions: { location: { view: true } } });
    const { container } = renderWidget();

    expect(container).toBeEmptyDOMElement();
    expect(locationApi.fetchLiveStatus).not.toHaveBeenCalled();
  });
});
