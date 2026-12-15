/**
 * Address search (2026-12-15) on the free OpenStreetMap services: Nominatim
 * for the Find button, Photon (photon.komoot.io) for suggestions while typing
 * and as the second opinion. Pure JavaScript, no DOM: the phone app has the
 * SAME file at app/src/utils/geocode.utils.js (geocode.utils.test.js compares
 * them), so change both together.
 *
 * Rules of the free services, kept here: at most one Nominatim request a
 * second, never Nominatim while typing (its policy forbids it), answers kept
 * in memory, stale requests cancelled, no personal details in a request.
 */

// Haryana + Delhi NCR. A lean, not a wall: places outside it are still found.
export const SEARCH_AREA = { west: 74.4, south: 27.6, east: 78.6, north: 30.95 };
const AREA_CENTRE = { lat: 28.8, lng: 77 };
const INDIA = { west: 68, south: 6, east: 97.5, north: 37.6 };

const MAX_PLACES = 5;
const MAX_LEVELS = 5;
const MIN_SUGGEST_LETTERS = 4;
const NOMINATIM_GAP_MS = 1100;
const TIMEOUT_MS = 8000;
const CACHE_LIMIT = 100;

export const PLACE_MESSAGES = {
  shortLink: "Short Google Maps links cannot be opened here. Open it in Google Maps and paste the full link, or paste the coordinates (like 28.99, 77.02).",
  noCoordinates: "This link has no location in it. Paste the full Google Maps link of the place, or its coordinates (like 28.99, 77.02).",
  badCoordinates: "These coordinates are not valid. Write latitude, then longitude, like 28.99, 77.02.",
  outsideIndia: "These coordinates are outside India. Write latitude first, then longitude, like 28.99, 77.02.",
};

export function exactNotFoundMessage({ house, area }) {
  return `Exact ${house ? "house" : "place"} not found — showing ${area}. Drag the pin to the exact spot`;
}

// --- Google Maps links and coordinates ------------------------------------------

const inside = (box, lat, lng) => lat >= box.south && lat <= box.north && lng >= box.west && lng <= box.east;

function pointFrom(latText, lngText) {
  const lat = Number(latText);
  const lng = Number(lngText);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return { kind: "badCoordinates" };
  if (!inside(INDIA, lat, lng)) return { kind: "outsideIndia" };
  return { kind: "point", lat, lng };
}

function decoded(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text; // a stray % in the pasted text
  }
}

const NUMBER = "(-?\\d{1,3}(?:\\.\\d+)?)";
const PAIR = `${NUMBER}[\\s+]*,[\\s+]*${NUMBER}`;
const PAIR_IN_QUERY = new RegExp(`[?&](?:q|query|ll|destination|daddr|center)=(?:loc:)?${PAIR}`, "i");
const PAIR_IN_PATH = new RegExp(`/(?:place|search)/${PAIR}`, "i");
const PAIR_OF_VIEW = new RegExp(`@${PAIR}`);

function parseLink(text) {
  const link = decoded(text);
  // The place's own point (!3d…!4d…) beats @…, which is only the middle of the screen.
  const own = [...link.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)].pop();
  const found = own || link.match(PAIR_IN_QUERY) || link.match(PAIR_IN_PATH) || link.match(PAIR_OF_VIEW);
  return found ? pointFrom(found[1], found[2]) : { kind: "noCoordinates" };
}

const DMS = /(\d{1,3})°\s*(\d{1,2})['′’]\s*(\d{1,2}(?:\.\d+)?)["″”]?\s*([NS])[\s,]+(\d{1,3})°\s*(\d{1,2})['′’]\s*(\d{1,2}(?:\.\d+)?)["″”]?\s*([EW])/i;

/** What was typed or pasted: `{ kind: "point", lat, lng }`, a kind of PLACE_MESSAGES, or `{ kind: "text", text }`. */
export function parsePlaceInput(input) {
  const text = String(input || "").trim();

  if (/(maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(text)) return { kind: "shortLink" };
  if (/https?:\/\/|(?:www|maps)\.google\./i.test(text)) return parseLink(text);

  const dms = text.match(DMS);
  if (dms) {
    const degrees = (d, m, s, side) => (Number(d) + Number(m) / 60 + Number(s) / 3600) * (/[SW]/i.test(side) ? -1 : 1);
    return pointFrom(degrees(...dms.slice(1, 5)), degrees(...dms.slice(5, 9)));
  }

  // Both numbers need a decimal point: "12, 14" is part of an address.
  const pair = text.match(/^\(?\s*(-?\d{1,3}\.\d+)\s*°?\s*N?\s*[,\s]\s*(-?\d{1,3}\.\d+)\s*°?\s*E?\s*\)?$/i);
  return pair ? pointFrom(pair[1], pair[2]) : { kind: "text", text };
}

// --- The searches to try, narrow to broad ---------------------------------------

const HOUSE = /^(?:(?:h(?:ouse)?\.?\s*(?:no\.?|number)?|(?:plot|flat|shop)\s*(?:no\.?|number)?|#)\s*[:#-]?\s*)?((?:[a-z][-/ ]?)?\d{1,5}[a-z]?(?:\s*[-/]\s*\d+[a-z]?)*)(?=$|[\s,])[\s,]*/i;
const REGION = /^(haryana|uttar pradesh|u\.?p\.?|punjab|rajasthan|delhi ncr|ncr|india)$/i;
const BLOCK = /\b(block|tower|phase|pocket|floor|flat|plot|house)\b/i;
const BLOCK_IN_TEXT = /\b(?:(?:block|sector|phase|pocket|tower)[\s-]*[a-z0-9]{1,3}|[a-z0-9]{1,2}[\s-]*block)\b/i;
const TWO_WORD_CITY = /\b(greater noida|greater faridabad|new delhi|charkhi dadri|yamuna nagar)$/i;

/** "F-Block Omaxe City Sonipat" → ["F-Block", "Omaxe City", "Sonipat"]. */
function splitWithoutCommas(text) {
  const parts = [];
  let rest = text;
  const block = rest.match(BLOCK_IN_TEXT);
  if (block && block[0] !== rest) {
    parts.push(block[0]);
    rest = `${rest.slice(0, block.index)} ${rest.slice(block.index + block[0].length)}`.replace(/\s+/g, " ").trim();
  }
  const words = rest.split(" ").filter(Boolean);
  const cityWords = TWO_WORD_CITY.test(rest) ? 2 : 1;
  if (words.length > cityWords) parts.push(words.slice(0, -cityWords).join(" "));
  if (words.length > 0) parts.push(words.slice(-cityWords).join(" "));
  return parts;
}

/** Takes "Haryana", "India" … off the end of a list; returns the state, if any. */
function takeRegion(list) {
  let region = "";
  while (list.length > 1 && REGION.test(list[list.length - 1])) {
    const last = list.pop();
    if (!/^india$/i.test(last)) region = last;
  }
  return region;
}

function readAddress(input) {
  const text = String(input || "").replace(/\s+/g, " ").trim();
  const match = text.match(HOUSE);
  const house = match && match[0].length < text.length ? match[1].replace(/\s+/g, "").toLowerCase() : null;

  let parts = (house ? text.slice(match[0].length) : text)
    .split(/[,;]+/)
    // OpenStreetMap rarely has PIN codes in India: one in the query hides the place.
    .map((part) => part.replace(/[\s-]*\b\d{6}\b/, "").trim())
    .filter(Boolean);
  let region = takeRegion(parts);
  if (parts.length === 1) {
    const words = parts[0].split(" ");
    region = takeRegion(words) || region;
    parts = splitWithoutCommas(words.join(" "));
  }
  return { text, house, parts, region };
}

/** `[{ query, area }]`: as typed, then without the house, the block, the society … down to the town. */
export function buildSearchLevels(input) {
  const { text, house, parts, region } = readAddress(input);
  if (!text) return [];

  const levels = [];
  const add = (query, area) => {
    if (query && !levels.some((level) => level.query.toLowerCase() === query.toLowerCase())) levels.push({ query, area });
  };
  const addParts = (some) => add([...some, region].filter(Boolean).join(", "), some.join(", "));

  add(text, parts.join(", ") || text);
  if (house) addParts(parts);
  const withoutBlock = parts.filter((part) => !(BLOCK.test(part) && part.split(" ").length <= 3));
  if (withoutBlock.length > 1 && withoutBlock.length < parts.length) addParts(withoutBlock);
  for (let i = 1; i < parts.length; i += 1) addParts(parts.slice(i));

  // A long address: the two closest searches and the three broadest.
  return levels.length > MAX_LEVELS ? [...levels.slice(0, 2), ...levels.slice(2 - MAX_LEVELS)] : levels;
}

// --- The two services -------------------------------------------------------------

export function nominatimUrl(query) {
  const { west, north, east, south } = SEARCH_AREA;
  return `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=${MAX_PLACES}&countrycodes=in&viewbox=${west},${north},${east},${south}&bounded=0&accept-language=en&q=${encodeURIComponent(query)}`;
}

export function photonUrl(query) {
  return `https://photon.komoot.io/api/?limit=10&lang=en&lat=${AREA_CENTRE.lat}&lon=${AREA_CENTRE.lng}&q=${encodeURIComponent(query)}`;
}

/** Joins the parts, each once, without the country and the PIN code. */
function labelOf(parts) {
  const seen = new Set();
  return parts
    .map((part) => String(part || "").trim())
    .filter((part) => {
      const key = part.toLowerCase();
      if (!part || key === "india" || /^\d{6}$/.test(part) || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .join(", ");
}

// "town", "district" (a wide area: its middle is nobody's site), "area" or "spot".
const KINDS = {
  town: ["city", "town", "village", "municipality"],
  district: ["county", "state", "state_district", "district", "region", "country"],
  area: ["suburb", "neighbourhood", "quarter", "residential", "locality", "road", "street", "hamlet", "city_district"],
};
const kindOf = (type) => Object.keys(KINDS).find((kind) => KINDS[kind].includes(type)) || "spot";

function fromNominatim(row) {
  const text = String(row.display_name || "");
  return { lat: Number(row.lat), lng: Number(row.lon), label: labelOf(text.split(",")), kind: kindOf(row.addresstype), houseNumber: row.address?.house_number || "", text };
}

function fromPhoton(feature) {
  const p = feature.properties || {};
  const [lng, lat] = feature.geometry?.coordinates || [];
  const street = [p.housenumber, p.street].filter(Boolean).join(" ");
  const label = labelOf([p.name, street, p.locality, p.district, p.city, p.county, p.state]);
  // Photon's "district" is a part of a town, not a district.
  return { lat: Number(lat), lng: Number(lng), label, kind: kindOf(p.type === "district" ? "suburb" : p.type), houseNumber: p.housenumber || "", text: label, country: p.countrycode };
}

// --- Matching, ranking, repeats ---------------------------------------------------

const SPELLINGS = { sonepat: "sonipat", gurgaon: "gurugram" };
const SMALL_WORDS = new Set(["near", "the", "of", "at", "no", "house", "plot", "flat", "india", "haryana", "ncr", "opp", "opposite", "behind"]);

function wordsOf(text) {
  return String(text || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => SPELLINGS[word] || word);
}

/** The same word, or a long one with one letter wrong, missing or extra ("Omax" / "Omaxe"). */
function sameWord(a, b) {
  if (a === b) return true;
  if (/\d/.test(a) || Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  const restA = a.slice(i);
  const restB = b.slice(i);
  return restA.slice(1) === restB.slice(1) || restA === restB.slice(1) || restA.slice(1) === restB;
}

/** 0…1: how many of the words asked for are in the place's name and address. */
function wordsFound(place, query, typing = false) {
  const asked = wordsOf(query).filter((word) => !SMALL_WORDS.has(word) && (word.length > 1 || /\d/.test(word)));
  if (asked.length === 0) return 1;
  const has = wordsOf(place.text);
  const isThere = (word, i) => has.some((other) => sameWord(word, other) || (typing && i === asked.length - 1 && other.startsWith(word)));
  return asked.filter(isThere).length / asked.length;
}

/** Nominatim lists Sector 15 for "Sector 14" too: a number asked for must be there. */
function hasNumbersOf(place, area) {
  const has = wordsOf(place.text);
  return wordsOf(area).every((word) => !/\d/.test(word) || has.includes(word));
}

const KIND_SCORE = { town: 2, area: 1.5, spot: 1, district: 0 };

/** Best first: the words asked for, then our own area, then a town before its whole district. */
export function rankPlaces(places, query, typing = false) {
  const score = (place) => wordsFound(place, query, typing) * 10 + (inside(SEARCH_AREA, place.lat, place.lng) ? 3 : 0) + KIND_SCORE[place.kind];
  return places
    .map((place, index) => ({ place, value: score(place) - index * 0.1 }))
    .sort((a, b) => b.value - a.value)
    .map(({ place }) => place);
}

/** Each place once (by its full name), five at most. Give it a ranked list: the first of two equals stays. */
export function samePlacesOnce(places) {
  const seen = new Set();
  return places
    .filter((place) => {
      const key = place.label.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, MAX_PLACES);
}

// --- The search itself --------------------------------------------------------------

/** `headers`: the phone app names itself (User-Agent); a browser sends its own, and the site as Referer. */
export function createGeocoder({ fetchFn = (...args) => fetch(...args), headers = {}, now = () => Date.now(), sleep = (ms) => new Promise((done) => setTimeout(done, ms)) } = {}) {
  const cache = new Map();
  let queue = Promise.resolve();
  let lastNominatim = -Infinity;

  const stopIfCancelled = (signal) => {
    if (signal?.aborted) throw Object.assign(new Error("The search was cancelled"), { name: "AbortError" });
  };

  /** One at a time, a second apart. A search cancelled while it waits gives its turn away. */
  function nominatimTurn(signal) {
    queue = queue.then(async () => {
      if (signal?.aborted) return;
      const wait = lastNominatim + NOMINATIM_GAP_MS - now();
      if (wait > 0) await sleep(wait);
      if (!signal?.aborted) lastNominatim = now();
    });
    return queue;
  }

  async function getJson(url, signal) {
    const controller = new AbortController();
    const cancel = () => controller.abort();
    const timer = setTimeout(cancel, TIMEOUT_MS);
    signal?.addEventListener("abort", cancel);
    try {
      const response = await fetchFn(url, { headers: { Accept: "application/json", ...headers }, signal: controller.signal });
      if (!response.ok) throw new Error(`The map service answered ${response.status}`);
      return await response.json();
    } catch (error) {
      stopIfCancelled(signal);
      throw error.name === "AbortError" ? new Error("The map service did not answer in time") : error;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
    }
  }

  async function ask(url, signal, takeTurn) {
    stopIfCancelled(signal);
    if (cache.has(url)) return cache.get(url);
    if (takeTurn) await takeTurn(signal);
    stopIfCancelled(signal);
    const answer = await getJson(url, signal);
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
    cache.set(url, answer);
    return answer;
  }

  const usable = (place) => Number.isFinite(place.lat) && Number.isFinite(place.lng) && place.label && (!place.country || place.country === "IN");

  async function askNominatim(query, signal) {
    const rows = await ask(nominatimUrl(query), signal, nominatimTurn);
    return (Array.isArray(rows) ? rows : []).map(fromNominatim).filter(usable);
  }

  async function askPhoton(query, signal) {
    const answer = await ask(photonUrl(query), signal);
    return (answer?.features || []).map(fromPhoton).filter(usable);
  }

  // Photon answers with "something similar" (the Omaxe City of another town):
  // only a place that has every word asked for may move the pin.
  const askPhotonStrictly = async (query, signal) => (await askPhoton(query, signal)).filter((place) => wordsFound(place, query) === 1);

  /**
   * Find: `{ results (1 to 5, best first), exact, house, area }`, or null when
   * nothing matches. `exact: false` = only a broader area was found; say so
   * with exactNotFoundMessage(). Throws when no service could be asked.
   */
  async function searchPlaces(input, { signal } = {}) {
    const { house } = readAddress(input);
    const isTheHouse = (place) => !house || String(place.houseNumber).replace(/\s+/g, "").toLowerCase() === house || place.text.split(",")[0].replace(/\s+/g, "").toLowerCase() === house;
    let failure = null;
    let answered = false;

    for (const [index, level] of buildSearchLevels(input).entries()) {
      for (const askService of [askNominatim, askPhotonStrictly]) {
        let places = [];
        try {
          places = (await askService(level.query, signal)).filter((place) => hasNumbersOf(place, level.area));
          answered = true;
        } catch (error) {
          if (error.name === "AbortError") throw error;
          failure = error;
        }
        if (places.length > 0) {
          const ranked = rankPlaces(places, level.query);
          const exact = index === 0 && ranked.some(isTheHouse);
          const results = exact ? [...ranked.filter(isTheHouse), ...ranked.filter((place) => !isTheHouse(place))] : ranked;
          return { results: samePlacesOnce(results), exact, house: Boolean(house), area: level.area };
        }
      }
    }

    if (failure && !answered) throw new Error("The address could not be searched", { cause: failure });
    return null;
  }

  /** Suggestions while typing: Photon only. The caller waits 500 ms or more after the last key. */
  async function suggestPlaces(input, { signal } = {}) {
    const text = String(input || "").replace(/\s+/g, " ").trim();
    if (text.length < MIN_SUGGEST_LETTERS || parsePlaceInput(text).kind !== "text") return [];
    const places = (await askPhoton(text, signal)).filter((place) => wordsFound(place, text, true) === 1);
    return samePlacesOnce(rankPlaces(places, text, true));
  }

  return { searchPlaces, suggestPlaces };
}
