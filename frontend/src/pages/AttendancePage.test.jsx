import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AttendancePage from "./AttendancePage";
import useSessionStore from "../store/sessionStore";
import * as attendanceApi from "../modules/attendance/api/attendanceApi";
import * as userApi from "../modules/user/api/userApi";
import * as leaveApi from "../modules/leave/api/leaveApi";

vi.mock("../hooks/useUserDirectory", () => ({
  default: () => ({ users: [] }),
  useUserDirectory: () => ({ users: [] }),
}));
vi.mock("../modules/team/hooks/useTeams", () => ({
  default: () => ({ teams: [] }),
}));
vi.mock("../modules/attendance/hooks/useMyAttendance", () => ({
  default: () => ({ records: [], isLoading: false, refetch: vi.fn() }),
}));
vi.mock("../modules/attendance/hooks/useTeamAttendance", () => ({
  default: () => ({ records: [], isLoading: false, refetch: vi.fn() }),
}));
vi.mock("../modules/attendance/api/attendanceApi", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getTeamAttendance: vi.fn(),
    getAttendanceDay: vi.fn(),
    getLateReview: vi.fn(),
    getAttendanceMonthSheet: vi.fn(),
  };
});
vi.mock("../modules/user/api/userApi", () => ({
  listUsers: vi.fn(),
}));
vi.mock("../modules/leave/api/leaveApi", () => ({
  listLeave: vi.fn(),
  requestLeave: vi.fn(),
  approveLeave: vi.fn(),
  declineLeave: vi.fn(),
  markUnapprovedAbsence: vi.fn(),
  deleteLeave: vi.fn(),
  getLeaveBalance: vi.fn(),
}));

function setUser(user) {
  useSessionStore.setState({ user, isAuthenticated: true, isLoading: false });
}

beforeEach(() => {
  vi.clearAllMocks();
  attendanceApi.getTeamAttendance.mockResolvedValue({ data: { data: [] } });
  attendanceApi.getAttendanceDay.mockResolvedValue({ data: { data: { date: "2026-12-11", rows: [], counts: {} } } });
  attendanceApi.getLateReview.mockResolvedValue({ data: { data: [] } });
  attendanceApi.getAttendanceMonthSheet.mockResolvedValue({ data: { data: null } });
  userApi.listUsers.mockResolvedValue({ data: { data: [] } });
  leaveApi.listLeave.mockResolvedValue({ data: { data: [] } });
  leaveApi.getLeaveBalance.mockResolvedValue({
    data: { data: { paidLeaveUsed: 0, paidLeaveLimit: 1, paidLeaveRemaining: 1 } },
  });
});

/**
 * §B1 (2026-08-05) — Leave was absorbed into `/attendance` as tabs. The tab
 * SET is role-shaped; this covers that each role gets the right one, and
 * that the move didn't change any permission.
 */
describe("AttendancePage — role-based tabs", () => {
  it("gives an employee attendance ONLY — leave moved to its own /leave page (§7.39)", () => {
    setUser({ _id: "emp-1", role: "employee", permissions: { leave: { view: true } } });

    render(<AttendancePage />);

    expect(screen.getByRole("tab", { name: "My Attendance" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Apply Leave" })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "My Leave" })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Team Attendance" })).not.toBeInTheDocument();
  });

  it("gives a manager My Attendance | Team Attendance | Leave", () => {
    setUser({
      _id: "mgr-1",
      role: "manager",
      permissions: { attendance: { view_team: true }, leave: { view: true, view_team: true } },
    });

    render(<AttendancePage />);

    expect(screen.getByRole("tab", { name: "My Attendance" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Team Attendance" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Leave" })).toBeInTheDocument();
    // The Own/Team split stays INSIDE the Leave tab, not as more top-level tabs.
    expect(screen.queryByRole("tab", { name: "Leave Requests" })).not.toBeInTheDocument();
  });

  it("gives an admin Today | Lates & early | Monthly sheet | Leave Requests, with no separate History tab", () => {
    setUser({ _id: "admin-1", role: "admin", permissions: {} });

    render(<AttendancePage />);

    expect(screen.getByRole("tab", { name: "Today" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Lates & early" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Monthly sheet" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Leave Requests" })).toBeInTheDocument();
    // §B5 — the separate History tab is gone; a Status filter replaces it.
    expect(screen.queryByRole("tab", { name: "Leave History" })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "My Attendance" })).not.toBeInTheDocument();
  });

  it("View month on a Today row opens the Monthly sheet on that person", async () => {
    setUser({ _id: "admin-1", role: "admin", permissions: {} });
    attendanceApi.getAttendanceDay.mockResolvedValue({
      data: { data: { date: "2026-12-11", rows: [{ employee: { _id: "emp-7", name: "Ravi" }, record: null, state: "not_checked_in", flags: [], hours: null }] } },
    });
    render(<AttendancePage />);

    await userEvent.click(await screen.findByTestId("more-emp-7"));
    await userEvent.click(await screen.findByTestId("view-month-emp-7"));

    expect(await screen.findByTestId("monthly-sheet")).toBeInTheDocument();
    expect(attendanceApi.getAttendanceMonthSheet).toHaveBeenCalledWith("emp-7", expect.stringMatching(/^\d{4}-\d{2}$/));
  });

  it("opens on the tab named in ?tab= — the dashboard's 'Open live map' (2026-10-23)", () => {
    setUser({ _id: "admin-1", role: "admin", permissions: {} });
    window.history.pushState({}, "", "/attendance?tab=live-map");

    try {
      render(<AttendancePage />);
      expect(screen.getByRole("tab", { name: "Live Map" })).toHaveAttribute("aria-selected", "true");
    } finally {
      window.history.pushState({}, "", "/");
    }
  });

  it("gives an admin the §7.47 Report tab, after Leave Requests", () => {
    setUser({ _id: "admin-1", role: "admin", permissions: {} });

    render(<AttendancePage />);

    expect(screen.getByRole("tab", { name: "Report" })).toBeInTheDocument();
  });

  it("hides Report from a non-admin, including one holding payroll.view", () => {
    // `payroll.view` is "own payslip only" and is in the DEFAULT employee
    // template, while this tab shows EVERY employee's base salary — holding
    // it must not open the tab.
    //
    // Two things stop it, and only one of them is load-bearing here: Report
    // lives in the isAdmin branch, so no non-admin reaches it whatever their
    // grants, which is what this assertion actually exercises. The
    // `can(user, "payroll", "run")` check beside it is redundant for an admin
    // (admins bypass can() entirely) and exists so the tab stays gated if it
    // ever moves out of that branch. The real guarantee is neither: it is the
    // route's own 403, covered in backend/payroll.test.js.
    setUser({
      _id: "mgr-3",
      role: "manager",
      permissions: {
        attendance: { view_team: true },
        payroll: { view: true },
      },
    });

    render(<AttendancePage />);

    expect(screen.queryByRole("tab", { name: "Report" })).not.toBeInTheDocument();
  });

  it("a manager without attendance.view_team falls back to the employee tab set", () => {
    setUser({ _id: "mgr-2", role: "manager", permissions: { leave: { view: true } } });

    render(<AttendancePage />);

    expect(screen.queryByRole("tab", { name: "Team Attendance" })).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "My Attendance" })).toBeInTheDocument();
  });

  it("switching a manager to Team Attendance renders the team view", async () => {
    setUser({
      _id: "mgr-1",
      role: "manager",
      permissions: { attendance: { view_team: true }, leave: { view: true, view_team: true } },
    });

    render(<AttendancePage />);
    await userEvent.click(screen.getByRole("tab", { name: "Team Attendance" }));

    // The Status filter belongs to TeamAttendanceView, not the personal view.
    expect(await screen.findByRole("combobox", { name: "Status" })).toBeInTheDocument();
  });

  it("the admin Today tab renders the daily view with its Department filter and count tabs", async () => {
    setUser({ _id: "admin-1", role: "admin", permissions: {} });

    render(<AttendancePage />);

    expect(await screen.findByRole("combobox", { name: "Department" })).toBeInTheDocument();
    expect(screen.getByRole("tablist", { name: "Attendance counts" })).toBeInTheDocument();
    expect(attendanceApi.getAttendanceDay).toHaveBeenCalled();
  });
});

/**
 * Found 2026-12-03: at 390 px the admin's Leave Requests, Live Map and
 * Location History tabs sat behind a "…" menu, so on a phone they looked
 * missing. On a narrow screen every tab is now a visible button that wraps.
 */
describe("AttendancePage — narrow screens", () => {
  function narrowScreen() {
    const original = window.matchMedia;
    window.matchMedia = (query) => ({
      ...original(query),
      matches: query === "(max-width: 767px)",
    });
    return () => {
      window.matchMedia = original;
    };
  }

  // The real look at 390 px is checked in Chrome; jsdom cannot lay out.
  it("shows every tab as a choice, none in a menu, and switching works", async () => {
    const restore = narrowScreen();
    try {
      setUser({ _id: "admin-1", role: "admin", permissions: {} });
      render(<AttendancePage />);

      for (const name of ["Today", "Lates & early", "Monthly sheet", "Leave Requests", "Live Map", "Location History", "Report"]) {
        expect(screen.getByRole("radio", { name })).toBeInTheDocument();
      }
      expect(screen.getByRole("radio", { name: "Today" })).toBeChecked();

      await userEvent.click(screen.getByRole("radio", { name: "Leave Requests" }).closest("label"));
      expect(screen.getByRole("radio", { name: "Leave Requests" })).toBeChecked();
    } finally {
      restore();
    }
  });

  it("keeps the normal tabs on a wide screen", () => {
    setUser({ _id: "admin-1", role: "admin", permissions: {} });
    render(<AttendancePage />);

    expect(screen.getByRole("tab", { name: "Live Map" })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Live Map" })).not.toBeInTheDocument();
  });
});

/**
 * Owner walk-through (11 Dec 2026): the pending approval cards used to sit on
 * the admin's first Attendance tab. When that tab became "Today" (a new daily
 * view without them), the Leave Requests tab still hid them — so an admin saw
 * "Pending Requests 11" and had nowhere on this page to approve one.
 */
describe("AttendancePage — admin can act on pending leave", () => {
  it("shows the pending requests with Approve on the Leave Requests tab", async () => {
    setUser({ _id: "admin-1", role: "admin", permissions: {} });
    leaveApi.listLeave.mockResolvedValue({
      data: {
        data: [
          {
            _id: "lv-1",
            employeeId: "emp-1",
            employeeName: "Test Employee",
            startDate: "2026-12-15T00:00:00.000Z",
            endDate: "2026-12-15T00:00:00.000Z",
            type: "paid",
            status: "pending",
            halfDay: false,
            reason: "family function",
            createdAt: "2026-12-11T10:00:00.000Z",
          },
        ],
      },
    });

    render(<AttendancePage />);
    await userEvent.click(screen.getByRole("tab", { name: "Leave Requests" }));

    expect(await screen.findByText("family function", {}, { timeout: 5000 })).toBeInTheDocument();
    expect((await screen.findAllByRole("button", { name: /Approve/ })).length).toBeGreaterThan(0);
  });
});
