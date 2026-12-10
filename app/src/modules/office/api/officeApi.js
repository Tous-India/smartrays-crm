import apiClient from "../../../api/apiClient";
import { API_PATHS } from "../../../constants/api.constants";

/**
 * Attendance, payroll and reports for the office (2026-12-10, app redesign
 * phase E) — the web's own read endpoints. Nothing here changes attendance,
 * payroll or how either is calculated.
 */

/** `GET /attendance/team?month=YYYY-MM` — the month's records the caller may see (team, or all). */
export function getAttendanceMonth(month) {
  return apiClient.get(API_PATHS.TEAM_ATTENDANCE, { params: { month } });
}

/** `GET /payroll/periods?year=` — each month's run: status, people, totals (payroll.run). */
export function getPayrollPeriods(year) {
  return apiClient.get(`${API_PATHS.PAYROLL}/periods`, { params: { year } });
}

/** `GET /payroll/period/review?month&year` — one month, person by person (payroll.run). */
export function getPayrollReview(month, year) {
  return apiClient.get(`${API_PATHS.PAYROLL}/period/review`, { params: { month, year } });
}

/** `GET /reports/analytics/<name>` — the dashboard's numbers. */
export function getAnalytics(name) {
  return apiClient.get(`/reports/analytics/${name}`);
}
