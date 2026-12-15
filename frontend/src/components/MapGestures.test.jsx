import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import process from "node:process";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import L from "leaflet";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Maps must not trap the page (owner, 15 Dec 2026): a plain mouse wheel
 * scrolls the page and Ctrl + wheel zooms; on a phone one finger scrolls the
 * page and two fingers move the map. Tested on a REAL Leaflet map.
 */
let map;
vi.mock("react-leaflet", () => ({ useMap: () => map }));
import MapGestures from "./MapGestures";

const WHEEL_HINT = "Use Ctrl + scroll to zoom";
const TOUCH_HINT = "Use two fingers to move the map";
let box;
let tile;

function openMap({ touchPoints = 0 } = {}) {
  Object.defineProperty(navigator, "maxTouchPoints", { value: touchPoints, configurable: true });
  box = document.createElement("div");
  document.body.append(box);
  map = L.map(box, { scrollWheelZoom: false }).setView([28.99, 77.02], 12);
  tile = document.createElement("div");
  box.append(tile);
  return render(<MapGestures />);
}

function closeMap() {
  cleanup();
  map?.remove();
  box?.remove();
  map = null;
}

const wheel = (init = {}) => {
  const event = new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true, ...init });
  act(() => void tile.dispatchEvent(event));
  return event;
};
const pointer = (pointerType) => {
  const event = new Event("pointerdown", { bubbles: true });
  Object.defineProperty(event, "pointerType", { value: pointerType });
  act(() => void tile.dispatchEvent(event));
};
const touch = (type, points, target = tile) => fireEvent[type](target, { touches: points.map(([clientX, clientY]) => ({ clientX, clientY })) });

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  closeMap();
  delete navigator.maxTouchPoints;
  vi.useRealTimers();
});

describe("mouse wheel", () => {
  it("a plain wheel is left to the page: no zoom, and the hint shows for a moment", () => {
    openMap();
    const event = wheel();
    expect(event.defaultPrevented).toBe(false); // the page scrolls
    expect(map.scrollWheelZoom.enabled()).toBe(false);
    expect(screen.getByText(WHEEL_HINT)).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(2000));
    expect(screen.queryByText(WHEEL_HINT)).not.toBeInTheDocument();
  });

  it("Ctrl + wheel zooms the map, from the first turn, and not the browser page", () => {
    openMap();
    const before = map.getZoom();
    const event = wheel({ ctrlKey: true });
    expect(event.defaultPrevented).toBe(true);
    act(() => void vi.advanceTimersByTime(500));
    expect(map.getZoom()).toBeGreaterThan(before);
    expect(screen.queryByText(WHEEL_HINT)).not.toBeInTheDocument();
  });

  it("goes back to scrolling the page when Ctrl is let go", () => {
    openMap();
    wheel({ ctrlKey: true });
    act(() => void vi.advanceTimersByTime(500));
    const zoom = map.getZoom();
    expect(wheel().defaultPrevented).toBe(false);
    act(() => void vi.advanceTimersByTime(500));
    expect(map.getZoom()).toBe(zoom);
  });
});

describe("fingers", () => {
  it("one finger scrolls the page: the map is not dragged and the hint shows", () => {
    openMap({ touchPoints: 5 });
    expect(map.dragging.enabled()).toBe(false);
    touch("touchStart", [[100, 100]]);
    touch("touchMove", [[100, 60]]);
    expect(screen.getByText(TOUCH_HINT)).toBeInTheDocument();
  });

  it("a tap (placing the site) shows no hint", () => {
    openMap({ touchPoints: 5 });
    touch("touchStart", [[100, 100]]);
    touch("touchMove", [[102, 101]]);
    expect(screen.queryByText(TOUCH_HINT)).not.toBeInTheDocument();
  });

  it("two fingers belong to the map", () => {
    openMap({ touchPoints: 5 });
    touch("touchStart", [[100, 100], [160, 100]]);
    touch("touchMove", [[80, 100], [180, 100]]);
    expect(screen.queryByText(TOUCH_HINT)).not.toBeInTheDocument();
  });

  it("dragging the pin with one finger is not a map move", () => {
    openMap({ touchPoints: 5 });
    tile.className = "leaflet-marker-draggable";
    touch("touchStart", [[100, 100]]);
    touch("touchMove", [[100, 60]]);
    expect(screen.queryByText(TOUCH_HINT)).not.toBeInTheDocument();
  });

  it("the mouse still drags the map: on a desktop, and on a laptop with a touch screen", () => {
    openMap();
    expect(map.dragging.enabled()).toBe(true);
    closeMap();
    openMap({ touchPoints: 10 });
    pointer("mouse");
    expect(map.dragging.enabled()).toBe(true);
    pointer("touch");
    expect(map.dragging.enabled()).toBe(false);
  });
});

it("every map in the app uses it, and none turns on wheel zoom by itself", () => {
  const src = resolve(process.cwd(), "src");
  const maps = readdirSync(src, { recursive: true })
    .map(String)
    .filter((file) => file.endsWith(".jsx") && !file.includes(".test."))
    .map((file) => [file, readFileSync(join(src, file), "utf8")])
    .filter(([, source]) => source.includes("<MapContainer"));
  expect(maps.length).toBeGreaterThanOrEqual(2);
  for (const [file, source] of maps) {
    expect(source, file).toContain("<MapGestures />");
    expect(source, file).toContain("scrollWheelZoom={false}");
  }
});
