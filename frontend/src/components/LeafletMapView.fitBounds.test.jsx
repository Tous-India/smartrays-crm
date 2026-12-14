import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import LeafletMapView from "./LeafletMapView";

/**
 * "Screen shakes while refreshing" (client, 2026-12-14): the Live Map polls
 * every 45 s, and every poll in which anyone's position moved re-fitted the
 * map — it zoomed and panned by itself, and threw away wherever the admin had
 * panned or zoomed to. With a `fitKey`, the map fits once when it first has
 * points and again only when the key changes (someone checks in or out);
 * without one (History, the attendance modal) it keeps re-fitting on every
 * change of points, as those views expect.
 */
const fitBounds = vi.fn();

vi.mock("react-leaflet", () => ({
  MapContainer: ({ children }) => <div data-testid="rl-map">{children}</div>,
  TileLayer: () => null,
  Marker: () => null,
  Polyline: () => null,
  Popup: () => null,
  useMap: () => ({
    fitBounds,
    invalidateSize: vi.fn(),
    getContainer: () => document.createElement("div"),
  }),
}));

const at = (lat, lng) => [{ lat, lng, label: "x" }];

beforeEach(() => {
  fitBounds.mockClear();
});

describe("LeafletMapView — fitting the view", () => {
  it("with a fitKey: fits on the first points, NOT again when a background refresh moves them", () => {
    const { rerender } = render(<LeafletMapView markers={[]} fitKey="emp-1" />);
    expect(fitBounds).not.toHaveBeenCalled();

    rerender(<LeafletMapView markers={at(28.6, 77.2)} fitKey="emp-1" />);
    expect(fitBounds).toHaveBeenCalledTimes(1);

    // The 45 s poll: the same person, a little further along.
    rerender(<LeafletMapView markers={at(28.61, 77.21)} fitKey="emp-1" />);
    rerender(<LeafletMapView markers={at(28.62, 77.22)} fitKey="emp-1" />);
    expect(fitBounds).toHaveBeenCalledTimes(1);
  });

  it("with a fitKey: fits again when the key changes (someone checked in or out)", () => {
    const { rerender } = render(<LeafletMapView markers={at(28.6, 77.2)} fitKey="emp-1" />);
    expect(fitBounds).toHaveBeenCalledTimes(1);

    rerender(<LeafletMapView markers={[...at(28.6, 77.2), ...at(19.1, 72.9)]} fitKey="emp-1,emp-2" />);
    expect(fitBounds).toHaveBeenCalledTimes(2);
  });

  it("without a fitKey: still re-fits whenever the points change (History, the attendance modal)", () => {
    const { rerender } = render(<LeafletMapView markers={at(28.6, 77.2)} />);
    rerender(<LeafletMapView markers={at(19.1, 72.9)} />);
    expect(fitBounds).toHaveBeenCalledTimes(2);
  });
});
