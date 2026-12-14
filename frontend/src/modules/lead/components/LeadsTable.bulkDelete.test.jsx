import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import LeadsTable from "./LeadsTable";
import useSessionStore from "../../../store/sessionStore";

// Lead protection (14 Dec 2026): the bulk Delete is the admin's alone, at
// most 20 at a time, and only after typing the number being deleted.

function makeLeads(count) {
  return Array.from({ length: count }, (_, index) => ({
    _id: `lead-${index + 1}`,
    name: `Lead ${index + 1}`,
    companyName: `Company ${index + 1}`,
    status: "new",
    ownerId: "user-1",
    createdAt: "2026-12-01T00:00:00.000Z",
  }));
}

function renderTable(props = {}) {
  const leads = props.leads || makeLeads(3);
  const handlers = { onBulkDelete: vi.fn(), onSelectionChange: vi.fn(), onBulkAssignOwner: vi.fn() };
  render(
    <MemoryRouter>
      <LeadsTable
        leads={leads}
        isLoading={false}
        users={[{ _id: "user-1", name: "Sam Sales" }]}
        canEdit
        canReassignOwner
        canBulkDelete
        onRequestStatusChange={vi.fn()}
        onToggleHot={vi.fn()}
        onAssignOwner={vi.fn()}
        onRescheduleFollowUp={vi.fn()}
        onLogCall={vi.fn()}
        selectedRowKeys={["lead-1", "lead-2"]}
        isBulkActing={false}
        {...handlers}
        {...props}
      />
    </MemoryRouter>
  );
  return handlers;
}

describe("LeadsTable — bulk delete", () => {
  beforeEach(() => {
    useSessionStore.setState({ user: { _id: "admin-1", role: "admin", permissions: {} }, isAuthenticated: true, isLoading: false });
  });

  it("is not offered when the caller may not bulk delete (not the admin)", () => {
    renderTable({ canBulkDelete: false });

    expect(screen.getByText("2 selected")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Delete/ })).not.toBeInTheDocument();
  });

  it("asks for the number to be typed, and only deletes once it matches", async () => {
    const { onBulkDelete } = renderTable();

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Delete 2 leads?")).toBeInTheDocument();
    const confirmButton = within(dialog).getByRole("button", { name: "Delete" });
    expect(confirmButton).toBeDisabled();

    const input = within(dialog).getByLabelText(/Type 2 to confirm/);
    await userEvent.type(input, "3");
    expect(confirmButton).toBeDisabled();

    await userEvent.clear(input);
    await userEvent.type(input, "2");
    expect(confirmButton).toBeEnabled();

    await userEvent.click(confirmButton);
    expect(onBulkDelete).toHaveBeenCalledTimes(1);
  });

  it("cancelling the modal deletes nothing", async () => {
    const { onBulkDelete } = renderTable();

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(onBulkDelete).not.toHaveBeenCalled();
  });

  it("with more than 20 selected the Delete button is disabled and says why", async () => {
    // The bar only reads selectedRowKeys; three rows keep jsdom quick.
    renderTable({ selectedRowKeys: makeLeads(21).map((lead) => lead._id) });

    const button = screen.getByRole("button", { name: "Select up to 20 leads to delete" });
    expect(button).toBeDisabled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("exactly 20 selected is allowed", () => {
    renderTable({ selectedRowKeys: makeLeads(20).map((lead) => lead._id) });

    expect(screen.getByRole("button", { name: "Delete" })).toBeEnabled();
  });
});
