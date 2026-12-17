import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import CustomerSiteDetailsCard from "./CustomerSiteDetailsCard";
import useSessionStore from "../../../store/sessionStore";

/**
 * Found 2026-12-03: opening a customer printed a development warning in the
 * console. The card's items did not fill its last row ("Sum of column `span`
 * in a line not match `column` of Descriptions"). Harmless to users, but it
 * hides real warnings, so the card must render without any.
 */
describe("CustomerSiteDetailsCard", () => {
  afterEach(() => vi.restoreAllMocks());

  it("renders every field without a layout warning", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
    useSessionStore.setState({ user: { _id: "a1", role: "admin", permissions: {} } });

    render(<CustomerSiteDetailsCard customer={{ siteAddress: "B-12, Dwarka", roofType: null }} onEdit={() => {}} />);

    expect(screen.getByText("B-12, Dwarka")).toBeInTheDocument();
    expect(screen.getByText("Subsidy Claim Status")).toBeInTheDocument();
    const messages = [...consoleError.mock.calls, ...consoleWarn.mock.calls].map((call) => call.join(" "));
    expect(messages.filter((text) => /Descriptions|span/.test(text))).toEqual([]);
  });
});
