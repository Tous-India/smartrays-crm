import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import DashboardPage from "./DashboardPage";
import useSessionStore from "../store/sessionStore";
import * as leadApi from "../modules/lead/api/leadApi";
import * as customerApi from "../modules/customer/api/customerApi";
import * as attendanceApi from "../modules/attendance/api/attendanceApi";
import * as leaveApi from "../modules/leave/api/leaveApi";
import * as complaintApi from "../modules/complaint/api/complaintApi";
import * as amcApi from "../modules/amc/api/amcApi";
import * as paymentApi from "../modules/payment/api/paymentApi";
import * as payrollApi from "../modules/payroll/api/payrollApi";
import * as userDirectoryApi from "../services/userDirectoryApi";
import * as expenseApi from "../modules/expense/api/expenseApi";
import * as visitApi from "../modules/visit/api/visitApi";
import * as locationApi from "../modules/location/api/locationApi";

vi.mock("../modules/lead/api/leadApi", () => ({
  listLeads: vi.fn(),
}));

vi.mock("../modules/customer/api/customerApi", () => ({
  listCustomers: vi.fn(),
  listContracts: vi.fn(),
}));

vi.mock("../modules/attendance/api/attendanceApi", () => ({
  getTeamAttendance: vi.fn(),
  // The employee "My day" card (UI redesign 2026-12).
  getMyAttendance: vi.fn().mockResolvedValue({ data: { data: [] } }),
}));

vi.mock("../modules/leave/api/leaveApi", () => ({
  listLeave: vi.fn(),
  // One-click approve on the dashboard and "My leave" (UI redesign 2026-12).
  approveLeave: vi.fn(),
  getLeaveBalance: vi.fn(),
  // "On leave today" (21 Dec 2026): hidden when nobody is off.
  getWhoIsOff: vi.fn(() => Promise.resolve({ data: { data: { people: [] } } })),
}));

// The "Customer complaints" widget reads the complaints list (2026-10-23).
vi.mock("../modules/complaint/api/complaintApi", () => ({
  listComplaints: vi.fn(),
  assignComplaint: vi.fn(),
  listComplaintAssignees: vi.fn(),
}));

// UI redesign 2026-12: the money tiles/chart and expense claims, today's site
// visits, and the live staff KPI/card read these. Without mocks they would
// reach for the network from jsdom.
vi.mock("../modules/expense/api/expenseApi", () => ({
  getMoneySummary: vi.fn(),
  listExpenses: vi.fn(),
  approveExpense: vi.fn(),
}));

vi.mock("../modules/visit/api/visitApi", () => ({
  listVisits: vi.fn(),
}));

vi.mock("../modules/location/api/locationApi", () => ({
  fetchLiveStatus: vi.fn(),
}));

// jsdom has no canvas (see reports/analyticsCharts.test.jsx) — the chart is a stub.
vi.mock("@ant-design/charts", () => ({ Column: () => <div data-testid="chart-stub" /> }));

vi.mock("../modules/amc/api/amcApi", () => ({
  listAmc: vi.fn(),
}));

vi.mock("../modules/payment/api/paymentApi", () => ({
  listPayments: vi.fn(),
}));

vi.mock("../modules/payroll/api/payrollApi", () => ({
  listPayroll: vi.fn(),
}));

vi.mock("../services/userDirectoryApi", () => ({
  fetchUserDropdown: vi.fn(),
}));

// Services (§7.72) — the two dashboard widgets fetch through this.
vi.mock("../modules/service/api/serviceApi", () => ({
  listServices: vi.fn().mockResolvedValue({ data: { data: [] } }),
  changeServiceStatus: vi.fn(),
  toggleSubtask: vi.fn(),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>
  );
}

const EMPTY_LEADS = { data: { data: [] } };
const EMPTY_CUSTOMERS = { data: { data: [] } };

// Shared "nothing to report" defaults for the 6 operational widgets, applied
// across every describe block below — each test only overrides what it's
// specifically asserting on, matching the Leads/Customers mocks' own style.
function mockOperationalWidgetsEmpty() {
  attendanceApi.getTeamAttendance.mockResolvedValue({ data: { data: [] } });
  leaveApi.listLeave.mockResolvedValue({ data: { data: [] } });
  complaintApi.listComplaints.mockResolvedValue({ data: { data: [] } });
  amcApi.listAmc.mockResolvedValue({ data: { data: [] } });
  paymentApi.listPayments.mockResolvedValue({ data: { data: [] } });
  payrollApi.listPayroll.mockResolvedValue({ data: { data: [] } });
  userDirectoryApi.fetchUserDropdown.mockResolvedValue({ data: { data: [] } });
  mockRedesignWidgetsEmpty();
}

// The widgets added by the UI redesign (2026-12), all "nothing to report".
function mockRedesignWidgetsEmpty() {
  expenseApi.getMoneySummary.mockResolvedValue({ data: { data: { byMonth: [] } } });
  expenseApi.listExpenses.mockResolvedValue({ data: { data: { items: [], totals: {} } } });
  visitApi.listVisits.mockResolvedValue({ data: { data: [] } });
  locationApi.fetchLiveStatus.mockResolvedValue({ data: { data: { people: [] } } });
  leaveApi.getLeaveBalance.mockResolvedValue({ data: { data: null } });
}

describe("DashboardPage — role-based widget composition", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    leadApi.listLeads.mockResolvedValue(EMPTY_LEADS);
    customerApi.listCustomers.mockResolvedValue(EMPTY_CUSTOMERS);
    customerApi.listContracts.mockResolvedValue({ data: { data: [] } });
    mockOperationalWidgetsEmpty();
  });

  it("renders the owner's admin set (2026-12-10) and none of the removed cards", async () => {
    useSessionStore.setState({
      user: { _id: "admin-1", role: "admin", permissions: {} },
      isAuthenticated: true,
      isLoading: false,
    });

    renderPage();

    expect(await screen.findByText("Leads pipeline")).toBeInTheDocument();
    expect(screen.getByText("Follow-ups due")).toBeInTheDocument();
    expect(screen.getByText("Pending leave")).toBeInTheDocument();
    expect(screen.getByText("Customer complaints")).toBeInTheDocument();
    expect(screen.getByText("Coming up")).toBeInTheDocument();
    expect(await screen.findByTestId("coming-up-amc")).toBeInTheDocument();
    expect(screen.getByTestId("coming-up-payroll")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "All services" })).toBeInTheDocument();
    // Removed: duplicates of a KPI tile, or low value on the owner's screen.
    expect(screen.queryByText("Payments This Month")).not.toBeInTheDocument();
    expect(screen.queryByText("Present Today")).not.toBeInTheDocument();
    expect(screen.queryByText("Hot leads")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Customers" })).not.toBeInTheDocument();
    expect(screen.queryByText("Recently added customers")).not.toBeInTheDocument();
    expect(paymentApi.listPayments).not.toHaveBeenCalled();
  });

  it("renders manager's narrower operational set (AMC in Coming up, not Leave/Payroll/Complaints)", async () => {
    useSessionStore.setState({
      user: {
        _id: "manager-1",
        role: "manager",
        permissions: {
          attendance: { view_team: true },
          tickets: { view_all: true },
          amc: { view: true },
        },
      },
      isAuthenticated: true,
      isLoading: false,
    });

    renderPage();

    expect(await screen.findByTestId("coming-up-amc")).toBeInTheDocument();
    expect(screen.queryByTestId("coming-up-payroll")).not.toBeInTheDocument();
    expect(screen.queryByText("Present Today")).not.toBeInTheDocument();
    // Complaints follow complaints.* since 2026-10-23 — the old tickets grant no longer shows them.
    expect(screen.queryByText("Customer complaints")).not.toBeInTheDocument();
    expect(screen.queryByText("Pending leave")).not.toBeInTheDocument();
    expect(screen.queryByText("Payments This Month")).not.toBeInTheDocument();
  });

  it("renders only the Leads widgets candidate set for a sales_associate whose permissions grant leads but not customers", async () => {
    useSessionStore.setState({
      user: {
        _id: "sales-1",
        role: "sales_associate",
        permissions: { leads: { view: true }, customers: { view: false } },
      },
      isAuthenticated: true,
      isLoading: false,
    });

    renderPage();

    expect(await screen.findByText("Leads pipeline")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Customers" })).not.toBeInTheDocument();
    expect(screen.queryByText("Recently added customers")).not.toBeInTheDocument();
    expect(screen.queryByText("Customer complaints")).not.toBeInTheDocument();
  });

  it("shows the 'no widgets' message for a role with an empty candidate list (customer)", () => {
    // Employee stopped being the empty-list example in §7.72 — it now has
    // MyServicesWidget as a candidate. Customer never renders this page in
    // practice (PortalLayout), but it is the one role whose list is still [].
    useSessionStore.setState({
      user: { _id: "customer-1", role: "customer", permissions: {} },
      isAuthenticated: true,
      isLoading: false,
    });

    renderPage();

    expect(screen.getByText("No dashboard widgets are available for your role yet.")).toBeInTheDocument();
    expect(screen.queryByText("Leads pipeline")).not.toBeInTheDocument();
  });
});

describe("DashboardPage — permission-gating overrides role defaults", () => {
  it("renders My Services for an employee holding services.view, and nothing at all for one without (§7.72)", async () => {
    useSessionStore.setState({
      user: { _id: "employee-1", role: "employee", permissions: { services: { view: true } } },
      isAuthenticated: true,
      isLoading: false,
    });
    const { unmount } = renderPage();

    expect(await screen.findByText("My services")).toBeInTheDocument();
    unmount();

    // No grant: the candidate renders null. The candidate list is non-empty,
    // so the old `widgets.length === 0` check would not fire — the page now
    // measures what the grid painted and falls back to the same message
    // rather than a blank page (§7.72). Not an error state.
    useSessionStore.setState({
      user: { _id: "employee-2", role: "employee", permissions: {} },
      isAuthenticated: true,
      isLoading: false,
    });
    renderPage();

    expect(screen.queryByText("My services")).not.toBeInTheDocument();
    expect(screen.queryByText("Couldn't load this widget")).not.toBeInTheDocument();
    expect(screen.getByText("No dashboard widgets are available for your role yet.")).toBeInTheDocument();
  });

  it("falls back to the message for ANY role whose whole candidate set renders nothing — not a Services special case", () => {
    // A manager with every grant overridden away: 9 candidates, all null.
    useSessionStore.setState({
      user: { _id: "manager-2", role: "manager", permissions: {} },
      isAuthenticated: true,
      isLoading: false,
    });
    renderPage();

    expect(screen.getByText("No dashboard widgets are available for your role yet.")).toBeInTheDocument();
    expect(screen.queryByText("Leads pipeline")).not.toBeInTheDocument();
  });

  it("shows NO message once any candidate paints — the message and the grid are never both meaningful", async () => {
    useSessionStore.setState({
      user: { _id: "employee-3", role: "employee", permissions: { services: { view: true } } },
      isAuthenticated: true,
      isLoading: false,
    });
    renderPage();

    expect(await screen.findByText("My services")).toBeInTheDocument();
    expect(screen.queryByText("No dashboard widgets are available for your role yet.")).not.toBeInTheDocument();
  });

  it("hides every widget for a manager whose permissions were overridden to grant nothing, even though manager's role config includes 8 widgets", async () => {
    vi.clearAllMocks();
    leadApi.listLeads.mockResolvedValue(EMPTY_LEADS);
    customerApi.listCustomers.mockResolvedValue(EMPTY_CUSTOMERS);
    mockOperationalWidgetsEmpty();

    useSessionStore.setState({
      user: { _id: "manager-1", role: "manager", permissions: {} }, // no grants at all
      isAuthenticated: true,
      isLoading: false,
    });

    renderPage();

    // Each widget itself renders nothing. The candidate list is non-empty,
    // so until §7.72 this was a blank page; the page now measures the grid
    // and shows the same "no widgets" message (asserted in the test below).
    await screen.findByRole("heading", { name: "Dashboard" });
    expect(screen.queryByText("Leads pipeline")).not.toBeInTheDocument();
    expect(screen.queryByText("Follow-ups due")).not.toBeInTheDocument();
    expect(screen.queryByText("Customer complaints")).not.toBeInTheDocument();
    expect(screen.queryByText("Coming up")).not.toBeInTheDocument();
    expect(leadApi.listLeads).not.toHaveBeenCalled();
    expect(customerApi.listCustomers).not.toHaveBeenCalled();
    expect(attendanceApi.getTeamAttendance).not.toHaveBeenCalled();
    expect(complaintApi.listComplaints).not.toHaveBeenCalled();
    expect(amcApi.listAmc).not.toHaveBeenCalled();
  });
});

describe("DashboardPage — one widget failing doesn't break the others", () => {
  it("shows an inline error on the failing Leads widgets while Customers widgets still render real data", async () => {
    vi.clearAllMocks();
    leadApi.listLeads.mockRejectedValue(new Error("leads API down"));
    customerApi.listCustomers.mockResolvedValue({
      data: { data: [{ _id: "c1", companyName: "Still Works Co" }] },
    });
    customerApi.listContracts.mockResolvedValue({ data: { data: [] } });
    mockOperationalWidgetsEmpty();

    // A sales associate: the role whose dashboard still has Customers cards.
    useSessionStore.setState({
      user: { _id: "sales-2", role: "sales_associate", permissions: { leads: { view: true }, customers: { view: true } } },
      isAuthenticated: true,
      isLoading: false,
    });

    renderPage();

    // Leads widgets each show their own inline error, not a thrown exception.
    const errorAlerts = await screen.findAllByText("Couldn't load this widget");
    expect(errorAlerts.length).toBeGreaterThan(0);

    // Customers widgets, on the same page, are entirely unaffected.
    expect(await screen.findByText("Still Works Co")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Customers" })).toBeInTheDocument();
  });

  it("shows an inline error on the failing Complaints widget while the Coming up card on the same page still renders real data", async () => {
    vi.clearAllMocks();
    leadApi.listLeads.mockResolvedValue(EMPTY_LEADS);
    customerApi.listCustomers.mockResolvedValue(EMPTY_CUSTOMERS);
    customerApi.listContracts.mockResolvedValue({ data: { data: [] } });
    attendanceApi.getTeamAttendance.mockResolvedValue({ data: { data: [] } });
    leaveApi.listLeave.mockResolvedValue({ data: { data: [] } });
    complaintApi.listComplaints.mockRejectedValue(new Error("tickets API down"));
    mockRedesignWidgetsEmpty();
    amcApi.listAmc.mockResolvedValue({
      data: { data: [{ _id: "amc1", renewalDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString() }] },
    });
    paymentApi.listPayments.mockResolvedValue({ data: { data: [] } });
    payrollApi.listPayroll.mockResolvedValue({ data: { data: [] } });

    useSessionStore.setState({
      user: { _id: "admin-1", role: "admin", permissions: {} },
      isAuthenticated: true,
      isLoading: false,
    });

    renderPage();

    const errorAlerts = await screen.findAllByText("Couldn't load this widget");
    expect(errorAlerts.length).toBeGreaterThan(0);

    expect(await screen.findByText("1 due in the next 30 days")).toBeInTheDocument();
  });
});
