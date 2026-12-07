import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import LeadDetailContent from "./LeadDetailContent";
import useSessionStore from "../../../store/sessionStore";

// Lead detail on a 390 px phone (2026-12-07 overnight E2E): two label/value
// pairs per row squeezed values to a few letters, so "Residential" and the
// phone number broke mid-word. On a phone each row holds one pair.
const LEAD = {
  _id: "lead-1",
  name: "Flow Lead",
  phone: "9810055667",
  status: "new",
  clientType: "residential",
  followUpDate: "2026-12-08T09:00:00.000Z",
  followUpNote: "Call back with the quote",
  createdAt: "2026-12-07T00:00:00.000Z",
};

const realMatchMedia = window.matchMedia;
const noop = () => {};

function renderAt(isPhone) {
  window.matchMedia = (query) => ({
    matches: isPhone && query.includes("max-width: 767px"),
    media: query,
    onchange: null,
    addListener: noop,
    removeListener: noop,
    addEventListener: noop,
    removeEventListener: noop,
    dispatchEvent: () => false,
  });
  const handlers = { onLogCall: noop, onToggleHot: noop, onWon: noop, onLost: noop, onConvert: noop, onEdit: noop, onDelete: noop };
  return render(
    <MemoryRouter>
      <LeadDetailContent lead={LEAD} callHistory={[]} ownerName="Arjun" {...handlers} />
    </MemoryRouter>
  );
}

const pairsPerRow = (container) =>
  [...container.querySelectorAll(".ant-descriptions-row")].map((row) => row.querySelectorAll(".ant-descriptions-item-label").length);

beforeEach(() => {
  useSessionStore.setState({ user: { _id: "admin-1", role: "admin", permissions: {} }, isAuthenticated: true, isLoading: false });
});

afterEach(() => {
  window.matchMedia = realMatchMedia;
});

describe("LeadDetailContent", () => {
  it("on a phone: one label/value pair per row", () => {
    const { container } = renderAt(true);
    const rows = pairsPerRow(container);
    expect(rows.length).toBeGreaterThan(0);
    expect(Math.max(...rows)).toBe(1);
  });

  it("on a desktop: still two pairs per row", () => {
    const { container } = renderAt(false);
    expect(Math.max(...pairsPerRow(container))).toBe(2);
  });
});
