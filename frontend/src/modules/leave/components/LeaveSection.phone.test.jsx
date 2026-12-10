import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import LeaveSection from "./LeaveSection";
import useSessionStore from "../../../store/sessionStore";
import * as leaveApi from "../api/leaveApi";

// Leave on a phone (2026-12-10): Request Leave comes first, the employee's own
// requests are cards instead of the wide table, the export sits below them.
vi.mock("antd", async (importOriginal) => {
  const actual = await importOriginal();
  const mockMessage = { success: vi.fn(), error: vi.fn() };
  actual.App.useApp = () => ({ message: mockMessage });
  return { ...actual, message: mockMessage };
});
vi.mock("../api/leaveApi", () => ({
  getLeaveApprovalPreview: vi.fn(() => Promise.resolve({ data: { data: { willBePaid: true, days: 1, type: "unpaid" } } })),
  listLeave: vi.fn(),
  requestLeave: vi.fn(),
  approveLeave: vi.fn(),
  declineLeave: vi.fn(),
  markUnapprovedAbsence: vi.fn(),
  deleteLeave: vi.fn(),
  getLeaveBalance: vi.fn(),
}));
vi.mock("../../notification/api/notificationApi", () => ({ listNotifications: vi.fn(), markNotificationRead: vi.fn() }));
vi.mock("../../../hooks/useUserDirectory", () => ({ default: () => ({ users: [{ _id: "emp-1", name: "Employee One" }] }) }));
vi.mock("../../user/api/userApi", () => ({ listUsers: vi.fn() }));
vi.mock("../../team/hooks/useTeams", () => ({ default: vi.fn(() => ({ teams: [] })) }));

const LEAVES = [
  {
    _id: "leave-1",
    employeeId: "emp-1",
    startDate: "2026-06-10T00:00:00.000Z",
    endDate: "2026-06-12T00:00:00.000Z",
    type: "paid",
    status: "pending",
    isDoubleDeduction: false,
    reason: "Family event",
  },
  {
    _id: "leave-2",
    employeeId: "emp-1",
    startDate: "2026-05-04T00:00:00.000Z",
    endDate: "2026-05-04T00:00:00.000Z",
    type: "unpaid",
    isHalfDay: true,
    status: "rejected",
    declineReason: "Month-end rush",
    isDoubleDeduction: false,
    reason: "Errand",
  },
];

const realMatchMedia = window.matchMedia;

beforeEach(() => {
  vi.clearAllMocks();
  window.matchMedia = (query) => ({
    matches: query.includes("max-width: 767px"),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
  leaveApi.listLeave.mockResolvedValue({ data: { data: LEAVES } });
  leaveApi.getLeaveBalance.mockResolvedValue({ data: { data: { paidLeaveUsed: 0, paidLeaveLimit: 1, paidLeaveRemaining: 1 } } });
  useSessionStore.setState({
    user: { _id: "emp-1", role: "employee", permissions: { leave: { view: true } } },
    isAuthenticated: true,
    isLoading: false,
  });
});

afterEach(() => {
  window.matchMedia = realMatchMedia;
});

describe("LeaveSection on a phone", () => {
  it("shows the employee's requests as cards, not a table", async () => {
    render(<LeaveSection />);

    const card = await screen.findByTestId("my-leave-card-leave-1");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(within(card).getByText("10 Jun – 12 Jun 2026")).toBeInTheDocument();
    // No provisional type while pending (owner, 2026-12-10): just "Pending".
    expect(within(card).queryByText("Paid")).not.toBeInTheDocument();
    expect(within(card).getByText("Pending")).toBeInTheDocument();

    const declined = screen.getByTestId("my-leave-card-leave-2");
    expect(within(declined).getByText("04 May 2026")).toBeInTheDocument();
    expect(within(declined).getByText("Half Day")).toBeInTheDocument();
    expect(within(declined).getByText("Declined")).toBeInTheDocument();
    expect(within(declined).getByText("Declined: Month-end rush")).toBeInTheDocument();
  });

  it("puts Request Leave first and the report download after the list", async () => {
    const { container } = render(<LeaveSection />);
    await screen.findByTestId("my-leave-cards");

    const request = screen.getByRole("button", { name: "Request Leave" });
    const download = screen.getByRole("button", { name: /Download Report/ });
    const cards = screen.getByTestId("my-leave-cards");
    const all = [...container.querySelectorAll("button, ul")];
    expect(all.indexOf(request)).toBe(0);
    expect(all.indexOf(cards)).toBeLessThan(all.indexOf(download));
  });
});
