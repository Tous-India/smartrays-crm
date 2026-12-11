import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import dayjs from "dayjs";
import LeadDetailReportPage from "./LeadDetailReportPage";
import { buildLeadReportFilters } from "../utils/leadReportFilters";
import useSessionStore from "../../../store/sessionStore";
import { getLeadDetailReport } from "../api/leadDetailReportApi";
import { generateReport } from "../../../services/reportApi";

vi.mock("antd", async (importOriginal) => {
  const actual = await importOriginal();
  const mockMessage = { success: vi.fn(), error: vi.fn(), warning: vi.fn() };
  actual.App.useApp = () => ({ message: mockMessage });
  return { ...actual, message: mockMessage };
});
vi.mock("../api/leadDetailReportApi", () => ({ getLeadDetailReport: vi.fn() }));
vi.mock("../../lead/api/leadApi", () => ({ getLeadSources: vi.fn(async () => ({ data: { data: [{ name: "Website" }, { name: "Referral" }] } })) }));
vi.mock("../../../services/userDirectoryApi", () => ({ fetchUserDropdown: vi.fn(async () => ({ data: { data: [{ _id: "u1", name: "Asha" }] } })) }));
vi.mock("../../../services/reportApi", () => ({ generateReport: vi.fn(async () => ({ data: new Blob(["x"]) })), triggerBlobDownload: vi.fn() }));

const MANAGER = { _id: "m1", name: "Sandeep", role: "manager", permissions: { leads: { view: true } } };

const REPORT = {
  filters: {},
  total: 2,
  truncated: false,
  byStatus: [
    { status: "new", label: "New", count: 0 },
    { status: "contacted", label: "Contacted", count: 0 },
    { status: "qualified", label: "Qualified", count: 1 },
    { status: "proposal_sent", label: "Proposal Sent", count: 0 },
    { status: "negotiation", label: "Negotiation", count: 0 },
    { status: "won", label: "Won", count: 0 },
    { status: "lost", label: "Not eligible", count: 1 },
  ],
  byOwner: [{ ownerId: "u1", name: "Asha", total: 2, counts: { qualified: 1, lost: 1 } }],
  leads: [
    {
      _id: "l1",
      name: "Ramesh",
      companyName: null,
      source: "Website",
      status: "qualified",
      statusLabel: "Qualified",
      owner: { _id: "u1", name: "Asha" },
      createdAt: "2026-12-02T06:00:00Z",
      callCount: 1,
      visitCount: 1,
      surveyCount: 1,
      timeline: [
        { at: "2026-12-02T06:00:00Z", type: "created", title: "Lead added", detail: "Source: Website" },
        { at: "2026-12-03T05:00:00Z", type: "call", title: "Call — Connected · 4 min", detail: "Asked for a visit" },
        { at: "2026-12-04T06:00:00Z", type: "visit", title: "Site visit — Site survey", detail: "Assigned to Field Tech" },
      ],
    },
    {
      _id: "l2",
      name: "Gupta",
      companyName: "Gupta Traders",
      source: "Referral",
      status: "lost",
      statusLabel: "Not eligible",
      owner: { _id: "u1", name: "Asha" },
      createdAt: "2026-12-05T06:00:00Z",
      callCount: 0,
      visitCount: 0,
      surveyCount: 0,
      timeline: [{ at: "2026-12-05T06:00:00Z", type: "not_eligible", title: "Marked Not eligible", detail: "Roof too small" }],
    },
  ],
};

function renderPage() {
  return render(
    <MemoryRouter>
      <LeadDetailReportPage />
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  useSessionStore.setState({ user: MANAGER });
  getLeadDetailReport.mockResolvedValue({ data: { data: REPORT } });
});

describe("LeadDetailReportPage", () => {
  it("shows counts by status (Not eligible, not Lost) and by salesperson", async () => {
    renderPage();

    const byStatus = await screen.findByRole("list", { name: "Leads by status" });
    expect(within(byStatus).getByText("Not eligible")).toBeInTheDocument();
    expect(within(byStatus).queryByText("Lost")).not.toBeInTheDocument();
    expect(within(byStatus).getByText("Total").nextSibling).toHaveTextContent("2");

    const ownerRow = screen.getAllByRole("row").find((row) => within(row).queryByText("Asha"));
    expect(ownerRow).toBeTruthy();
    expect(getLeadDetailReport).toHaveBeenCalledWith({});
  });

  it("lists the leads, and opening one shows its timeline", async () => {
    renderPage();
    const user = userEvent.setup();

    const leadRow = (await screen.findAllByRole("row")).find((row) => within(row).queryByText("Ramesh"));
    expect(within(leadRow).getByText("Qualified")).toBeInTheDocument();
    const guptaRow = screen.getAllByRole("row").find((row) => within(row).queryByText("Gupta"));
    expect(within(guptaRow).getByText("Not eligible")).toBeInTheDocument();

    await user.click(within(leadRow).getByRole("button", { name: /expand/i }));
    expect(await screen.findByText(/Call — Connected · 4 min/)).toBeInTheDocument();
    expect(screen.getByText("Asked for a visit")).toBeInTheDocument();
    expect(screen.getByText(/Site visit — Site survey/)).toBeInTheDocument();
  });

  it("filters by status, and re-asks the server with it", async () => {
    renderPage();
    const user = userEvent.setup();
    await screen.findByRole("list", { name: "Leads by status" });

    await user.click(screen.getByRole("combobox", { name: "Status" }));
    await user.click(await screen.findByTitle("Not eligible"));

    await waitFor(() => expect(getLeadDetailReport).toHaveBeenLastCalledWith({ status: "lost" }));
  });

  it("downloads the same report as Excel through the export dispatcher", async () => {
    renderPage();
    const user = userEvent.setup();
    await screen.findByRole("list", { name: "Leads by status" });

    await user.click(screen.getByRole("button", { name: /Download Report/ }));
    await waitFor(() => expect(generateReport).toHaveBeenCalledWith({ module: "leadDetail", filters: {}, format: "xlsx" }));
  });

  it("builds the filters the API wants", () => {
    const range = [dayjs("2026-12-01"), dayjs("2026-12-31")];
    expect(buildLeadReportFilters({ range, source: "Website", status: "lost", owner: "u1" })).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
      source: "Website",
      status: "lost",
      owner: "u1",
    });
    expect(buildLeadReportFilters({})).toEqual({});
  });

  it("without leads.view: no access, no request", () => {
    useSessionStore.setState({ user: { _id: "e1", role: "employee", permissions: {} } });
    renderPage();
    expect(screen.getByText("No access")).toBeInTheDocument();
    expect(getLeadDetailReport).not.toHaveBeenCalled();
  });
});
