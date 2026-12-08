import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const invalidateSize = vi.fn();
const container = document.createElement("div");

vi.mock("react-leaflet", () => ({
  MapContainer: ({ children }) => <div data-testid="map">{children}</div>,
  TileLayer: () => null,
  Circle: () => null,
  CircleMarker: ({ children }) => <>{children}</>,
  Polyline: () => null,
  Tooltip: () => null,
  useMap: () => ({ invalidateSize, getContainer: () => container, setView: vi.fn(), fitBounds: vi.fn() }),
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
