import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import LeadDetailContent from "./LeadDetailContent";
import useSessionStore from "../../../store/sessionStore";

// Audit 15 Dec 2026: "Convert to Customer" stayed on a lead that was already
// converted, and a second press made a second customer. Once converted, the
// lead links to its customer instead.
const LEAD = { _id: "lead-1", name: "Flow Lead", phone: "9810055667", status: "won", createdAt: "2026-12-07T00:00:00.000Z" };
const noop = () => {};
const handlers = { onLogCall: noop, onToggleHot: noop, onWon: noop, onLost: noop, onConvert: noop, onEdit: noop, onDelete: noop };

function renderLead(lead) {
  return render(
    <MemoryRouter>
      <LeadDetailContent lead={lead} callHistory={[]} ownerName="Arjun" {...handlers} />
    </MemoryRouter>
  );
}

beforeEach(() => {
  useSessionStore.setState({ user: { _id: "admin-1", role: "admin", permissions: {} }, isAuthenticated: true, isLoading: false });
});

describe("LeadDetailContent — converted lead", () => {
  it("offers Convert to Customer while the lead is not converted", () => {
    renderLead(LEAD);
    expect(screen.getByRole("button", { name: /Convert to Customer/ })).toBeInTheDocument();
  });

  it("links to the customer instead once converted", () => {
    renderLead({ ...LEAD, convertedCustomerId: "cust-9" });
    expect(screen.queryByRole("button", { name: /Convert to Customer/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open customer/ })).toHaveAttribute("href", "/customers/cust-9");
  });
});
