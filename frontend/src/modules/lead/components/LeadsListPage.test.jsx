import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { App } from "antd";
import LeadsListPage from "./LeadsListPage";
import useSessionStore from "../../../store/sessionStore";
import * as leadApi from "../api/leadApi";

vi.mock("../api/leadApi", () => ({
  listLeads: vi.fn(),
  createLead: vi.fn(),
  updateLead: vi.fn(),
  deleteLead: vi.fn(),
  bulkDeleteLeads: vi.fn(),
  listDeletedLeads: vi.fn(),
  restoreLead: vi.fn(),
  changeLeadStatus: vi.fn(),
  toggleHotFlag: vi.fn(),
  logLeadCall: vi.fn(),
  getLeadCallHistory: vi.fn(),
  convertLeadToCustomer: vi.fn(),
  importLeads: vi.fn(),
  exportLeads: vi.fn(),
  getLeadSources: vi.fn(),
}));

vi.mock("../../../services/userDirectoryApi", () => ({
  fetchUserDropdown: vi.fn(),
}));

const { fetchUserDropdown } = await import("../../../services/userDirectoryApi");

const SAMPLE_LEADS = [
  {
    _id: "lead-1",
    name: "Jane Doe",
    companyName: "Acme Corp",
    status: "new",
    source: "Website",
    ownerId: "user-1",
    followUpDate: null,
    budget: 5000,
    isHot: false,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

function renderLeadsListPage() {
  return render(
    <MemoryRouter initialEntries={["/leads"]}>
      <LeadsListPage view="table" />
    </MemoryRouter>
  );
}

describe("LeadsListPage — Table view", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    leadApi.listLeads.mockResolvedValue({ data: { data: SAMPLE_LEADS } });
    leadApi.getLeadSources.mockResolvedValue({ data: { data: [] } });
    fetchUserDropdown.mockResolvedValue({
      data: { data: [{ _id: "user-1", name: "Sam Sales", role: "sales_associate" }] },
    });
    useSessionStore.setState({
      user: { _id: "admin-1", role: "admin", permissions: {} },
      isAuthenticated: true,
      isLoading: false,
    });
  });

  it("renders the fetched leads", async () => {
    renderLeadsListPage();

    expect(await screen.findByText("Jane Doe")).toBeInTheDocument();
    expect(screen.getByText("Acme Corp")).toBeInTheDocument();
    expect(leadApi.listLeads).toHaveBeenCalledWith({ search: "", owner: "", followUp: "", clientType: "" });
  });

  it("re-fetches with the search term when searching", async () => {
    renderLeadsListPage();
    await screen.findByText("Jane Doe");

    const searchInput = screen.getByPlaceholderText("Search name, company, email, phone");
    await userEvent.type(searchInput, "Acme{Enter}");

    await waitFor(() => {
      expect(leadApi.listLeads).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: "Acme" })
      );
    });
  });

  it("re-fetches with the follow-up filter when changed", async () => {
    renderLeadsListPage();
    await screen.findByText("Jane Doe");

    // The follow-up Select is the one currently showing "All".
    const followUpSelect = screen.getAllByText("All")[0];
    await userEvent.click(followUpSelect);
    await userEvent.click(await screen.findByTitle("Overdue"));

    await waitFor(() => {
      expect(leadApi.listLeads).toHaveBeenLastCalledWith(
        expect.objectContaining({ followUp: "overdue" })
      );
    });
  });

  it("changes status via the inline dropdown for a plain transition", async () => {
    leadApi.changeLeadStatus.mockResolvedValue({});
    renderLeadsListPage();

    const row = (await screen.findByText("Jane Doe")).closest("tr");
    const statusSelect = within(row).getByTitle("New");
    await userEvent.click(statusSelect);
    await userEvent.click(await screen.findByTitle("Contacted"));

    await waitFor(() => {
      expect(leadApi.changeLeadStatus).toHaveBeenCalledWith("lead-1", { status: "contacted" });
    });
  });

  it("prompts for a reason before calling the endpoint when moving to Lost", async () => {
    renderLeadsListPage();

    const row = (await screen.findByText("Jane Doe")).closest("tr");
    const statusSelect = within(row).getByTitle("New");
    await userEvent.click(statusSelect);
    await userEvent.click(await screen.findByTitle("Not eligible"));

    expect(await screen.findByText('Mark "Jane Doe" as Not eligible')).toBeInTheDocument();
    expect(leadApi.changeLeadStatus).not.toHaveBeenCalled();
  });

  it("selecting Export Leads from the combined menu triggers the same export call as before", async () => {
    leadApi.exportLeads.mockResolvedValue({ data: new Blob() });
    renderLeadsListPage();
    await screen.findByText("Jane Doe");

    await userEvent.click(screen.getByRole("button", { name: /Import\/Export/ }));
    await userEvent.click(await screen.findByText("Export Leads"));

    await waitFor(() => {
      expect(leadApi.exportLeads).toHaveBeenCalled();
    });
  });

  it("selecting Import Leads from the combined menu opens the same Import wizard as before", async () => {
    renderLeadsListPage();
    await screen.findByText("Jane Doe");

    await userEvent.click(screen.getByRole("button", { name: /Import\/Export/ }));
    await userEvent.click(await screen.findByText("Import Leads"));

    expect(await screen.findByText("Import Leads", { selector: ".ant-modal-title" })).toBeInTheDocument();
  });
});

describe("LeadsListPage — permission gating (UI convenience only, backend is the real gate)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    leadApi.listLeads.mockResolvedValue({ data: { data: SAMPLE_LEADS } });
    leadApi.getLeadSources.mockResolvedValue({ data: { data: [] } });
    fetchUserDropdown.mockResolvedValue({
      data: { data: [{ _id: "user-1", name: "Sam Sales", role: "sales_associate" }] },
    });
  });

  it("hides New Lead, and hides the Import option from the combined Import/Export menu, for a role with no leads.create grant", async () => {
    useSessionStore.setState({
      user: { _id: "employee-1", role: "employee", permissions: { leads: { view: true } } },
      isAuthenticated: true,
      isLoading: false,
    });

    renderLeadsListPage();
    await screen.findByText("Jane Doe");

    // Ant Design's Button computes its accessible name from the icon's
    // aria-label plus the visible text (e.g. "plus New Lead").
    expect(screen.queryByRole("button", { name: /New Lead/ })).not.toBeInTheDocument();

    // view is granted (but not create), so the combined button still shows,
    // opening to only the Export option — Import is absent from the menu.
    const importExportButton = screen.getByRole("button", { name: /Import\/Export/ });
    expect(importExportButton).toBeInTheDocument();

    await userEvent.click(importExportButton);

    expect(await screen.findByText("Export Leads")).toBeInTheDocument();
    expect(screen.queryByText("Import Leads")).not.toBeInTheDocument();
  });

  it("shows a read-only status tag instead of an editable dropdown for a role with no leads.edit grant", async () => {
    useSessionStore.setState({
      user: { _id: "employee-1", role: "employee", permissions: { leads: { view: true } } },
      isAuthenticated: true,
      isLoading: false,
    });

    renderLeadsListPage();
    const row = (await screen.findByText("Jane Doe")).closest("tr");

    expect(within(row).getByText("New")).toBeInTheDocument();
    expect(within(row).queryByTitle("New")).not.toBeInTheDocument();
  });

  it("shows the full action set for an admin (bypasses all permission checks), including both options in the combined Import/Export menu", async () => {
    useSessionStore.setState({
      user: { _id: "admin-1", role: "admin", permissions: {} },
      isAuthenticated: true,
      isLoading: false,
    });

    renderLeadsListPage();
    await screen.findByText("Jane Doe");

    expect(screen.getByRole("button", { name: /New Lead/ })).toBeInTheDocument();

    const importExportButton = screen.getByRole("button", { name: /Import\/Export/ });
    expect(importExportButton).toBeInTheDocument();

    await userEvent.click(importExportButton);

    expect(await screen.findByText("Export Leads")).toBeInTheDocument();
    expect(screen.getByText("Import Leads")).toBeInTheDocument();
  });
});

// Lead protection (14 Dec 2026): bulk delete is the admin's alone, goes out
// as ONE request to the bulk endpoint (never one DELETE per row), and the
// "Deleted leads" view is linked for the admin only.
describe("LeadsListPage — bulk delete and Deleted leads (admin only)", () => {
  const TWO_LEADS = [
    SAMPLE_LEADS[0],
    { ...SAMPLE_LEADS[0], _id: "lead-2", name: "John Roe", companyName: "Beta Ltd" },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    leadApi.listLeads.mockResolvedValue({ data: { data: TWO_LEADS } });
    leadApi.getLeadSources.mockResolvedValue({ data: { data: [] } });
    leadApi.bulkDeleteLeads.mockResolvedValue({ data: { data: { deletedCount: 2 } } });
    fetchUserDropdown.mockResolvedValue({
      data: { data: [{ _id: "user-1", name: "Sam Sales", role: "sales_associate" }] },
    });
  });

  // Inside <App> so the page's message.success/error work.
  function renderInApp() {
    return render(
      <App>
        <MemoryRouter initialEntries={["/leads"]}>
          <LeadsListPage view="table" />
        </MemoryRouter>
      </App>
    );
  }

  function selectRow(name) {
    const row = screen.getByText(name).closest("tr");
    return userEvent.click(within(row).getByRole("checkbox"));
  }

  it("the admin deletes the selected leads with one bulk request after typing the count", async () => {
    useSessionStore.setState({ user: { _id: "admin-1", role: "admin", permissions: {} }, isAuthenticated: true, isLoading: false });
    renderInApp();
    await screen.findByText("Jane Doe");

    await selectRow("Jane Doe");
    await selectRow("John Roe");
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText(/Type 2 to confirm/), "2");
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(leadApi.bulkDeleteLeads).toHaveBeenCalledTimes(1);
    });
    expect(leadApi.bulkDeleteLeads).toHaveBeenCalledWith(["lead-1", "lead-2"], 2);
    expect(leadApi.deleteLead).not.toHaveBeenCalled();
    await waitFor(() => expect(leadApi.listLeads).toHaveBeenCalledTimes(2));
  });

  it("a manager holding leads.delete gets no bulk Delete and no Deleted leads link", async () => {
    useSessionStore.setState({
      user: {
        _id: "manager-1",
        role: "manager",
        permissions: { leads: { view: true, create: true, edit: true, delete: true } },
      },
      isAuthenticated: true,
      isLoading: false,
    });
    renderLeadsListPage();
    await screen.findByText("Jane Doe");

    await selectRow("Jane Doe");

    expect(screen.getByText("1 selected")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Delete/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Deleted leads/ })).not.toBeInTheDocument();
  });

  it("the admin sees a Deleted leads link to /leads/deleted", async () => {
    useSessionStore.setState({ user: { _id: "admin-1", role: "admin", permissions: {} }, isAuthenticated: true, isLoading: false });
    renderLeadsListPage();
    await screen.findByText("Jane Doe");

    expect(screen.getByRole("link", { name: /Deleted leads/ })).toHaveAttribute("href", "/leads/deleted");
  });
});
