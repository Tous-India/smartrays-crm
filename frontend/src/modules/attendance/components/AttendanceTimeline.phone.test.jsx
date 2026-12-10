import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AttendanceTimeline from "./AttendanceTimeline";

// Own attendance on a phone (2026-12-10): one card per day instead of the
// ~800px table, with the same timeline bar, geofence chip and Details action.
const DAY = {
  _id: "att-1",
  date: new Date(2026, 5, 1),
  checkIn: { time: new Date(2026, 5, 1, 9) },
  checkOut: { time: new Date(2026, 5, 1, 17) },
  workingHours: 8,
  connectivityGaps: [],
  status: "present",
};

const realMatchMedia = window.matchMedia;

beforeEach(() => {
  window.matchMedia = (query) => ({
    matches: query.includes("max-width: 767px"),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
});

afterEach(() => {
  window.matchMedia = realMatchMedia;
});

describe("AttendanceTimeline on a phone", () => {
  it("renders cards when asked to, with the same pieces and action", async () => {
    const onRowClick = vi.fn();
    render(<AttendanceTimeline records={[DAY]} isLoading={false} onRowClick={onRowClick} cardsOnPhone />);

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    const card = screen.getByTestId("attendance-card-att-1");
    expect(within(card).getByText("Mon, 01 Jun 2026")).toBeInTheDocument();
    expect(within(card).getByText("Present")).toBeInTheDocument();
    expect(within(card).getByTestId("attendance-timeline-bar")).toBeInTheDocument();
    expect(within(card).getByTestId("geofence-chip")).toBeInTheDocument();

    await userEvent.click(within(card).getByRole("button", { name: "View details" }));
    expect(onRowClick).toHaveBeenCalledWith(DAY);
  });

  it("keeps the table for callers that did not ask for cards (team/admin views)", () => {
    render(<AttendanceTimeline records={[DAY]} isLoading={false} />);
    expect(screen.getByRole("table")).toBeInTheDocument();
  });
});
