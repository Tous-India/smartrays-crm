import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import LiveTrackingMap from "./LiveTrackingMap";
import * as locationApi from "../api/locationApi";
import * as attendanceApi from "../../attendance/api/attendanceApi";

/**
 * "Screen shakes while refreshing" (client, 2026-12-14). The Live Map polls
 * every 45 s; a background poll must never swap the map for a skeleton or an
 * error box (that collapsed and re-grew the page), and the map must be told
 * WHO it is showing (`fitKey`) so it only re-fits when that changes.
 */
vi.mock("../../../components/LeafletMapView", () => ({
  default: ({ markers, fitKey }) => <div data-testid="map" data-fit-key={fitKey} data-count={markers.length} />,
}));
vi.mock("../api/locationApi", () => ({
  fetchLiveLocations: vi.fn(),
  fetchLocationHistory: vi.fn(),
  fetchLiveStatus: vi.fn(() => new Promise(() => {})),
  fetchLocationConfig: vi.fn(() => Promise.resolve({ data: { data: { statuses: [] } } })),
}));
vi.mock("../../attendance/api/attendanceApi", () => ({ getTeamAttendance: vi.fn() }));
vi.mock("../../../hooks/useUserDirectory", () => ({ default: () => ({ users: [] }) }));

const NOW = new Date(2026, 11, 14, 12, 0, 0);
const entry = (employeeId, lat) => ({
  employeeId,
  attendanceId: `att-${employeeId}`,
  coords: { lat, lng: 77.2 },
  capturedAt: new Date(NOW.getTime() - 60000).toISOString(),
});
const live = (...entries) => ({ data: { data: entries } });

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
  attendanceApi.getTeamAttendance.mockResolvedValue({ data: { data: [] } });
  locationApi.fetchLocationHistory.mockResolvedValue({ data: { data: [] } });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("LiveTrackingMap — silent polling", () => {
  it("shows the loading skeleton on the very first load", () => {
    locationApi.fetchLiveLocations.mockReturnValue(new Promise(() => {}));
    const { container } = render(<LiveTrackingMap />);

    expect(container.querySelector("[aria-busy='true']")).toBeInTheDocument();
    expect(screen.queryByTestId("map")).not.toBeInTheDocument();
  });

  it("keeps the SAME map node when a background poll fails — no error box replaces it", async () => {
    locationApi.fetchLiveLocations.mockResolvedValueOnce(live(entry("emp-1", 28.6)));
    render(<LiveTrackingMap />);
    const before = await screen.findByTestId("map");

    locationApi.fetchLiveLocations.mockRejectedValueOnce(new Error("offline"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(45000);
    });

    expect(locationApi.fetchLiveLocations).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("Could not load live locations")).not.toBeInTheDocument();
    expect(screen.getByTestId("map")).toBe(before);
  });

  it("keeps the SAME map node across a successful poll, with a fitKey that only names who is shown", async () => {
    locationApi.fetchLiveLocations.mockResolvedValueOnce(live(entry("emp-1", 28.6)));
    render(<LiveTrackingMap />);
    const before = await screen.findByTestId("map");
    expect(before).toHaveAttribute("data-fit-key", "att-emp-1");

    locationApi.fetchLiveLocations.mockResolvedValueOnce(live(entry("emp-1", 28.7)));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(45000);
    });

    expect(screen.getByTestId("map")).toBe(before);
    expect(screen.getByTestId("map")).toHaveAttribute("data-fit-key", "att-emp-1");
  });

  it("still shows the error when the FIRST load fails", async () => {
    locationApi.fetchLiveLocations.mockRejectedValueOnce(new Error("offline"));
    render(<LiveTrackingMap />);

    expect(await screen.findByText("Could not load live locations")).toBeInTheDocument();
  });
});
