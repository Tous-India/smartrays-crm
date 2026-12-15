import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "antd";
import CustomerContractsSection from "./CustomerContractsSection";
import useSessionStore from "../../../store/sessionStore";
import * as customerApi from "../api/customerApi";

// Owner, 15 Dec 2026 — the Add Contract popup asks for a plant type and an
// optional note. It used to ask for a "Label" like "Website" or "Social
// Media Mgmt". Contracts saved with a label keep showing it.

vi.mock("../api/customerApi", () => ({ createContract: vi.fn(), updateContract: vi.fn(), deleteContract: vi.fn() }));

const OLD = { _id: "c-old", type: "onetime", amount: 500000, label: "25 kW rooftop solar" };
const NEW = { _id: "c-new", type: "yearly", amount: 9000, plantType: "commercial", label: "Two sheds" };

function renderSection(contracts = [OLD, NEW]) {
  return render(
    <App>
      <CustomerContractsSection customerId="cust-1" contracts={contracts} canEdit onChanged={vi.fn()} />
    </App>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  useSessionStore.setState({ user: { _id: "admin-1", role: "admin", permissions: {} } });
});

describe("Customer contracts — plant type and note", () => {
  it("shows an older contract's label, and a newer one's plant type with its note", () => {
    renderSection();
    expect(screen.getByText("25 kW rooftop solar")).toBeInTheDocument();
    const row = screen.getByText("Commercial").closest("li");
    expect(within(row).getByText("Two sheds")).toBeInTheDocument();
  });

  it("adds a contract with a plant type and a note, with no agency wording", async () => {
    customerApi.createContract.mockResolvedValue({});
    renderSection([]);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /Add Contract/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryByLabelText("Label")).not.toBeInTheDocument();
    expect(within(dialog).queryByPlaceholderText(/website|social media/i)).not.toBeInTheDocument();

    await user.click(within(dialog).getByLabelText("Type"));
    await user.click(await screen.findByTitle("One-time"));
    await user.click(within(dialog).getByLabelText("Plant type"));
    for (const name of ["Residential", "Commercial", "Industrial", "Other"]) expect(await screen.findByTitle(name)).toBeInTheDocument();
    await user.click(screen.getByTitle("Residential"));
    await user.type(within(dialog).getByLabelText("Note"), "Includes battery");
    await user.click(within(dialog).getByRole("button", { name: "OK" }));

    await waitFor(() =>
      expect(customerApi.createContract).toHaveBeenCalledWith(
        "cust-1",
        expect.objectContaining({ type: "onetime", plantType: "residential", label: "Includes battery" })
      )
    );
  });

  it("opens an older contract with its label as the note, and Add afterwards starts empty", async () => {
    customerApi.updateContract.mockResolvedValue({});
    renderSection([OLD]);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Edit contract" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("Note")).toHaveValue("25 kW rooftop solar");
    await user.click(within(dialog).getByRole("button", { name: "OK" }));
    await waitFor(() => expect(customerApi.updateContract).toHaveBeenCalledTimes(1));
    expect(customerApi.updateContract.mock.calls[0][2].label).toBe("25 kW rooftop solar");

    await user.click(screen.getByRole("button", { name: /Add Contract/ }));
    await waitFor(() => expect(screen.getByLabelText("Note")).toHaveValue(""));
  });
});
