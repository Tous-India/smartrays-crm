/**
 * Every top-level route path in the app, in one place, per §8 of
 * `.context/final-plan.md`. Import from here instead of hardcoding path
 * strings so a future path rename only touches one file.
 */
export const ROUTE_PATHS = {
  ROOT: "/",
  LOGIN: "/login",
  FORGOT_PASSWORD: "/forgot-password",
  // Public app download page (2026-12-10): no login, noindex.
  APP_DOWNLOAD: "/app",
  // Phone / installed-app tabs (iPhone PWA, 18 Dec 2026): Work hub, Messages, Me.
  WORK: "/work",
  MESSAGES: "/messages",
  ME: "/me",
  // Who's on leave, next 30 days — every member of staff (21 Dec 2026).
  WHO_IS_OFF: "/who-is-off",
  RESET_PASSWORD: "/reset-password",
  DASHBOARD: "/dashboard",
  LEADS: "/leads",
  LEADS_BOARD: "/leads/board",
  // Admin only (14 Dec 2026): soft-deleted leads, with Restore. Now redirects
  // to the Leads tab of DELETED_ITEMS below.
  LEADS_DELETED: "/leads/deleted",
  LEAD_DETAIL: "/leads/:id",
  CUSTOMERS: "/customers",
  CUSTOMER_DETAIL: "/customers/:id",
  PROJECTS: "/projects",
  PROJECT_DETAIL: "/projects/:id",
  ATTENDANCE: "/attendance",
  ATTENDANCE_TEAM: "/attendance/team",
  PAYROLL: "/payroll",
  PAYSLIP_DETAIL: "/payroll/:id/payslip",
  TRAVEL_LOGS: "/travel-logs",
  // Tickets DEFERRED from the UI 2026-08-07 — hidden, not removed. Unlike
  // AMC below, nothing references these any more (the nav block is commented
  // out and the Dashboard widget's link is gone), so they are commented out
  // rather than left live: an exported constant for a route that does not
  // exist is what let the AMC dead link survive unnoticed.
  // TICKETS: "/tickets",
  // TICKET_DETAIL: "/tickets/:id",
  // The standalone /amc PAGE was retired 2026-08-05 (AMC now lives on the
  // Customer Detail page) — this constant deliberately outlives its route
  // because `AmcRenewalsDueWidget` still references it, and that file has
  // uncommitted work from a concurrent session. Its "View all AMC records"
  // link needs repointing at /customers as a follow-up; see frontend/README.
  // Customer complaints (2026-10-22) — the Tickets backend, back in the UI.
  COMPLAINTS: "/complaints",
  // The AMC tab is back (owner, 2026-12-11) as a list of every AMC contract.
  AMC: "/amc",
  PAYMENTS: "/payments",
  EXPENSES: "/expenses",
  SERVICES: "/services",
  // Verified site visits (2026-10-22).
  VISITS: "/visits",
  REPORTS: "/reports",
  // Lead detailed report (11 Dec 2026).
  REPORTS_LEADS: "/reports/leads",
  // Bare `/settings` redirects to `SETTINGS_USERS` — the sidebar's single
  // flat "Settings" nav item links here; the two concrete routes below are
  // rendered as tabs on the same `SettingsPage`, not separate pages.
  SETTINGS: "/settings",
  SETTINGS_PERMISSIONS: "/settings/permissions",
  LEAVE: "/leave",
  TEAM: "/team",
  PROFILE: "/profile",
  SETTINGS_ACCOUNT: "/settings/account",
  SETTINGS_USERS: "/settings/users",
  SETTINGS_TEAMS: "/settings/teams",
  // A real standalone route (not a SettingsPage tab, unlike the three
  // above) — the first dedicated User Detail view (§7.32), consolidating
  // data already scattered across Attendance/Leave/Teams/Leads/Payroll/
  // Permissions onto one page.
  USER_DETAIL: "/settings/users/:id",
  PORTAL: "/portal",
  // Admin only (14 Dec 2026): who created / edited / deleted / restored what,
  // and every deleted lead, customer, payment and user with Restore.
  AUDIT_LOG: "/admin/audit-log",
  DELETED_ITEMS: "/admin/deleted",
};
