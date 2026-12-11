import { describe, it, expect, beforeAll } from "vitest";
import { render } from "@testing-library/react";
import CustomerSiteDetailsCard from "./CustomerSiteDetailsCard";
import CustomerBillingCard from "./CustomerBillingCard";
import useSessionStore from "../../../store/sessionStore";

/**
 * Owner walk-through at 1280 px (11 Dec 2026): the Site & Installation card
 * showed THREE label/value pairs per row, squeezing values into broken words
 * ("Residenti al", "RC C"). `column={{ xs: 1, sm: 2 }}` was meant as "two
 * from sm up", but AntD fills the breakpoints it is not given (md..xxl) with
 * its own default of 3. Own file: AntD's screen watcher is set up once per
 * file, so the wide-screen matchMedia must be in place before any render.
 */
describe("customer detail cards on a desktop screen", () => {
  beforeAll(() => {
    // Every min-width query matches, no max-width one does: a wide desktop.
    window.matchMedia = (query) => ({
      matches: !query.includes("max-width"),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    });
    useSessionStore.setState({ user: { _id: "a1", role: "admin", permissions: {} } });
  });

  function labelsInFirstRow(container) {
    const row = container.querySelector(".ant-descriptions-row");
    return row.querySelectorAll(".ant-descriptions-item-label").length;
  }

  it("Site & Installation Details shows two pairs per row", () => {
    const { container } = render(<CustomerSiteDetailsCard customer={{ clientType: "residential", roofType: "rcc" }} onEdit={() => {}} />);
    expect(labelsInFirstRow(container)).toBe(2);
  });

  it("Billing Details shows two pairs per row", () => {
    const { container } = render(<CustomerBillingCard customer={{ billingName: "Sharma Residence" }} onEdit={() => {}} />);
    expect(labelsInFirstRow(container)).toBe(2);
  });
});
