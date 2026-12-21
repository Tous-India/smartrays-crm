import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import WhoIsOffWidget from "./WhoIsOffWidget";
import WhoIsOffPage from "../../../pages/WhoIsOffPage";
import * as leaveApi from "../../leave/api/leaveApi";
import { addDays, indiaToday, rangeLabel, todayLabel } from "../../leave/whoIsOff.utils";

// Who's on leave (client request, 21 Dec 2026).

vi.mock("../../leave/api/leaveApi", () => ({ getWhoIsOff: vi.fn() }));

const today = indiaToday();
const person = (name, from, to, kind = "full", extra = {}) => ({ userId: name, name, photo: null, designation: "Technician", department: null, from, to, kind, ...extra });
const reply = (people) => leaveApi.getWhoIsOff.mockResolvedValue({ data: { data: { from: today, to: addDays(today, 6), people } } });
const renderIt = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

beforeEach(() => vi.clearAllMocks());

describe("On leave today card", () => {
  it("lists today's people with 'till …' / Half day / Short leave, and This week under it", async () => {
    reply([
      person("Asha Off", addDays(today, -1), addDays(today, 2)),
      person("Bina Half", today, today, "half"),
      person("Chetan Short", today, today, "short"),
      person("Dev Later", addDays(today, 2), addDays(today, 3)),
    ]);
    renderIt(<WhoIsOffWidget />);
    const todayList = await screen.findByTestId("who-is-off-today");
    const rows = within(todayList).getAllByTestId("who-is-off-row");
    expect(rows.map((r) => within(r).getByTestId("who-is-off-label").textContent)).toEqual([todayLabel(person("x", today, addDays(today, 2)), today), "Half day", "Short leave"]);
    expect(rows[0]).toHaveTextContent(/Asha Off.*till \d{1,2} \w{3}/);
    expect(within(screen.getByTestId("who-is-off-week")).getByText("Dev Later")).toBeInTheDocument();
    expect(screen.getByTestId("who-is-off-see-all")).toHaveAttribute("href", "/who-is-off");
    expect(leaveApi.getWhoIsOff).toHaveBeenCalledWith({ from: today, to: addDays(today, 6) });
  });

  it("is hidden when nobody is off today or this week", async () => {
    reply([]);
    const { container } = renderIt(<WhoIsOffWidget />);
    await vi.waitFor(() => expect(leaveApi.getWhoIsOff).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 10));
    expect(container).toBeEmptyDOMElement();
  });

  it("is hidden on an error (a convenience card never breaks the dashboard)", async () => {
    leaveApi.getWhoIsOff.mockRejectedValue(new Error("down"));
    const { container } = renderIt(<WhoIsOffWidget />);
    await new Promise((r) => setTimeout(r, 10));
    expect(container).toBeEmptyDOMElement();
  });

  it("nobody today but someone later: says everyone is in, and shows This week", async () => {
    reply([person("Dev Later", addDays(today, 1), addDays(today, 1), "half")]);
    renderIt(<WhoIsOffWidget />);
    expect(await screen.findByTestId("who-is-off-nobody-today")).toHaveTextContent("Everyone is in today.");
    expect(screen.getByTestId("who-is-off-week-row")).toHaveTextContent("Half day");
  });
});

describe("See all page (next 30 days)", () => {
  it("asks for 30 days and groups by start day", async () => {
    reply([person("Asha Off", today, today), person("Dev Later", addDays(today, 5), addDays(today, 6))]);
    renderIt(<WhoIsOffPage />);
    expect(await screen.findAllByTestId("who-is-off-group")).toHaveLength(2);
    expect(leaveApi.getWhoIsOff).toHaveBeenCalledWith({ from: today, to: addDays(today, 29) });
  });

  it("says so when nobody is off", async () => {
    reply([]);
    renderIt(<WhoIsOffPage />);
    expect(await screen.findByTestId("who-is-off-empty")).toBeInTheDocument();
  });
});

describe("labels", () => {
  it("formats a range", () => {
    expect(rangeLabel(person("x", "2026-12-22", "2026-12-24"))).toBe("Tue 22 – Thu 24 Dec");
    expect(rangeLabel(person("x", "2026-12-22", "2026-12-22", "half"))).toBe("Tue 22 Dec · Half day");
    expect(todayLabel(person("x", "2026-12-21", "2026-12-23"), "2026-12-21")).toBe("till 23 Dec");
    expect(todayLabel(person("x", "2026-12-21", "2026-12-21"), "2026-12-21")).toBe("Today");
  });
});
