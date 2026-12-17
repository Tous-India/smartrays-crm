import { fireEvent, render } from "@testing-library/react-native";
import TeamMap, { initialViewFor } from "./TeamMap";
import { MAP_TILES } from "../../../constants/mapTiles.constants";

/**
 * The team map on MapLibre + OpenStreetMap (2026-12-03: back from Google
 * Maps — the owner chose the free map, no keys). Markers are `Marker`, not
 * `ViewAnnotation`: on Android a ViewAnnotation drew nothing at all.
 */

const markers = [
  { id: "e1", name: "Deepak", coords: { lat: 28.49, lng: 77.08 }, stale: false, color: "#2f9e44" },
  { id: "e2", name: "Ritu", coords: { lat: 28.6, lng: 77.2 }, stale: true },
];

test("draws OpenStreetMap tiles from the one constant, with the OpenStreetMap credit on", async () => {
  const screen = await render(<TeamMap markers={markers} onSelect={() => {}} />);

  const map = screen.getByTestId("mock-map");
  expect(map.props.attribution).toBe(true);
  expect(map.props.mapStyle.sources.osm.tiles).toEqual([MAP_TILES.url]);
  expect(map.props.mapStyle.sources.osm.attribution).toMatch(/OpenStreetMap/);
  expect(MAP_TILES.url).toMatch(/^https:\/\/tile\.openstreetmap\.org\//);
});

/**
 * Found on the emulator (2026-12-03): the map's (i) dialog listed only
 * "MapLibre Android" — MapLibre Android keeps only LINKS from a source's
 * attribution, and ours was plain text, so the OpenStreetMap credit the tile
 * policy requires appeared nowhere on the phone.
 */
test("the OpenStreetMap credit is on the map itself, and a link for MapLibre's (i) list", async () => {
  const screen = await render(<TeamMap markers={markers} onSelect={() => {}} />);

  expect(screen.getByTestId("team-map-credit").props.children).toBe("© OpenStreetMap contributors");
  const sourceCredit = screen.getByTestId("mock-map").props.mapStyle.sources.osm.attribution;
  expect(sourceCredit).toMatch(/<a href="https:\/\/www\.openstreetmap\.org\/copyright">© OpenStreetMap contributors<\/a>/);
});

test("one Marker per person (not ViewAnnotation), in the person's status colour; stale is grey", async () => {
  const screen = await render(<TeamMap markers={markers} onSelect={() => {}} />);

  expect(screen.getAllByTestId("mock-marker")).toHaveLength(2);
  expect(screen.queryAllByTestId("mock-view-annotation")).toHaveLength(0);
  const live = [screen.getByTestId("team-map-dot-e1").props.style].flat(Infinity);
  expect(live).toContainEqual({ backgroundColor: "#2f9e44" });
  expect(screen.getByLabelText("Ritu, stale")).toBeTruthy();
});

test("tapping a marker selects that person", async () => {
  const onSelect = jest.fn();
  const screen = await render(<TeamMap markers={markers} onSelect={onSelect} />);

  await fireEvent(screen.getAllByTestId("mock-marker")[1], "press");

  expect(onSelect).toHaveBeenCalledWith(markers[1]);
});

test("the first view frames everyone; one person at city level; nobody → India", () => {
  expect(initialViewFor([])).toEqual({ center: [78.9629, 20.5937], zoom: 3.5 });
  expect(initialViewFor([markers[0]])).toEqual({ center: [77.08, 28.49], zoom: 13 });
  expect(initialViewFor(markers).bounds).toEqual([77.08, 28.49, 77.2, 28.6]);
});
