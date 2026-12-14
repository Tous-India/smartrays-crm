import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import CustomersTable from "./CustomersTable";
import CustomersListPage from "./CustomersListPage";
import useSessionStore from "../../../store/sessionStore";
import * as customerApi from "../api/customerApi";

/**
 * Bulk delete guard rails (14 Dec 2026, after every lead on production was
 * bulk-deleted from the web UI on 10 Dec): the Delete button is admin-only,
 * disabled above 20 selected, and opens a modal where the admin must type the
 * number of customers before Delete is enabled. The backend enforces the same
 * rules (customer.service.js#assertBulkDeleteAllowed).
 */

vi.mock("antd", async (importOriginal) => {
  const actual = await importOriginal();
  const mockMessage = { success: vi.fn(), error: vi.fn() };
  actual.App.useApp = () => ({ message: mockMessage });
  return { ...actual, message: mockMessage };
});

vi.mock("../api/customerApi", () => ({
  listCustomers: vi.fn(),
  createCustomer: vi.fn(),
  updateCustomer: vi.fn(),
  bulkUpdateCustomers: vi.fn(),
  createContact: vi.fn(),
  listContracts: vi.fn(),
  createContract: vi.fn(),
}));

vi.mock("../../../services/userDirectoryApi", () => ({
  fetchUserDropdown: vi.fn(),
}));

const { fetchUserDropdown } = await import("../../../services/userDirectoryApi");

function makeCustomers(count) {
  return Array.from({ length: count }, (_, index) => ({
    _id: `cust-${index + 1}`,
    companyName: `Company ${index + 1}`,
    ownerId: "user-1",
    signedUpAt: "2026-01-01T00:00:00.000Z",
    customerStatus: "active",
    primaryContact: null,
  }));
}

function signInAs(role, permissions = {}) {
  useSessionStore.setState({
    user: { _id: `${role}-1`, role, permissions },
    isAuthenticated: true,
    isLoading: false,
  });
}

function renderTable({ selected, onBulkAction = vi.fn() }) {
  const customers = makeCustomers(Math.max(selected, 2));
  render(
    <MemoryRouter>
      <CustomersTable
        customers={customers}
        isLoading={false}
        users={[]}
        selectedRowKeys={customers.slice(0, selected).map((customer) => customer._id)}
        onSelectionChange={vi.fn()}
        onBulkAction={onBulkAction}
        isBulkActing={false}
        onChanged={vi.fn()}
      />
    </MemoryRouter>
  );
  return { onBulkAction };
}

describe("CustomersTable — bulk Delete", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("is not shown to a non-admin, even one whose permissions grant customers.delete", () => {
    signInAs("sales_associate", { customers: { view: true, edit: true, delete: true } });

    renderTable({ selected: 2 });

    expect(screen.getByRole("button", { name: "Mark Inactive" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Delete/ })).not.toBeInTheDocument();
  });

  it("is disabled for an admin with more than 20 selected, with the reason shown", () => {
    signInAs("admin");

    renderTable({ selected: 21 });

    expect(screen.getByRole("button", { name: /Delete/ })).toBeDisabled();
    expect(screen.getByText("Select up to 20 customers to delete")).toBeInTheDocument();
  });

  it("opens a modal where Delete stays disabled until the admin types the exact count", async () => {
    signInAs("admin");
    const { onBulkAction } = renderTable({ selected: 2 });

    await userEvent.click(screen.getByRole("button", { name: /Delete/ }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Delete 2 customers\?/)).toBeInTheDocument();
    const confirm = within(dialog).getByRole("button", { name: /Delete 2 customers/ });
    expect(confirm).toBeDisabled();

    const input = within(dialog).getByLabelText(/Type 2 to confirm/);
    await userEvent.type(input, "1");
    expect(confirm).toBeDisabled();

    await userEvent.clear(input);
    await userEvent.type(input, "2");
    expect(confirm).toBeEnabled();

    await userEvent.click(confirm);
    expect(onBulkAction).toHaveBeenCalledWith("delete", { confirmCount: 2 });
  });
});

describe("CustomersListPage — bulk Delete sends confirmCount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    customerApi.listCustomers.mockResolvedValue({ data: { data: makeCustomers(2) } });
    customerApi.listContracts.mockResolvedValue({ data: { data: [] } });
    customerApi.bulkUpdateCustomers.mockResolvedValue({ data: { data: [] } });
    fetchUserDropdown.mockResolvedValue({ data: { data: [] } });
    signInAs("admin");
  });

  it("posts the selected ids with the typed count", async () => {
    render(
      <MemoryRouter initialEntries={["/customers"]}>
        <CustomersListPage />
      </MemoryRouter>
    );
    await screen.findByText("Company 1");

    await userEvent.click(screen.getAllByRole("checkbox")[1]);
    await userEvent.click(await screen.findByRole("button", { name: /Delete/ }));

    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText(/Type 1 to confirm/), "1");
    await userEvent.click(within(dialog).getByRole("button", { name: /Delete 1 customer/ }));

    await waitFor(() => {
      expect(customerApi.bulkUpdateCustomers).toHaveBeenCalledWith({
        ids: ["cust-1"],
        action: "delete",
        confirmCount: 1,
      });
    });
  });
});
