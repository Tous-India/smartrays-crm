import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";
import { describe, expect, it, vi } from "vitest";
import { buildSearchLevels, createGeocoder, exactNotFoundMessage, nominatimUrl, parsePlaceInput, photonUrl, PLACE_MESSAGES, rankPlaces, samePlacesOnce } from "./geocode.utils";

/**
 * Address search (owner, 15 Dec 2026): "862 F-Block, Omaxe City, Sonipat" was
 * not found, and the search always took the first match without showing it.
 */

const nom = (display_name, lat, lon, extra = {}) => ({ display_name, lat: String(lat), lon: String(lon), addresstype: "city", address: {}, ...extra });
const pho = (properties, lat, lng) => ({ geometry: { coordinates: [lng, lat] }, properties: { countrycode: "IN", country: "India", state: "Haryana", ...properties } });
const SONIPAT = nom("Sonipat, Haryana, 131001, India", 28.9953758, 77.0233627, { name: "Sonipat" });
const SONIPAT_DISTRICT = nom("Sonipat, Haryana, India", 29.0414186, 76.922715, { name: "Sonipat", addresstype: "state_district" });
// What Photon really answers for "Omaxe City, Sonipat" (15 Dec 2026): the Omaxe City of ANOTHER town, 38 km away.
const OMAXE_BAHADURGARH = pho({ name: "Omaxe City", city: "Bahadurgarh", type: "locality" }, 28.7066909, 76.9001421);
const CITY_HOSPITAL = pho({ name: "City Hospital, Sonipat", city: "Sonipat", type: "house" }, 28.9953108, 77.0105821);

/** A geocoder over canned answers per query. No network, no real waiting. */
function setup({ nominatim = {}, photon = {}, fail = () => false } = {}) {
  let clock = 1_000_000;
  const calls = [];
  const fetchFn = vi.fn(async (url) => {
    const provider = url.includes("nominatim") ? "nominatim" : "photon";
    const query = decodeURIComponent(url.match(/[?&]q=([^&]*)/)[1]);
    calls.push({ provider, query, at: clock });
    if (fail(provider, query)) return { ok: false, status: 429, json: async () => ({}) };
    const found = (provider === "nominatim" ? nominatim : photon)[query] || [];
    return { ok: true, json: async () => (provider === "nominatim" ? found : { features: found }) };
  });
  const sleep = async (ms) => {
    clock += ms;
  };
  return { geocoder: createGeocoder({ fetchFn, sleep, now: () => clock }), calls };
}

describe("parsePlaceInput: Google Maps links and coordinates", () => {
  it.each([
    ["a place link: the place itself (!3d!4d), not the middle of the screen (@)", "https://www.google.com/maps/place/Omaxe+City/@28.99,77.02,17z/data=!3m1!4b1!4m6!3m5!1s0x390db1:0x5d!8m2!3d28.9512!4d77.0911!16s%2Fg%2F11", 28.9512, 77.0911],
    ["a place link with only the @ part", "https://www.google.com/maps/place/Omaxe+City/@28.99,77.02,17z", 28.99, 77.02],
    ["a plain map view", "https://www.google.co.in/maps/@28.9931,77.0151,15z?entry=ttu", 28.9931, 77.0151],
    ["?q=lat,lng", "https://www.google.com/maps?q=28.99,77.02", 28.99, 77.02],
    ["?q= with an encoded comma and space", "https://maps.google.com/?q=28.99%2C%2077.02&z=17", 28.99, 77.02],
    ["the search API link", "https://www.google.com/maps/search/?api=1&query=28.99%2C77.02", 28.99, 77.02],
    ["a dropped pin in /search/", "https://www.google.com/maps/search/28.990100,+77.020200?entry=tts", 28.9901, 77.0202],
    ["a directions link", "https://www.google.com/maps/dir/?api=1&destination=28.99,77.02", 28.99, 77.02],
    ["a link without https", "www.google.com/maps/place/X/@28.99,77.02,17z", 28.99, 77.02],
    ["a link inside a shared message", "Site is here: https://www.google.com/maps?q=28.99,77.02 thanks", 28.99, 77.02],
    ["coordinates", "28.99, 77.02", 28.99, 77.02],
    ["coordinates with a space only", "28.9901 77.0202", 28.9901, 77.0202],
    ["coordinates in brackets", "(28.99, 77.02)", 28.99, 77.02],
    ["coordinates with degree signs", "28.99° N, 77.02° E", 28.99, 77.02],
  ])("%s", (_name, text, lat, lng) => {
    expect(parsePlaceInput(text)).toEqual({ kind: "point", lat, lng });
  });

  it("reads degrees-minutes-seconds, as Google Maps shows them", () => {
    const place = parsePlaceInput(`28°59'24.0"N 77°01'12.0"E`);
    expect(place.kind).toBe("point");
    expect(place.lat).toBeCloseTo(28.99, 5);
    expect(place.lng).toBeCloseTo(77.02, 5);
  });

  it.each([
    ["https://maps.app.goo.gl/AbCd123", "shortLink"],
    ["Omaxe City https://maps.app.goo.gl/AbCd123?g_st=iw", "shortLink"],
    ["https://goo.gl/maps/AbCd123", "shortLink"],
    ["https://www.google.com/maps/place/Omaxe+City+Sonipat/", "noCoordinates"],
    ["https://example.com/somewhere", "noCoordinates"],
    ["128.99, 77.02", "badCoordinates"],
    ["28.99, 277.02", "badCoordinates"],
    ["77.02, 28.99", "outsideIndia"], // the two numbers swapped
    ["51.5, -0.12", "outsideIndia"],
    ["https://www.google.com/maps/@51.5,-0.12,15z", "outsideIndia"],
  ])("%s is %s, with a message that says what to do", (text, kind) => {
    expect(parsePlaceInput(text).kind).toBe(kind);
    expect(PLACE_MESSAGES[kind]).toBeTruthy();
  });

  it("asks for the full link or the coordinates when a short link is pasted", () => {
    expect(PLACE_MESSAGES.shortLink).toMatch(/full link/i);
    expect(PLACE_MESSAGES.shortLink).toMatch(/coordinates/i);
  });

  it.each(["862 F-Block, Omaxe City, Sonipat", "Sector 14, Sonipat", "12, 14", "131001", ""])("%j is an ordinary address", (text) => {
    expect(parsePlaceInput(text)).toEqual({ kind: "text", text });
  });
});

describe("buildSearchLevels: broader step by step", () => {
  const queries = (text) => buildSearchLevels(text).map((level) => level.query);

  it.each([
    ["862 F-Block, Omaxe City, Sonipat", ["862 F-Block, Omaxe City, Sonipat", "F-Block, Omaxe City, Sonipat", "Omaxe City, Sonipat", "Sonipat"]],
    ["House No. 12, Sector 14, Sonipat", ["House No. 12, Sector 14, Sonipat", "Sector 14, Sonipat", "Sonipat"]],
    ["H.No 45/2, Model Town, Rohtak", ["H.No 45/2, Model Town, Rohtak", "Model Town, Rohtak", "Rohtak"]],
    ["B-104, Green Park, New Delhi", ["B-104, Green Park, New Delhi", "Green Park, New Delhi", "New Delhi"]],
    ["Sector 14, Sonipat", ["Sector 14, Sonipat", "Sonipat"]],
    ["Sonipat", ["Sonipat"]],
    ["   ", []],
  ])("%j", (text, expected) => expect(queries(text)).toEqual(expected));

  it("finds the parts of an address written without commas", () => {
    expect(queries("862 F-Block Omaxe City Sonipat")).toEqual(["862 F-Block Omaxe City Sonipat", "F-Block, Omaxe City, Sonipat", "Omaxe City, Sonipat", "Sonipat"]);
    expect(queries("12 Alpha 1 Greater Noida").at(-1)).toBe("Greater Noida");
  });

  it("keeps the society when the block is written after it", () => {
    expect(queries("Omaxe City, F-Block 862, Sonipat")).toContain("Omaxe City, Sonipat");
  });

  it("keeps the state in the broader searches, but never searches a state, the country or a PIN alone", () => {
    const found = queries("862, Omaxe City, Sonipat, Haryana 131001, India");
    expect(found).toContain("Omaxe City, Sonipat, Haryana");
    expect(found.at(-1)).toBe("Sonipat, Haryana");
  });

  it("is five searches at most, always ending at the town", () => {
    const found = queries("1, Aa, Bb, Cc, Dd, Ee, Ff, Sonipat");
    expect(found).toHaveLength(5);
    expect(found.at(-1)).toBe("Sonipat");
  });
});

describe("the requests", () => {
  it("Nominatim: India only, five answers, leaning to Haryana + Delhi NCR but not locked to it", () => {
    const url = nominatimUrl("Omaxe City, Sonipat");
    expect(url).toContain("countrycodes=in");
    expect(url).toContain("limit=5");
    expect(url).toContain("bounded=0");
    expect(url).toContain("q=Omaxe%20City%2C%20Sonipat");
    const [west, north, east, south] = url.match(/viewbox=([^&]*)/)[1].split(",").map(Number);
    // Sonipat, Delhi, Gurugram, Hisar, Panchkula, Noida, Sirsa
    for (const [lat, lng] of [[28.995, 77.023], [28.61, 77.2], [28.46, 77.03], [29.15, 75.72], [30.69, 76.86], [28.57, 77.32], [29.53, 75.03]]) {
      expect(lng > west && lng < east && lat > south && lat < north).toBe(true);
    }
  });

  it("Photon: leans to the same area without a hard box", () => {
    expect(photonUrl("Sonipat")).toMatch(/[?&]lat=28\.\d+&lon=77/);
    expect(photonUrl("Sonipat")).not.toContain("bbox");
  });

  it("carries no personal details", () => {
    expect(nominatimUrl("x") + photonUrl("x")).not.toMatch(/email|@|%40/);
  });
});

describe("searchPlaces: the fallback chain", () => {
  it("returns the matches to pick from, the town before its district, and stops at the first search that finds it", async () => {
    const { geocoder, calls } = setup({ nominatim: { Sonipat: [SONIPAT_DISTRICT, SONIPAT] } });
    const answer = await geocoder.searchPlaces("Sonipat");
    expect(answer.exact).toBe(true);
    expect(answer.results[0]).toMatchObject({ lat: 28.9953758, lng: 77.0233627, label: "Sonipat, Haryana" });
    expect(calls).toHaveLength(1);
  });

  it("the owner's address: falls back to Sonipat, never to the Omaxe City of another town", async () => {
    const { geocoder, calls } = setup({ nominatim: { Sonipat: [SONIPAT] }, photon: { "Omaxe City, Sonipat": [OMAXE_BAHADURGARH, CITY_HOSPITAL] } });
    const answer = await geocoder.searchPlaces("862 F-Block, Omaxe City, Sonipat");
    expect(answer).toMatchObject({ exact: false, house: true, area: "Sonipat" });
    expect(answer.results.map((place) => place.label)).toEqual(["Sonipat, Haryana"]);
    expect(calls.filter((call) => call.provider === "nominatim").map((call) => call.query)).toEqual(["862 F-Block, Omaxe City, Sonipat", "F-Block, Omaxe City, Sonipat", "Omaxe City, Sonipat", "Sonipat"]);
  });

  it("stops at the society when the map knows it", async () => {
    const { geocoder } = setup({ photon: { "Omaxe City, Sonipat": [pho({ name: "Omaxe City", city: "Sonipat", type: "locality" }, 28.95, 77.09)] } });
    const answer = await geocoder.searchPlaces("862 F-Block, Omaxe City, Sonipat");
    expect(answer).toMatchObject({ exact: false, area: "Omaxe City, Sonipat" });
    expect(answer.results[0]).toMatchObject({ lat: 28.95, lng: 77.09 });
  });

  it("accepts the other spelling: Sonepat", async () => {
    const { geocoder } = setup({ photon: { "Omaxe City, Sonepat": [pho({ name: "Omaxe City", city: "Sonipat", type: "locality" }, 28.95, 77.09)] } });
    expect((await geocoder.searchPlaces("Omaxe City, Sonepat")).exact).toBe(true);
  });

  it("is exact only when the house itself came back, and puts it first", async () => {
    const text = "12 Model Town, Sonipat";
    const street = nom("Model Town, Sonipat, Haryana, India", 28.98, 77.01, { addresstype: "suburb" });
    const house = nom("12, Model Town, Sonipat, Haryana, India", 28.981, 77.011, { addresstype: "building", address: { house_number: "12" } });
    expect(await setup({ nominatim: { [text]: [street] } }).geocoder.searchPlaces(text)).toMatchObject({ exact: false, area: "Model Town, Sonipat" });
    const found = await setup({ nominatim: { [text]: [street, house] } }).geocoder.searchPlaces(text);
    expect(found.exact).toBe(true);
    expect(found.results[0]).toMatchObject({ lat: 28.981, lng: 77.011 });
  });

  it("another sector is not the sector asked for (Nominatim lists the neighbours too)", async () => {
    const sector = (number, lat) => nom(`Sector ${number}, Sonipat, Haryana, India`, lat, 77.04, { addresstype: "suburb" });
    const text = "12, Sector 14, Sonipat";
    const { geocoder } = setup({ nominatim: { [text]: [sector(15, 29)], "Sector 14, Sonipat": [sector(15, 29), sector(14, 28.997), sector(7, 28.98)] } });
    const answer = await geocoder.searchPlaces(text);
    expect(answer).toMatchObject({ exact: false, area: "Sector 14, Sonipat" });
    expect(answer.results.map((place) => place.label)).toEqual(["Sector 14, Sonipat, Haryana"]);
  });

  it("typing does not offer the same society in another town", async () => {
    const { geocoder } = setup({ photon: { "Omaxe City Sonip": [OMAXE_BAHADURGARH] } });
    expect(await geocoder.suggestPlaces("Omaxe City Sonip")).toEqual([]);
  });

  it("answers null when nothing is found anywhere", async () => {
    expect(await setup().geocoder.searchPlaces("Qwertyuiop")).toBeNull();
    expect(await setup().geocoder.searchPlaces("  ")).toBeNull();
  });

  it("uses Photon when Nominatim is down, and throws only when nobody could be asked", async () => {
    const down = setup({ photon: { Sonipat: [pho({ name: "Sonipat", type: "city" }, 28.99, 77.02)] }, fail: (provider) => provider === "nominatim" });
    expect((await down.geocoder.searchPlaces("Sonipat")).results).toHaveLength(1);
    await expect(setup({ fail: () => true }).geocoder.searchPlaces("Sonipat")).rejects.toThrow(/could not be searched/);
  });

  it("leaves out places in other countries", async () => {
    const { geocoder } = setup({ photon: { Sonipat: [pho({ name: "Sonipat", country: "Nepal", countrycode: "NP" }, 28, 84)] } });
    expect(await geocoder.searchPlaces("Sonipat")).toBeNull();
  });
});

describe("polite use of the free services", () => {
  it("starts at most one Nominatim request a second, also across two searches", async () => {
    const { geocoder, calls } = setup();
    await Promise.all([geocoder.searchPlaces("1, Alpha, Rohtak"), geocoder.searchPlaces("Hisar")]);
    const starts = calls.filter((call) => call.provider === "nominatim").map((call) => call.at);
    expect(starts).toHaveLength(4);
    for (let i = 1; i < starts.length; i += 1) expect(starts[i] - starts[i - 1]).toBeGreaterThanOrEqual(1000);
  });

  it("asks once for the same text, then answers from memory; a failure is not remembered", async () => {
    let down = true;
    const { geocoder, calls } = setup({ nominatim: { Sonipat: [SONIPAT] }, fail: () => down });
    await expect(geocoder.searchPlaces("Sonipat")).rejects.toThrow();
    down = false;
    expect((await geocoder.searchPlaces("Sonipat")).results).toHaveLength(1);
    const before = calls.length;
    await geocoder.searchPlaces("Sonipat");
    expect(calls).toHaveLength(before);
  });

  it("typing never goes to Nominatim (its rules forbid search-as-you-type): Photon only, from 4 letters", async () => {
    const { geocoder, calls } = setup({ photon: { Sonip: [pho({ name: "Sonipat", type: "city" }, 28.99, 77.02)] } });
    expect(await geocoder.suggestPlaces("Son")).toEqual([]);
    expect(await geocoder.suggestPlaces("28.99, 77.02")).toEqual([]);
    expect(await geocoder.suggestPlaces("Sonip")).toEqual([expect.objectContaining({ label: "Sonipat, Haryana" })]);
    expect(calls.map((call) => call.provider)).toEqual(["photon"]);
  });

  it("a cancelled search sends nothing", async () => {
    const { geocoder, calls } = setup();
    const controller = new AbortController();
    controller.abort();
    await expect(geocoder.searchPlaces("Sonipat", { signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });
    expect(calls).toHaveLength(0);
  });

  it("cancels the request that is under way", async () => {
    const controller = new AbortController();
    const fetchFn = vi.fn((url, { signal }) => new Promise((_, reject) => signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })))));
    const search = createGeocoder({ fetchFn }).suggestPlaces("Sonipat", { signal: controller.signal });
    await vi.waitFor(() => expect(fetchFn).toHaveBeenCalled());
    controller.abort();
    await expect(search).rejects.toMatchObject({ name: "AbortError" });
  });
});

describe("ranking and repeats", () => {
  const place = (label, over = {}) => ({ label, lat: 28.9, lng: 77, kind: "area", text: label, ...over });

  it("puts a near place first, unless another town was asked for by name", () => {
    const far = place("Model Town, Pune, Maharashtra", { lat: 18.5, lng: 73.8 });
    const near = place("Model Town, Sonipat, Haryana");
    expect(rankPlaces([far, near], "Model Town")[0]).toBe(near);
    expect(rankPlaces([near, far], "Model Town, Pune")[0]).toBe(far);
  });

  it("shows one place once, and five at most", () => {
    expect(samePlacesOnce([place("Sonipat, Haryana"), place("sonipat, haryana", { lat: 29.04 })])).toHaveLength(1);
    expect(samePlacesOnce(Array.from({ length: 9 }, (_, i) => place(`Place ${i}`)))).toHaveLength(5);
  });
});

it("the message is the owner's wording", () => {
  expect(exactNotFoundMessage({ house: true, area: "Omaxe City, Sonipat" })).toBe("Exact house not found — showing Omaxe City, Sonipat. Drag the pin to the exact spot");
  expect(exactNotFoundMessage({ house: false, area: "Sonipat" })).toBe("Exact place not found — showing Sonipat. Drag the pin to the exact spot");
});

const appCopy = resolve(process.cwd(), "../app/src/utils/geocode.utils.js");
it.skipIf(!existsSync(resolve(process.cwd(), "../app/src")))("the phone app has the same file: change both together", () => {
  const read = (file) => readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  expect(read(appCopy)).toBe(read(resolve(process.cwd(), "src/utils/geocode.utils.js")));
});
