import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import LiveClock from "./LiveClock";

// At 390 px with the shift timer in the top bar, "Mon, 07 Dec 2026 · 7:59 PM"
// wrapped onto three lines and was cut off at the top (2026-12-07 overnight
// E2E). On a phone the bar shows the time alone, on one line.
describe("LiveClock", () => {
  it("never wraps, and hides the date below the sm breakpoint", () => {
    render(<LiveClock />);

    const clock = screen.getByTestId("live-clock");
    expect(clock).toHaveClass("whitespace-nowrap");
    const date = screen.getByTestId("live-clock-date");
    expect(date).toHaveClass("hidden", "sm:inline");
    expect(date.textContent).toMatch(/^\w{3}, \d{2} \w{3} \d{4} · $/);
    expect(clock.textContent).toMatch(/\d{1,2}:\d{2} (AM|PM)$/);
  });
});
