import { createBrowserRouter, createRoutesFromElements, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import RootRedirect from "./RootRedirect";
import MainLayout from "../layouts/MainLayout";
import WorkHubPage from "../modules/pwa/pages/WorkHubPage";
import MessagesPage from "../modules/pwa/pages/MessagesPage";
import MePage from "../modules/pwa/pages/MePage";
import WhoIsOffPage from "../pages/WhoIsOffPage";
import PortalLayout from "../layouts/PortalLayout";
import LoginPage from "../pages/LoginPage";
import ForgotPasswordPage from "../pages/ForgotPasswordPage";
import ResetPasswordPage from "../pages/ResetPasswordPage";
import DashboardPage from "../pages/DashboardPage";
import LeadsPage from "../pages/LeadsPage";
import LeadsBoardPage from "../pages/LeadsBoardPage";
import LeadDetailPage from "../pages/LeadDetailPage";
import AuditLogPage from "../modules/admin/components/AuditLogPage";
import DeletedItemsPage from "../modules/admin/components/DeletedItemsPage";
import CustomersPage from "../pages/CustomersPage";
import CustomerDetailPage from "../pages/CustomerDetailPage";
import ProjectDetailPage from "../pages/ProjectDetailPage";
import AttendancePage from "../pages/AttendancePage";
import AttendanceTeamPage from "../pages/AttendanceTeamPage";
import PayrollPage from "../pages/PayrollPage";
import PayslipDetailPage from "../pages/PayslipDetailPage";
// Tickets is DEFERRED from the UI, 2026-08-07 — see the routes below. It
// returns as "Complaints" (2026-10-22); one public complaint form (2026-10-23).
import ComplaintsPage from "../modules/complaint/components/ComplaintsPage";
import ComplaintDetailPage from "../modules/complaint/components/ComplaintDetailPage";
import PublicComplaintForm from "../modules/complaint/components/PublicComplaintForm";
import PublicComplaintStatus from "../modules/complaint/components/PublicComplaintStatus";
import VisitsPage from "../modules/visit/components/VisitsPage";
import AmcPage from "../modules/amc/components/AmcPage";
import LeadDetailReportPage from "../modules/reports/components/LeadDetailReportPage";
import PaymentsPage from "../pages/PaymentsPage";
import ProjectsPage from "../modules/project/components/ProjectsPage";
import ExpensesPage from "../modules/expense/components/ExpensesPage";
import ServicesPage from "../modules/service/components/ServicesPage";
import ReportsPage from "../pages/ReportsPage";
import SettingsPage from "../pages/SettingsPage";
import EmployeeLeavePage from "../pages/EmployeeLeavePage";
import EmployeeTeamPage from "../pages/EmployeeTeamPage";
import EmployeeProfilePage from "../pages/EmployeeProfilePage";
import UserDetailPage from "../pages/UserDetailPage";
import PortalHomePage from "../pages/PortalHomePage";
import NotFoundPage from "../pages/NotFoundPage";
import AppDownloadPage from "../modules/appDownload/AppDownloadPage";
import { ROUTE_PATHS } from "../constants/routePaths.constants";

/**
 * The full §8 route map. Per smartrays.md's fixed routing rule, this is the
 * only pattern used anywhere in the app: `createBrowserRouter` +
 * `createRoutesFromElements` — no data loaders/actions, no file-based
 * routing, no other router library.
 *
 * `/login` sits outside `ProtectedRoute` (public); everything else is
 * nested under it. `MainLayout` (staff dashboard shell, §7.13) and
 * `PortalLayout` (customer, no internal nav, §8) are separate layout routes
 * under the same auth gate.
 */
// Exported on its own (2026-12-03) so a test can mount the real route table
// in a memory router — `router` below is still the one the app uses.
export const appRoutes = createRoutesFromElements(
    <>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      {/* Public, no login — the one complaint form for every customer and
          its status page (2026-10-23). Short paths: pasted into WhatsApp/SMS. */}
      <Route path="/complaint" element={<PublicComplaintForm />} />
      <Route path="/complaint/status/:token" element={<PublicComplaintStatus />} />
      {/* A customer's own link with a code — the same form, prefilled (back 2026-10-23). */}
      <Route path="/c/:token" element={<PublicComplaintForm />} />
      {/* Public Android app download (2026-12-10): no login, noindex. */}
      <Route path={ROUTE_PATHS.APP_DOWNLOAD} element={<AppDownloadPage />} />

      <Route element={<ProtectedRoute />}>
        <Route index element={<RootRedirect />} />

        <Route element={<MainLayout />}>
          <Route path="dashboard" element={<DashboardPage />} />
          {/* Phone tabs (iPhone PWA, 18 Dec 2026); they work on a computer too. */}
          <Route path="work" element={<WorkHubPage />} />
          <Route path="messages" element={<MessagesPage />} />
          <Route path="me" element={<MePage />} />
          <Route path="who-is-off" element={<WhoIsOffPage />} />
          <Route path="leads" element={<LeadsPage />} />
          <Route path="leads/board" element={<LeadsBoardPage />} />
          {/* Admin only (14 Dec 2026). Deleted leads now live on the Deleted
              items page; the old address still works and opens its Leads tab. */}
          <Route path="leads/deleted" element={<Navigate to={`${ROUTE_PATHS.DELETED_ITEMS}?type=lead`} replace />} />
          <Route path="leads/:id" element={<LeadDetailPage />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="customers/:id" element={<CustomerDetailPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:id" element={<ProjectDetailPage />} />
          <Route path="attendance" element={<AttendancePage />} />
          <Route path="attendance/team" element={<AttendanceTeamPage />} />
          <Route path="payroll" element={<PayrollPage />} />
          <Route path="payroll/:id/payslip" element={<PayslipDetailPage />} />
          {/* Tickets DEFERRED from the UI 2026-08-07 — hidden, not removed.
              A core module in final-plan.md with a Customer Portal
              dependency; backend module/routes/model/data all untouched.
              Both pages were placeholders (`PlaceholderPage`), so they were
              deleted rather than commented out — restoring means recreating
              two 7-line files, re-adding their imports above, and
              uncommenting the nav block in `MainLayout.jsx`. */}
          <Route path="complaints" element={<ComplaintsPage />} />
          <Route path="complaints/:id" element={<ComplaintDetailPage />} />
          <Route path="amc" element={<AmcPage />} />
          <Route path="payments" element={<PaymentsPage />} />
          <Route path="expenses" element={<ExpensesPage />} />
          <Route path="services" element={<ServicesPage />} />
          <Route path="visits" element={<VisitsPage />} />
          <Route path="visits/:id" element={<VisitsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="reports/leads" element={<LeadDetailReportPage />} />
          {/* Bare /settings redirects to the Users tab — the sidebar's one
              flat "Settings" nav item links here. Both concrete routes
              render the same SettingsPage, which picks the active tab from
              the current path (§ sidebar redesign). */}
          <Route path="settings" element={<Navigate to={ROUTE_PATHS.SETTINGS_USERS} replace />} />
          <Route path="settings/permissions" element={<SettingsPage />} />
          {/* §7.39 — employee-facing routes. Admin/manager keep the combined
              tabbed Attendance page and are unaffected. */}
          <Route path="leave" element={<EmployeeLeavePage />} />
          <Route path="team" element={<EmployeeTeamPage />} />
          <Route path="profile" element={<EmployeeProfilePage />} />
          <Route path="settings/account" element={<SettingsPage />} />
          <Route path="settings/users" element={<SettingsPage />} />
          <Route path="settings/users/:id" element={<UserDetailPage />} />
          <Route path="settings/teams" element={<SettingsPage />} />
          {/* Admin only (14 Dec 2026) — each page shows "Not authorized" to anyone else, without fetching. */}
          <Route path="admin/audit-log" element={<AuditLogPage />} />
          <Route path="admin/deleted" element={<DeletedItemsPage />} />
        </Route>

        <Route element={<PortalLayout />}>
          <Route path="portal" element={<PortalHomePage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </>
);

export const router = createBrowserRouter(appRoutes);

export default router;
