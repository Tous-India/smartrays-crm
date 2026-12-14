import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { App } from "antd";
import DeletedLeadsPage from "./DeletedLeadsPage";
import useSessionStore from "../../../store/sessionStore";
import * as leadApi from "../api/leadApi";

vi.mock("../api/leadApi", () => ({
  listDeletedLeads: vi.fn(),
  restoreLead: vi.fn(),
}));

const DELETED = [
  {
    _id: "lead-9",
    name: "Gone Lead",
    companyName: "Gone Co",
    isDeleted: true,
    deletedAt: "2026-12-10T11:40:00.000Z",
    deletedBy: { _id: "admin-1", name: "Admin Asha" },
  },
];

function renderPage() {
  return render(
    <App>
      <MemoryRouter initialEntries={["/leads/deleted"]}>
        <DeletedLeadsPage />
      </MemoryRouter>
    </App>
  );
}

describe("DeletedLeadsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    leadApi.listDeletedLeads.mockResolvedValue({ data: { data: DELETED } });
    leadApi.restoreLead.mockResolvedValue({ data: { data: {} } });
  });

  it("lists deleted leads for the admin: name, company, when, and who deleted it", async () => {
    useSessionStore.setState({ user: { _id: "admin-1", role: "admin", permissions: {} }, isAuthenticated: true, isLoading: false });
    renderPage();

    const row = (await screen.findByText("Gone Lead")).closest("tr");
    expect(within(row).getByText("Gone Co")).toBeInTheDocument();
    expect(within(row).getByText("Admin Asha")).toBeInTheDocument();
    expect(within(row).getByText(/2026/)).toBeInTheDocument();
  });

  it("Restore asks first, then restores and refetches", async () => {
    useSessionStore.setState({ user: { _id: "admin-1", role: "admin", permissions: {} }, isAuthenticated: true, isLoading: false });
    renderPage();
    const row = (await screen.findByText("Gone Lead")).closest("tr");

    await userEvent.click(within(row).getByRole("button", { name: /Restore/ }));
    expect(leadApi.restoreLead).not.toHaveBeenCalled();

    const popover = await screen.findByRole("tooltip");
    await userEvent.click(within(popover).getByRole("button", { name: /Restore/ }));

    await waitFor(() => expect(leadApi.restoreLead).toHaveBeenCalledWith("lead-9"));
    await waitFor(() => expect(leadApi.listDeletedLeads).toHaveBeenCalledTimes(2));
  });

  it("a non-admin never sees it and nothing is fetched", async () => {
    useSessionStore.setState({
      user: { _id: "manager-1", role: "manager", permissions: { leads: { view: true, delete: true } } },
      isAuthenticated: true,
      isLoading: false,
    });
    renderPage();

    expect(await screen.findByText("Not authorized")).toBeInTheDocument();
    expect(screen.queryByText("Gone Lead")).not.toBeInTheDocument();
    expect(leadApi.listDeletedLeads).not.toHaveBeenCalled();
  });
});
