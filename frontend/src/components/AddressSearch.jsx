import { useEffect, useRef, useState } from "react";
import { Alert, AutoComplete, Button, Input } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { searchPlaces, suggestPlaces } from "../services/placeSearch";
import { exactNotFoundMessage, parsePlaceInput, PLACE_MESSAGES } from "../utils/geocode.utils";

const TYPING_PAUSE_MS = 600;
// How close to look: a house, a street or society, a town.
const ZOOM = { spot: 17, area: 15, town: 13, district: 11 };

/**
 * The address field of a map picker (2026-12-15): suggestions while typing,
 * "Find" for the full search, up to five matches to choose from, and pasted
 * Google Maps links or "lat, long". `onPlace({ lat, lng, zoom })` moves the pin.
 * Give it a `key` that changes with the customer, so old matches do not stay.
 */
function AddressSearch({ value, onChange, onPlace, placeholder = "Site address" }) {
  const [places, setPlaces] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isFinding, setIsFinding] = useState(false);
  const [note, setNote] = useState(null); // { type, text }
  const timer = useRef(null);
  const running = useRef(null);
  const picks = useRef(0);
  const picksAtKey = useRef(0);

  function cancel() {
    clearTimeout(timer.current);
    running.current?.abort();
  }
  useEffect(() => cancel, []);

  function newSearch() {
    cancel();
    running.current = new AbortController();
    return running.current.signal;
  }

  function showPlaces(list) {
    setPlaces(list);
    setIsOpen(list.length > 0);
  }

  const goTo = (place) => onPlace({ lat: place.lat, lng: place.lng, zoom: ZOOM[place.kind] || ZOOM.spot });

  /** A pasted link or coordinates: handled here, with no search. False for an ordinary address. */
  function placeFromPaste(text) {
    const pasted = parsePlaceInput(text);
    if (pasted.kind === "text") return false;
    showPlaces([]);
    if (pasted.kind === "point") {
      goTo(pasted);
      setNote({ type: "success", text: "The pin is on the pasted location. Drag it if it is not exact." });
    } else {
      setNote({ type: "warning", text: PLACE_MESSAGES[pasted.kind] });
    }
    return true;
  }

  function handleTyping(text) {
    onChange(text);
    setNote(null);
    setIsFinding(false);
    showPlaces([]);
    const signal = newSearch();
    timer.current = setTimeout(async () => {
      if (placeFromPaste(text)) return;
      try {
        const found = await suggestPlaces(text, { signal });
        if (!signal.aborted) showPlaces(found.map((place) => ({ ...place, suggested: true })));
      } catch {
        // Suggestions are a help only; Find reports a real problem.
      }
    }, TYPING_PAUSE_MS);
  }

  async function find() {
    const text = value.trim();
    const signal = newSearch();
    setNote(null);
    if (!text || placeFromPaste(text)) return;
    setIsFinding(true);
    try {
      const answer = await searchPlaces(text, { signal });
      if (signal.aborted) return;
      if (!answer) {
        showPlaces([]);
        setNote({ type: "warning", text: "Address not found. Check the spelling, paste a Google Maps link, or tap the map to place the site." });
      } else if (answer.exact) {
        showPlaces(answer.results);
      } else {
        goTo(answer.results[0]);
        setPlaces(answer.results);
        setNote({ type: "warning", text: exactNotFoundMessage(answer) });
      }
    } catch (error) {
      if (!signal.aborted) setNote({ type: "warning", text: "Could not search the address. Try again, or tap the map to place the site." });
      else if (error.name !== "AbortError") throw error;
    } finally {
      if (!signal.aborted) setIsFinding(false);
    }
  }

  function pick(label) {
    const place = places.find((option) => option.label === label);
    picks.current += 1;
    cancel();
    setIsOpen(false);
    setNote(null);
    goTo(place);
    // A half-typed name is completed. A full address with its house or sector
    // number stays as written: the map's name for it says less.
    if (place.suggested && !/\d/.test(value)) onChange(label);
  }

  // Enter on a highlighted match picks it; otherwise Enter means Find.
  function handleEnter() {
    setTimeout(() => {
      if (picks.current === picksAtKey.current) find();
    }, 0);
  }

  return (
    <div className="space-y-2" onKeyDownCapture={() => { picksAtKey.current = picks.current; }}>
      <div className="flex gap-2">
        <AutoComplete
          className="min-w-0 flex-1"
          size="large"
          value={value}
          options={places.map((place) => ({ value: place.label }))}
          open={isOpen}
          // Ant asks to open on every key, with the last search's matches: only closing is its call.
          onOpenChange={(open) => !open && setIsOpen(false)}
          onSearch={handleTyping}
          onSelect={pick}
          defaultActiveFirstOption={false}
          filterOption={false}
        >
          <Input size="large" placeholder={placeholder} onPressEnter={handleEnter} onClick={() => setIsOpen(places.length > 0)} />
        </AutoComplete>
        <Button size="large" icon={<SearchOutlined />} loading={isFinding} onClick={find}>
          Find
        </Button>
      </div>
      {note && <Alert type={note.type} showIcon message={note.text} />}
    </div>
  );
}

export default AddressSearch;
