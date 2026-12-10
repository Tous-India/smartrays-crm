import { fireEvent, render, waitFor } from "@testing-library/react-native";
import AttendanceOfficeScreen, { recordDayKey } from "./screens/AttendanceOfficeScreen";
import LeaveApprovalsScreen from "./screens/LeaveApprovalsScreen";
import PayrollScreen from "./screens/PayrollScreen";
import PayrollMonthScreen from "./screens/PayrollMonthScreen";
import ReportsScreen from "./screens/ReportsScreen";
import { getAnalytics, getAttendanceMonth, getPayrollPeriods, getPayrollReview } from "./api/officeApi";
import { listAllLeaves, listTeamLeaves } from "../team/api/teamApi";
import { todayKey } from "../live/live.utils";
import { clearPermissionsCache } from "../../hooks/useMyPermissions";
import apiClient from "../../api/apiClient";

jest.mock("./api/officeApi", () => ({ getAnalytics: jest.fn(), getAttendanceMonth: jest.fn(), getPayrollPeriods: jest.fn(), getPayrollReview: jest.fn() }));
jest.mock("../team/api/teamApi", () => ({ listAllLeaves: jest.fn(), listTeamLeaves: jest.fn(), approveLeave: jest.fn(), declineLeave: jest.fn(), getLeaveApprovalPreview: jest.fn() }));
jest.mock("../../hooks/useUserDirectory", () => () => ({ users: [], nameById: new Map([["e1", "Deepak Yadav"], ["e2", "Ritu Chauhan"]]) }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn() }));

/**
 * App redesign phase E (2026-12-10): attendance, leave, payroll and reports
 * for the office — read only, except leave decisions, which confirm first.
 */
const navigation = { goBack: jest.fn(), navigate: jest.fn() };

function signedInAs(role, permissions = {}) {
  clearPermissionsCache();
  apiClient.defaults.adapter = async (config) => ({ status: 200, statusText: "200", headers: {}, config, data: { data: { role, permissions } } });
}

beforeEach(() => jest.clearAllMocks());

test("attendance by day: the day's records with counts; tap a count to filter", async () => {
  signedInAs("admin");
  const today = todayKey();
  const at = (h) => `${today}T0${h}:00:00.000Z`;
  getAttendanceMonth.mockResolvedValue({
    data: {
      data: [
        { _id: "a1", employeeId: "e1", date: `${today}T00:00:00.000Z`, status: "present", checkIn: { time: at(4) }, checkOut: null },
        { _id: "a2", employeeId: "e2", date: `${today}T00:00:00.000Z`, status: "absent" },
        { _id: "a3", employeeId: "e1", date: "2000-01-01T00:00:00.000Z", status: "present" },
      ],
    },
  });
  const screen = await render(<AttendanceOfficeScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByTestId("attendance-row-a1")).toBeTruthy());
  expect(getAttendanceMonth).toHaveBeenCalledWith(today.slice(0, 7));
  expect(screen.queryByTestId("attendance-row-a3")).toBeNull();
  expect(screen.getByText("Deepak Yadav")).toBeTruthy();
  expect(screen.getByText(/still on shift/)).toBeTruthy();
  expect(screen.getByTestId("attendance-day-next").props.accessibilityState.disabled).toBe(true);

  await fireEvent.press(screen.getByTestId("attendance-count-absent"));
  expect(screen.queryByTestId("attendance-row-a1")).toBeNull();
  expect(screen.getByTestId("attendance-row-a2")).toBeTruthy();
  expect(recordDayKey({ date: `${today}T00:00:00.000Z` })).toBe(today);
});

test("leave requests: everyone's with view_all, Waiting first", async () => {
  signedInAs("admin");
  listAllLeaves.mockResolvedValue({
    data: { data: [{ _id: "l1", employeeId: "e1", status: "pending", type: "unpaid", startDate: "2026-12-12", endDate: "2026-12-12" }, { _id: "l2", employeeId: "e2", status: "approved", type: "paid", startDate: "2026-12-01", endDate: "2026-12-01" }] },
  });
  const screen = await render(<LeaveApprovalsScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByTestId("team-leave-row-l1")).toBeTruthy());
  expect(listTeamLeaves).not.toHaveBeenCalled();
  expect(screen.queryByTestId("team-leave-row-l2")).toBeNull();
  expect(screen.getByTestId("team-leave-approve-l1")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("leave-approvals-view-decided"));
  expect(screen.getByTestId("team-leave-row-l2")).toBeTruthy();
});

test("payroll: each month's stage and net pay; a month opens person by person, flagged first", async () => {
  getPayrollPeriods.mockResolvedValue({
    data: { data: { year: 2026, years: [2026], rows: [{ month: 11, year: 2026, status: "approved", employeeCount: 8, grossTotal: 297000, deductionTotal: 0, netTotal: 297000 }, { month: 12, year: 2026, status: "review", employeeCount: 8, grossTotal: 297000, deductionTotal: 419, netTotal: 296581 }] } },
  });
  const screen = await render(<PayrollScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByText("₹2,96,581")).toBeTruthy());
  expect(screen.getByText("In review")).toBeTruthy();
  expect(screen.getAllByTestId(/^payroll-month-/).map((row) => row.props.testID)).toEqual(["payroll-month-12", "payroll-month-11"]);
  await fireEvent.press(screen.getByTestId("payroll-month-12"));
  expect(navigation.navigate).toHaveBeenCalledWith("PayrollMonth", { month: 12, year: 2026 });

  getPayrollReview.mockResolvedValue({
    data: {
      data: {
        status: "review",
        totals: { withRecord: 2, gross: 60000, deduction: 419, net: 59581, flagged: 1 },
        rows: [
          { employeeId: "e1", name: "Asha", netAmount: 30000, paidDays: 31, daysInMonth: 31, presentDays: 26, paidLeaveDays: 1, deduction: 0, anomalies: [] },
          { employeeId: "e2", name: "Zubin", netAmount: 29581, paidDays: 30, daysInMonth: 31, presentDays: 25, paidLeaveDays: 1, deduction: 419, anomalies: [{ code: "HAS_ADJUSTMENT", detail: "Carries 1 correction(s) from an earlier period" }] },
        ],
      },
    },
  });
  const month = await render(<PayrollMonthScreen navigation={navigation} route={{ params: { month: 12, year: 2026 } }} />);
  await waitFor(() => expect(month.getByText("₹59,581")).toBeTruthy());
  expect(month.getAllByTestId(/^payroll-person-/).map((row) => row.props.testID)).toEqual(["payroll-person-e2", "payroll-person-e1"]);
  expect(month.getByText("Carries 1 correction(s) from an earlier period")).toBeTruthy();
  expect(month.queryByText(/Approve|Mark paid/)).toBeNull();
});

test("reports show only what the role may see", async () => {
  signedInAs("manager", { leads: { view: true } });
  getAnalytics.mockImplementation(async (name) => ({
    data: { data: name === "leads-pipeline" ? [{ status: "new", count: 15 }, { status: "won", count: 3 }] : [{ month: "2026-12", totalLeads: 33, wonLeads: 3, conversionRate: 9.09 }] },
  }));
  const screen = await render(<ReportsScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByTestId("report-pipeline-bars-new")).toBeTruthy());
  expect(screen.getByText("15")).toBeTruthy();
  await waitFor(() => expect(screen.getByText("9.09%")).toBeTruthy());
  expect(screen.queryByTestId("report-payroll")).toBeNull();
  expect(getAnalytics).not.toHaveBeenCalledWith("payroll-cost-trend");
  expect(getAnalytics).not.toHaveBeenCalledWith("attendance-trend");
});
