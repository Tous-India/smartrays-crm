import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { App } from "antd";
import DeletedItemsPage from "./DeletedItemsPage";
import useSessionStore from "../../../store/sessionStore";
import * as adminApi from "../api/adminApi";

// Deleted items (14 Dec 2026): one admin page for deleted leads, customers,
// payments and users, each with Restore. Replaces the leads-only page.

vi.mock("../api/adminApi", () => ({
  listDeletedLeads: vi.fn(),
  restoreLead: vi.fn(),
  listDeletedCustomers: vi.fn(),
  restoreCustomer: vi.fn(),
  listDeletedProjects: vi.fn(),
  restoreProject: vi.fn(),
  listDeletedPayments: vi.fn(),
  restorePayment: vi.fn(),
  listDeletedUsers: vi.fn(),
  restoreUser: vi.fn(),
}));

const BY = { _id: "admin-1", name: "Admin Asha" };
const ok = (data) => ({ data: { data } });

function asRole(role) {
  useSessionStore.setState({ user: { _id: "me", role, permissions: { leads: { view: true, delete: true } } }, isAuthenticated: true, isLoading: false });
}

function renderPage(path = "/admin/deleted") {
  return render(
    <App>
      <MemoryRouter initialEntries={[path]}>
        <DeletedItemsPage />
      </MemoryRouter>
    </App>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  adminApi.listDeletedLeads.mockResolvedValue(
    ok([{ _id: "lead-9", name: "Gone Lead", companyName: "Gone Co", deletedAt: "2026-12-10T11:40:00.000Z", deletedBy: BY }])
  );
  adminApi.listDeletedCustomers.mockResolvedValue(
    ok([{ _id: "cust-1", companyName: "Sun Mills", deletedAt: "2026-12-11T10:00:00.000Z", deletedBy: BY }])
  );
  adminApi.listDeletedProjects.mockResolvedValue(
    ok([
      { _id: "proj-1", name: "Mill roof", customerId: { _id: "cust-1", companyName: "Sun Mills" }, deletedAt: "2026-12-15T10:00:00.000Z", deletedBy: BY },
      { _id: "proj-2", name: "Test roof", customerId: null, deletedAt: "2026-12-15T10:00:00.000Z", deletedBy: null, deleteReason: "cleanup by owner request 15 Dec" },
    ])
  );
  adminApi.listDeletedPayments.mockResolvedValue(
    ok([
      {
        _id: "pay-1",
        amount: 25000,
        date: "2026-12-01T00:00:00.000Z",
        customerId: { _id: "cust-2", companyName: "Pay Co" },
        deletionReason: "Entered twice",
        deletedAt: "2026-12-12T10:00:00.000Z",
        deletedBy: BY,
      },
    ])
  );
  adminApi.listDeletedUsers.mockResolvedValue(
    ok([{ _id: "user-1", name: "Old Olga", email: "olga@example.test", role: "employee", deletedAt: "2026-12-13T10:00:00.000Z", deletedBy: BY }])
  );
  for (const fn of ["restoreLead", "restoreCustomer", "restoreProject", "restorePayment", "restoreUser"]) {
    adminApi[fn].mockResolvedValue(ok({}));
  }
});

describe("DeletedItemsPage", () => {
  it("a non-admin sees Not authorized and nothing is fetched", async () => {
    asRole("manager");
    renderPage();

    expect(await screen.findByText("Not authorized")).toBeInTheDocument();
    for (const fn of ["listDeletedLeads", "listDeletedCustomers", "listDeletedPayments", "listDeletedUsers"]) {
      expect(adminApi[fn]).not.toHaveBeenCalled();
    }
  });

  it("opens on Leads: name, company, when and who deleted it", async () => {
    asRole("admin");
    renderPage();

    const row = (await screen.findByText("Gone Lead")).closest("tr");
    expect(within(row).getByText("Gone Co")).toBeInTheDocument();
    expect(within(row).getByText("Admin Asha")).toBeInTheDocument();
    expect(within(row).getByText(/2026/)).toBeInTheDocument();
    expect(adminApi.listDeletedCustomers).not.toHaveBeenCalled();
  });

  it("Restore asks first, then restores and refetches", async () => {
    asRole("admin");
    renderPage();
    const row = (await screen.findByText("Gone Lead")).closest("tr");

    await userEvent.click(within(row).getByRole("button", { name: /Restore/ }));
    expect(adminApi.restoreLead).not.toHaveBeenCalled();

    const popover = await screen.findByRole("tooltip");
    await userEvent.click(within(popover).getByRole("button", { name: /Restore/ }));

    await waitFor(() => expect(adminApi.restoreLead).toHaveBeenCalledWith("lead-9"));
    await waitFor(() => expect(adminApi.listDeletedLeads).toHaveBeenCalledTimes(2));
  });

  it("the Payments tab lists deleted payments with amount, customer and reason, and restores them", async () => {
    asRole("admin");
    renderPage();
    await screen.findByText("Gone Lead");

    await userEvent.click(screen.getByRole("tab", { name: /Payments/ }));
    const row = (await screen.findByText("Pay Co", { exact: false })).closest("tr");
    expect(within(row).getByText(/25,000/)).toBeInTheDocument();
    expect(within(row).getByText("Entered twice")).toBeInTheDocument();

    await userEvent.click(within(row).getByRole("button", { name: /Restore/ }));
    const popover = await screen.findByRole("tooltip");
    await userEvent.click(within(popover).getByRole("button", { name: /Restore/ }));
    await waitFor(() => expect(adminApi.restorePayment).toHaveBeenCalledWith("pay-1"));
  });

  it("?type=customer opens the Customers tab", async () => {
    asRole("admin");
    renderPage("/admin/deleted?type=customer");

    const row = (await screen.findByText("Sun Mills")).closest("tr");
    expect(within(row).getByText("Admin Asha")).toBeInTheDocument();

    await userEvent.click(within(row).getByRole("button", { name: /Restore/ }));
    const popover = await screen.findByRole("tooltip");
    await userEvent.click(within(popover).getByRole("button", { name: /Restore/ }));
    await waitFor(() => expect(adminApi.restoreCustomer).toHaveBeenCalledWith("cust-1"));
  });

  it("the Projects tab names the customer and who or what deleted it, and restores", async () => {
    asRole("admin");
    renderPage("/admin/deleted?type=project");

    const row = (await screen.findByText("Mill roof")).closest("tr");
    expect(within(row).getByText("Sun Mills")).toBeInTheDocument();
    expect(within(row).getByText("Admin Asha")).toBeInTheDocument();
    const cleaned = screen.getByText("Test roof").closest("tr");
    expect(within(cleaned).getByText("cleanup by owner request 15 Dec")).toBeInTheDocument();

    await userEvent.click(within(row).getByRole("button", { name: /Restore/ }));
    const popover = await screen.findByRole("tooltip");
    await userEvent.click(within(popover).getByRole("button", { name: /Restore/ }));
    await waitFor(() => expect(adminApi.restoreProject).toHaveBeenCalledWith("proj-1"));
  });

  it("the Users tab shows the person's name and email, and restores them", async () => {
    asRole("admin");
    renderPage("/admin/deleted?type=user");

    const row = (await screen.findByText("Old Olga")).closest("tr");
    expect(within(row).getByText("olga@example.test")).toBeInTheDocument();

    await userEvent.click(within(row).getByRole("button", { name: /Restore/ }));
    const popover = await screen.findByRole("tooltip");
    await userEvent.click(within(popover).getByRole("button", { name: /Restore/ }));
    await waitFor(() => expect(adminApi.restoreUser).toHaveBeenCalledWith("user-1"));
  });

  it("an empty tab says nothing has been deleted", async () => {
    asRole("admin");
    adminApi.listDeletedLeads.mockResolvedValue(ok([]));
    renderPage();

    expect(await screen.findByText("No deleted leads")).toBeInTheDocument();
  });
});
