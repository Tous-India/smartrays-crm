import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import LiveStaffWidget from "./LiveStaffWidget";
import useSessionStore from "../../../store/sessionStore";
import * as locationApi from "../../location/api/locationApi";

vi.mock("../../location/api/locationApi", () => ({ fetchLiveStatus: vi.fn() }));

// Leaflet needs a real browser; the preview reuses the shared map, stubbed here.
vi.mock("../../../components/LeafletMapView", () => ({
  default: ({ markers }) => <div data-testid="map-stub">{markers.map((marker) => marker.label).join(",")}</div>,
}));

/**
 * Live staff on the dashboard (2026-10-23): on shift, need attention, not
 * checked in — from GET /location/live-status — and the live map in one tap.
 */
function renderWidget() {
  return render(
    <MemoryRouter>
      <LiveStaffWidget />
    </MemoryRouter>
  );
}

describe("LiveStaffWidget", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSessionStore.setState({ user: { _id: "admin-1", role: "admin", permissions: {} }, isAuthenticated: true, isLoading: false });
  });

  it("counts the server's statuses and links straight to the Live Map tab", async () => {
    locationApi.fetchLiveStatus.mockResolvedValue({
      data: { data: { people: [{ status: "moving" }, { status: "location_off" }, { status: "disconnected" }, { status: "not_checked_in" }, { status: "checked_out" }] } },
    });
    renderWidget();

    expect(await screen.findByTestId("live-staff-on_shift")).toHaveTextContent("3");
    expect(screen.getByTestId("live-staff-attention")).toHaveTextContent("2");
    expect(screen.getByTestId("live-staff-not_checked_in")).toHaveTextContent("1");
    expect(screen.getByRole("link", { name: "Open live map" })).toHaveAttribute("href", "/attendance?tab=live-map");
  });

  it("renders nothing for someone without a team-location grant", () => {
    useSessionStore.setState({ user: { _id: "e1", role: "employee", permissions: { location: { view: true } } }, isAuthenticated: true, isLoading: false });
    const { container } = renderWidget();

    expect(container).toBeEmptyDOMElement();
    expect(locationApi.fetchLiveStatus).not.toHaveBeenCalled();
  });
});

// UI redesign 2026-12: the status breakdown and the small map preview.
describe("LiveStaffWidget — breakdown and map preview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSessionStore.setState({ user: { _id: "admin-1", role: "admin", permissions: {} }, isAuthenticated: true, isLoading: false });
  });

  it("counts each live status and plots only on-shift people who have a position", async () => {
    locationApi.fetchLiveStatus.mockResolvedValue({
      data: {
        data: {
          people: [
            { name: "Asha", status: "moving", coords: { lat: 28.6, lng: 77.2 } },
            { name: "Bilal", status: "at_site", coords: { lat: 28.5, lng: 77.1 } },
            { name: "Chetan", status: "disconnected", coords: null },
            { name: "Dev", status: "checked_out", coords: { lat: 28.4, lng: 77.0 } },
          ],
        },
      },
    });
    renderWidget();

    expect(await screen.findByTestId("live-staff-status-moving")).toHaveTextContent("Moving1");
    expect(screen.getByTestId("live-staff-status-at_site")).toHaveTextContent("At site1");
    expect(screen.getByTestId("live-staff-status-disconnected")).toHaveTextContent("Disconnected1");
    expect(await screen.findByTestId("map-stub")).toHaveTextContent("Asha,Bilal");
    // The preview itself opens the Live Map too, without a second named link.
    expect(screen.getAllByRole("link", { name: "Open live map" })).toHaveLength(1);
  });

  it("shows no map when nobody on a shift has a position", async () => {
    locationApi.fetchLiveStatus.mockResolvedValue({ data: { data: { people: [{ name: "A", status: "location_off" }] } } });
    renderWidget();

    expect(await screen.findByTestId("live-staff-attention")).toHaveTextContent("1");
    expect(screen.queryByTestId("live-staff-map")).not.toBeInTheDocument();
  });

  it("shows an inline error when the fetch fails", async () => {
    locationApi.fetchLiveStatus.mockRejectedValue(new Error("down"));
    renderWidget();

    expect(await screen.findByText("Couldn't load this widget")).toBeInTheDocument();
  });
});
