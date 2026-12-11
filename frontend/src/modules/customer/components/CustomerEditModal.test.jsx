import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CustomerEditModal from "./CustomerEditModal";
import useSessionStore from "../../../store/sessionStore";

// Owner, 2026-12-11: "Panel warranty" is hidden — not on the form and never
// sent, so the stored value stays. New optional System / System warranty
// (years) fields, with the end date (commissioning date + years) shown.

vi.mock("../../../services/userDirectoryApi", () => ({
  fetchUserDropdown: vi.fn(async () => ({ data: { data: [{ _id: "admin-1", name: "Vinay" }] } })),
}));

const CUSTOMER = {
  _id: "cust-1",
  companyName: "Gupta Industries",
  ownerId: "admin-1",
  projectManagerId: "admin-1",
  commissioningDate: "2022-03-15T00:00:00.000Z",
  panelWarrantyExpiry: "2045-06-30T00:00:00.000Z",
  netMeteringStatus: "not_applied",
  subsidyClaimStatus: "not_applicable",
};

function renderModal(customer, onSubmit = vi.fn()) {
  render(<CustomerEditModal open customer={customer} onCancel={() => {}} onSubmit={onSubmit} isSubmitting={false} />);
  return onSubmit;
}

beforeEach(() => {
  useSessionStore.setState({ user: { _id: "admin-1", role: "admin", permissions: {} } });
});

describe("CustomerEditModal — system warranty, panel warranty hidden", () => {
  it("does not show the panel warranty and never sends it", async () => {
    const onSubmit = renderModal(CUSTOMER);
    const user = userEvent.setup();

    expect(await screen.findByLabelText("Company Name")).toHaveValue("Gupta Industries");
    expect(screen.queryByText(/Panel Warranty/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "OK" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const payload = onSubmit.mock.calls[0][0];
    expect(payload).not.toHaveProperty("panelWarrantyExpiry");
    // Untouched new fields are not sent either, so nothing is written for them.
    expect(payload.systemDescription).toBeUndefined();
    expect(payload.systemWarrantyYears).toBeUndefined();
  });

  it("shows the warranty end once the years are filled in, and sends the new fields", async () => {
    const onSubmit = renderModal(CUSTOMER);
    const user = userEvent.setup();

    expect(await screen.findByTestId("system-warranty-end")).toHaveTextContent("Fill both to see when the warranty ends");
    await user.type(screen.getByLabelText("System"), "10 kW on-grid");
    await user.type(screen.getByLabelText("System Warranty (years)"), "5");
    await waitFor(() => expect(screen.getByTestId("system-warranty-end")).toHaveTextContent("Warranty ends on 15 Mar 2027"));

    await user.click(screen.getByRole("button", { name: "OK" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ systemDescription: "10 kW on-grid", systemWarrantyYears: 5 });
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty("panelWarrantyExpiry");
  });
});

// Owner walk-through (11 Dec 2026): Commissioning Date read "10 Dec 2026" but
// the two warranty dates beside it read "2031-12-10", and typing a date the
// way the box above shows it was silently dropped.
describe("CustomerEditModal — warranty dates read like the other dates", () => {
  it("shows inverter and workmanship warranty dates as DD MMM YYYY", async () => {
    renderModal({
      ...CUSTOMER,
      inverterWarrantyExpiry: "2031-12-10T00:00:00.000Z",
      workmanshipWarrantyExpiry: "2031-12-10T00:00:00.000Z",
    });

    expect(await screen.findByLabelText("Commissioning Date")).toHaveValue("15 Mar 2022");
    expect(screen.getByLabelText("Inverter Warranty Expiry")).toHaveValue("10 Dec 2031");
    expect(screen.getByLabelText("Workmanship Warranty Expiry")).toHaveValue("10 Dec 2031");
  });
});
