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

  // Owner, 2026-12-11: panel warranty hidden (the value stays stored); the
  // system and its warranty shown, the end date computed.
  it("hides the panel warranty and shows the system warranty with its end date", () => {
    useSessionStore.setState({ user: { _id: "a1", role: "admin", permissions: {} } });

    render(
      <CustomerSiteDetailsCard
        customer={{
          panelWarrantyExpiry: "2045-06-30T00:00:00.000Z",
          systemDescription: "10 kW on-grid",
          commissioningDate: "2022-03-15T00:00:00.000Z",
          systemWarrantyYears: 5,
        }}
        onEdit={() => {}}
      />
    );

    expect(screen.queryByText(/Panel Warranty/i)).not.toBeInTheDocument();
    expect(screen.queryByText("30 Jun 2045")).not.toBeInTheDocument();
    expect(screen.getByText("10 kW on-grid")).toBeInTheDocument();
    expect(screen.getByText("5 years · ends 15 Mar 2027")).toBeInTheDocument();
  });

  it("shows — for an existing customer without the new fields", () => {
    useSessionStore.setState({ user: { _id: "a1", role: "admin", permissions: {} } });
    render(<CustomerSiteDetailsCard customer={{ commissioningDate: "2022-03-15T00:00:00.000Z" }} onEdit={() => {}} />);
    const label = screen.getByText("System Warranty").closest("th");
    expect(label.nextElementSibling).toHaveTextContent(/^—$/);
  });
});
