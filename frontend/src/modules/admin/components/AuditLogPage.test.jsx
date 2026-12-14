import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { App } from "antd";
import AuditLogPage from "./AuditLogPage";
import useSessionStore from "../../../store/sessionStore";
import * as adminApi from "../api/adminApi";

// Audit log (14 Dec 2026): who created / edited / deleted / restored what.
// The admin ROLE only.

vi.mock("../api/adminApi", () => ({ listAuditLog: vi.fn() }));
vi.mock("../../../services/userDirectoryApi", () => ({
  fetchUserDropdown: vi.fn().mockResolvedValue({ data: { data: [{ _id: "u-1", name: "Manager Mohan", role: "manager" }] } }),
}));

const ROWS = [
  {
    _id: "a-1",
    createdAt: "2026-12-10T11:40:00.000Z",
    actorId: "u-1",
    actorName: "Manager Mohan",
    actorRole: "manager",
    action: "updated",
    entityType: "lead",
    entityId: "l-1",
    entityLabel: "Ravi Kumar (Ravi Traders)",
    changes: [
      { field: "name", before: "Ravi Kumar", after: "Ravi K" },
      { field: "passwordHash" },
    ],
  },
  {
    _id: "a-2",
    createdAt: "2026-12-10T11:41:00.000Z",
    actorId: "u-2",
    actorName: "Admin Asha",
    actorRole: "admin",
    action: "bulk_deleted",
    entityType: "customer",
    entityId: "c-1",
    entityLabel: "Sun Mills",
  },
];

function page(items = ROWS, total = items.length, pageNumber = 1) {
  return { data: { data: { items, total, page: pageNumber, limit: 25 } } };
}

function asRole(role) {
  useSessionStore.setState({ user: { _id: "me", role, name: "Me", permissions: {} }, isAuthenticated: true, isLoading: false });
}

function renderPage() {
  return render(
    <App>
      <MemoryRouter initialEntries={["/admin/audit-log"]}>
        <AuditLogPage />
      </MemoryRouter>
    </App>
  );
}

const realMatchMedia = window.matchMedia;

beforeEach(() => {
  vi.clearAllMocks();
  adminApi.listAuditLog.mockResolvedValue(page());
});

afterEach(() => {
  window.matchMedia = realMatchMedia;
});

describe("AuditLogPage", () => {
  it("a non-admin sees Not authorized and nothing is fetched", async () => {
    asRole("manager");
    renderPage();

    expect(await screen.findByText("Not authorized")).toBeInTheDocument();
    expect(adminApi.listAuditLog).not.toHaveBeenCalled();
  });

  it("shows when, who, action, what and the changes", async () => {
    asRole("admin");
    renderPage();

    const row = (await screen.findByText("Ravi Kumar (Ravi Traders)")).closest("tr");
    expect(within(row).getByText("Manager Mohan")).toBeInTheDocument();
    expect(within(row).getByText(/manager/i, { selector: ".audit-actor-role" })).toBeInTheDocument();
    expect(within(row).getByText("Edited")).toBeInTheDocument();
    expect(within(row).getByText("Lead")).toBeInTheDocument();
    expect(within(row).getByText(/2026/)).toBeInTheDocument();
    expect(within(row).getByText(/Name/)).toHaveTextContent("Name: Ravi Kumar → Ravi K");
    expect(within(row).getByText(/Password hash changed/)).toBeInTheDocument();

    const bulk = screen.getByText("Sun Mills").closest("tr");
    expect(within(bulk).getByText("Bulk deleted")).toBeInTheDocument();
    expect(within(bulk).getByText("Customer")).toBeInTheDocument();
  });

  it("asks for the first page with no filters", async () => {
    asRole("admin");
    renderPage();

    await screen.findByText("Sun Mills");
    expect(adminApi.listAuditLog).toHaveBeenCalledWith(expect.objectContaining({ page: 1, limit: 25 }));
    expect(adminApi.listAuditLog.mock.calls[0][0].entityType).toBeUndefined();
  });

  it("filtering by record type and action refetches from page 1", async () => {
    asRole("admin");
    renderPage();
    await screen.findByText("Sun Mills");

    await userEvent.click(screen.getByRole("combobox", { name: "Record type" }));
    await userEvent.click(await screen.findByTitle("Payments"));
    await waitFor(() =>
      expect(adminApi.listAuditLog).toHaveBeenLastCalledWith(expect.objectContaining({ entityType: "payment", page: 1 }))
    );

    await userEvent.click(screen.getByRole("combobox", { name: "Action" }));
    await userEvent.click(await screen.findByTitle("Deleted"));
    await waitFor(() =>
      expect(adminApi.listAuditLog).toHaveBeenLastCalledWith(
        expect.objectContaining({ entityType: "payment", action: "deleted", page: 1 })
      )
    );
  });

  it("moves through pages", async () => {
    asRole("admin");
    adminApi.listAuditLog.mockResolvedValue(page(ROWS, 60));
    renderPage();
    await screen.findByText("Sun Mills");

    await userEvent.click(screen.getByTitle("2"));
    await waitFor(() => expect(adminApi.listAuditLog).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 })));
  });

  it("an empty log says so", async () => {
    asRole("admin");
    adminApi.listAuditLog.mockResolvedValue(page([], 0));
    renderPage();

    expect(await screen.findByText("No activity found")).toBeInTheDocument();
  });

  it("a failed load shows an error with Try again", async () => {
    asRole("admin");
    adminApi.listAuditLog.mockRejectedValueOnce({ response: { data: { message: "Boom" } } });
    renderPage();

    expect(await screen.findByText("Boom")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Try again/ }));
    expect(await screen.findByText("Sun Mills")).toBeInTheDocument();
  });

  it("on a phone the table becomes a list of cards", async () => {
    window.matchMedia = (query) => ({
      matches: query.includes("max-width: 767px"),
      media: query,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    asRole("admin");
    renderPage();

    const card = (await screen.findByText("Ravi Kumar (Ravi Traders)")).closest("li");
    expect(card).not.toBeNull();
    expect(within(card).getByText("Manager Mohan")).toBeInTheDocument();
    expect(within(card).getByText("Edited")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
