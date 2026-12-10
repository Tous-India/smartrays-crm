import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { message } from "antd";
import LeaveSection from "./LeaveSection";
import useSessionStore from "../../../store/sessionStore";
import * as leaveApi from "../api/leaveApi";

/**
 * Found 2026-12-07, with the new "no overlapping leave" rule: when the
 * server refused a request, the leave page showed nothing at all. Its submit
 * had no catch, so the modal just stayed open and the person never learnt
 * why. The server's own message must reach them.
 */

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

vi.mock("../../notification/api/notificationApi", () => ({
  listNotifications: vi.fn(),
  markNotificationRead: vi.fn(),
}));

vi.mock("../../../hooks/useUserDirectory", () => ({
  default: () => ({ users: [{ _id: "emp-1", name: "Employee One" }] }),
}));

vi.mock("../../user/api/userApi", () => ({ listUsers: vi.fn(async () => ({ data: { data: [] } })) }));

vi.mock("../../team/hooks/useTeams", () => ({ default: () => ({ teams: [] }) }));

// The real form's date picker is not what this test is about.
vi.mock("./LeaveRequestModal", () => ({
  default: ({ open, onSubmit }) =>
    open ? (
      <button type="button" onClick={() => onSubmit({ startDate: "2026-12-10", endDate: "2026-12-10", type: "paid", reason: "Family" })}>
        Send stub request
      </button>
    ) : null,
}));

const OVERLAP = "You already have a pending or approved leave request covering 10 Dec 2026. Pick days that are not already requested.";

beforeEach(() => {
  vi.clearAllMocks();
  leaveApi.listLeave.mockResolvedValue({ data: { data: [] } });
  leaveApi.getLeaveBalance.mockResolvedValue({ data: { data: { paidLeaveUsed: 0, paidLeaveLimit: 1, paidLeaveRemaining: 1 } } });
  useSessionStore.setState({
    user: { _id: "emp-1", role: "employee", permissions: { leave: { view: true } } },
    isAuthenticated: true,
    isLoading: false,
  });
});

describe("LeaveSection — a refused request", () => {
  it("shows the server's reason when a request is refused", async () => {
    leaveApi.requestLeave.mockRejectedValue({ response: { status: 409, data: { message: OVERLAP } } });

    render(<LeaveSection />);
    await userEvent.click(await screen.findByRole("button", { name: "Request Leave" }));
    await userEvent.click(screen.getByRole("button", { name: "Send stub request" }));

    await waitFor(() => expect(message.error).toHaveBeenCalledWith(OVERLAP));
    expect(message.success).not.toHaveBeenCalled();
  });
});
