import { useState } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AddressSearch from "./AddressSearch";
import { searchPlaces, suggestPlaces } from "../services/placeSearch";

vi.mock("../services/placeSearch", () => ({ searchPlaces: vi.fn(), suggestPlaces: vi.fn() }));

const SONIPAT = { label: "Sonipat, Haryana", lat: 28.995, lng: 77.023, kind: "town" };
const JUNCTION = { label: "Sonipat Junction, Sonipat, Haryana", lat: 28.99, lng: 77.017, kind: "spot" };
const onPlace = vi.fn();
const onText = vi.fn();

function Harness({ initial = "" }) {
  const [text, setText] = useState(initial);
  return <AddressSearch value={text} onChange={(value) => { onText(value); setText(value); }} onPlace={onPlace} />;
}
const field = () => screen.getByPlaceholderText(/address/i);
const type = (text) => fireEvent.change(field(), { target: { value: text } });
const find = () => fireEvent.click(screen.getByRole("button", { name: /Find/ }));

beforeEach(() => {
  vi.clearAllMocks();
  searchPlaces.mockResolvedValue(null);
  suggestPlaces.mockResolvedValue([]);
});

describe("AddressSearch", () => {
  it("Find lists the matches and places nothing until one is picked; the typed address stays", async () => {
    searchPlaces.mockResolvedValue({ exact: true, house: false, area: "Sonipat", results: [SONIPAT, JUNCTION] });
    render(<Harness initial="Sonipat" />);
    find();
    fireEvent.click(await screen.findByText("Sonipat Junction, Sonipat, Haryana"));
    expect(onPlace).toHaveBeenCalledTimes(1);
    expect(onPlace).toHaveBeenCalledWith({ lat: 28.99, lng: 77.017, zoom: 17 });
    expect(field()).toHaveValue("Sonipat");
  });

  it("house not found: shows the area on the map, with the owner's message", async () => {
    searchPlaces.mockResolvedValue({ exact: false, house: true, area: "Sonipat", results: [SONIPAT] });
    render(<Harness initial="862 F-Block, Omaxe City, Sonipat" />);
    find();
    expect(await screen.findByText("Exact house not found — showing Sonipat. Drag the pin to the exact spot")).toBeInTheDocument();
    expect(onPlace).toHaveBeenCalledWith({ lat: 28.995, lng: 77.023, zoom: 13 });
    expect(field()).toHaveValue("862 F-Block, Omaxe City, Sonipat");
  });

  it("the message is not covered by the list of matches, also after an earlier search", async () => {
    searchPlaces.mockResolvedValueOnce({ exact: true, house: false, area: "Sonipat", results: [SONIPAT] });
    searchPlaces.mockResolvedValueOnce({ exact: false, house: true, area: "Sonipat", results: [SONIPAT] });
    render(<Harness initial="Sonipat" />);
    find();
    fireEvent.click(await screen.findByText("Sonipat, Haryana", { selector: ".ant-select-item-option-content" }));
    type("862 F-Block, Sonipat");
    find();
    await screen.findByText(/Exact house not found/);
    expect(field()).toHaveAttribute("aria-expanded", "false");
  });

  it("says so when nothing is found, and when the search fails", async () => {
    render(<Harness initial="Qwerty" />);
    find();
    expect(await screen.findByText(/Address not found/)).toBeInTheDocument();
    searchPlaces.mockRejectedValue(new Error("down"));
    find();
    expect(await screen.findByText(/Could not search the address/)).toBeInTheDocument();
    expect(onPlace).not.toHaveBeenCalled();
  });

  it("a pasted Google Maps link or coordinates place the pin without any search", async () => {
    render(<Harness initial="https://www.google.com/maps/place/X/@28.99,77.02,17z" />);
    find();
    expect(onPlace).toHaveBeenCalledWith({ lat: 28.99, lng: 77.02, zoom: 17 });
    type("28.9512, 77.0911");
    find();
    expect(onPlace).toHaveBeenLastCalledWith({ lat: 28.9512, lng: 77.0911, zoom: 17 });
    expect(searchPlaces).not.toHaveBeenCalled();
  });

  it.each([["https://maps.app.goo.gl/AbC", /paste the full link/], ["77.02, 28.99", /outside India/]])("%s: explains what to paste instead", async (text, message) => {
    render(<Harness initial={text} />);
    find();
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(onPlace).not.toHaveBeenCalled();
    expect(searchPlaces).not.toHaveBeenCalled();
  });

  it("typing waits at least 500 ms after the last key, then suggests once; an older search is cancelled", async () => {
    vi.useFakeTimers();
    try {
      render(<Harness />);
      type("Soni");
      await act(() => vi.advanceTimersByTimeAsync(400));
      type("Sonipat");
      await act(() => vi.advanceTimersByTimeAsync(499));
      expect(suggestPlaces).not.toHaveBeenCalled();
      await act(() => vi.advanceTimersByTimeAsync(300));
      expect(suggestPlaces).toHaveBeenCalledTimes(1);
      expect(suggestPlaces).toHaveBeenCalledWith("Sonipat", { signal: expect.any(AbortSignal) });
      const { signal } = suggestPlaces.mock.calls[0][1];
      type("Sonipat J");
      expect(signal.aborted).toBe(true);
      expect(searchPlaces).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("a suggestion completes a half-typed place name", async () => {
    suggestPlaces.mockResolvedValue([SONIPAT]);
    render(<Harness />);
    fireEvent.focus(field());
    type("Sonip");
    fireEvent.click(await screen.findByText("Sonipat, Haryana", { selector: ".ant-select-item-option-content" }, { timeout: 3000 }));
    expect(onText).toHaveBeenLastCalledWith("Sonipat, Haryana");
    expect(onPlace).toHaveBeenCalledWith({ lat: 28.995, lng: 77.023, zoom: 13 });
  });

  it("Enter searches too", async () => {
    render(<Harness initial="Sonipat" />);
    fireEvent.keyDown(field(), { key: "Enter", keyCode: 13, which: 13 });
    await waitFor(() => expect(searchPlaces).toHaveBeenCalledTimes(1));
  });
});
