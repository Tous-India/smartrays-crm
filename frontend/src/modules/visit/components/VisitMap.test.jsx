import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const invalidateSize = vi.fn();
const setView = vi.fn();
const markers = [];
const map = { invalidateSize, getContainer: () => container, setView, fitBounds: vi.fn() };
const container = document.createElement("div");

vi.mock("react-leaflet", () => ({
  MapContainer: ({ children }) => <div data-testid="map">{children}</div>,
  TileLayer: () => null,
  Circle: () => null,
  CircleMarker: ({ children }) => <>{children}</>,
  Marker: (props) => {
    markers.push(props);
    return <div data-testid="pin" />;
  },
  Popup: () => null,
  Polyline: () => null,
  Tooltip: () => null,
  useMap: () => map,
  useMapEvents: () => null,
}));

import VisitMap from "./VisitMap";

describe("VisitMap sizing (the 'Assign a site visit' modal map drew one tile and grey)", () => {
  const observed = [];
  beforeEach(() => {
    invalidateSize.mockClear();
    observed.length = 0;
    globalThis.ResizeObserver = class {
      constructor(callback) { this.callback = callback; }
      observe(element) { observed.push({ element, callback: this.callback }); }
      disconnect() {}
    };
  });

  it("re-measures the map once it is mounted, for a modal that is still opening", () => {
    render(<VisitMap onPick={() => {}} />);
    expect(invalidateSize).toHaveBeenCalled();
  });

  it("re-measures whenever its box changes size", () => {
    render(<VisitMap site={{ lat: 28.6, lng: 77.2 }} />);
    expect(observed.map((o) => o.element)).toContain(container);
    invalidateSize.mockClear();
    observed[0].callback();
    expect(invalidateSize).toHaveBeenCalledTimes(1);
  });
});

describe("VisitMap as a picker (owner, 15 Dec 2026)", () => {
  beforeEach(() => {
    setView.mockClear();
    markers.length = 0;
  });

  it("moves the view to the place that was found: it used to stay over Delhi while the pin was in Sonipat", () => {
    const focus = { lat: 28.995, lng: 77.023, zoom: 13 };
    const { rerender } = render(<VisitMap onPick={() => {}} />);
    expect(setView).not.toHaveBeenCalled();
    rerender(<VisitMap site={focus} focus={focus} onPick={() => {}} />);
    expect(setView).toHaveBeenCalledWith([28.995, 77.023], 13);

    // Moving the pin by hand afterwards must not pull the view around.
    rerender(<VisitMap site={{ lat: 28.99, lng: 77.02 }} focus={focus} onPick={() => {}} />);
    expect(setView).toHaveBeenCalledTimes(1);
  });

  it("has a pin that can be dragged to the exact spot", () => {
    const onPick = vi.fn();
    render(<VisitMap site={{ lat: 28.995, lng: 77.023 }} onPick={onPick} />);
    expect(markers[0]).toMatchObject({ draggable: true, position: [28.995, 77.023] });
    markers[0].eventHandlers.dragend({ target: { getLatLng: () => ({ lat: 28.951, lng: 77.091 }) } });
    expect(onPick).toHaveBeenCalledWith({ lat: 28.951, lng: 77.091 });
  });

  it("a visit's own map has no pin to drag", () => {
    render(<VisitMap site={{ lat: 28.995, lng: 77.023 }} />);
    expect(screen.queryByTestId("pin")).not.toBeInTheDocument();
  });
});
