import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import CustomerBillingCard from "./CustomerBillingCard";
import useSessionStore from "../../../store/sessionStore";

/**
 * Same warning as the site details card (2026-12-07, seen in Chrome at
 * 390 px): Billing Address had a fixed span of 2, which overran the
 * one-column phone layout.
 */
describe("CustomerBillingCard", () => {
  const originalMatchMedia = window.matchMedia;
  afterEach(() => {
    vi.restoreAllMocks();
    window.matchMedia = originalMatchMedia;
  });

  it("renders every field without a layout warning on a phone-width screen", () => {
    // AntD's xs breakpoint: one column, as on a 390 px phone.
    window.matchMedia = (query) => ({ ...originalMatchMedia(query), matches: query.includes("max-width: 575") });
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
    useSessionStore.setState({ user: { _id: "a1", role: "admin", permissions: {} } });

    render(<CustomerBillingCard customer={{ billingName: "Sharma Residence", billingAddress: "B-12, Dwarka" }} onEdit={() => {}} />);

    expect(screen.getByText("B-12, Dwarka")).toBeInTheDocument();
    const messages = [...consoleError.mock.calls, ...consoleWarn.mock.calls].map((call) => call.join(" "));
    expect(messages.filter((text) => /Descriptions|span/.test(text))).toEqual([]);
  });
});
