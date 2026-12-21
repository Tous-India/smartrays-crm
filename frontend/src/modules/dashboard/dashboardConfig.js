import LeadsPipelineWidget from "./widgets/LeadsPipelineWidget";
import LeadsFollowUpWidget from "./widgets/LeadsFollowUpWidget";
import LeadsHotWidget from "./widgets/LeadsHotWidget";
import CustomersOverviewWidget from "./widgets/CustomersOverviewWidget";
import CustomersRecentWidget from "./widgets/CustomersRecentWidget";
import LeavePendingRequestsWidget from "./widgets/LeavePendingRequestsWidget";
import TicketsOpenWidget from "./widgets/TicketsOpenWidget";
import MyServicesWidget from "./widgets/MyServicesWidget";
import TeamServicesWidget from "./widgets/TeamServicesWidget";
import LiveStaffWidget from "./widgets/LiveStaffWidget";
// UI redesign 2026-12 — the owner's "my business today" set.
import MoneyKpisWidget from "./widgets/MoneyKpisWidget";
import NewLeadsKpiWidget from "./widgets/NewLeadsKpiWidget";
import OpenComplaintsKpiWidget from "./widgets/OpenComplaintsKpiWidget";
import StaffCheckedInKpiWidget from "./widgets/StaffCheckedInKpiWidget";
import MoneyInOutChartWidget from "./widgets/MoneyInOutChartWidget";
import TodayVisitsWidget from "./widgets/TodayVisitsWidget";
import ExpenseClaimsPendingWidget from "./widgets/ExpenseClaimsPendingWidget";
import MyDayWidget from "./widgets/MyDayWidget";
import MyLeaveWidget from "./widgets/MyLeaveWidget";
import WhoIsOffWidget from "./widgets/WhoIsOffWidget";
import MyClaimsWidget from "./widgets/MyClaimsWidget";
import ComingUpWidget from "./widgets/ComingUpWidget";

/**
 * Declarative widget catalog — a role → ordered list of `{ widget, size }`,
 * not a runtime plugin/registry. There's no precedent for a registration
 * mechanism anywhere else in this codebase (the permission system itself is a
 * static constants object, `PERMISSION_REGISTRY`, not something modules
 * register into at runtime).
 *
 * `size` (UI redesign 2026-12) says where the widget sits:
 *   kpi   the top row of KPI tiles (a KPI widget may render more than one tile)
 *   wide  two thirds of the main grid from `xl` (full width below `md`)
 *   side  one third from `xl`, half from `md`
 *   full  the whole width
 * Order is reading order; the grid packs densely, so a widget that renders
 * nothing leaves no hole.
 *
 * This list only decides which widgets are CANDIDATES for a role — each
 * widget still independently re-checks its own real permission via
 * `usePermission` before rendering anything (see each widget file's own
 * comment). That's deliberate defense in depth: a specific user's
 * permissions can be overridden away from their role's template defaults at
 * any time (§7.12's per-user override), so the config alone picking
 * candidates by role can't be trusted as the only gate — same principle
 * already applied everywhere else permission-gating shows up in this app
 * (`PermissionGate`/`usePermission`, `MainLayout`'s nav filtering).
 *
 * **Adding a widget:**
 * 1. Write the widget component under `widgets/` — self-contained, fetches
 *    its own data via that module's existing API functions (reuse the same
 *    scoped fetch its list page already calls — never a new unscoped
 *    query), renders its own loading/error/empty states (WidgetCard / KpiCard
 *    give these), and gates itself internally with `usePermission`.
 * 2. Import it above.
 * 3. Add `{ widget, size }` to whichever role arrays below should see it.
 *
 * No other file needs to change — `DashboardPage.jsx` just renders whatever
 * `getDashboardWidgetsForRole` returns.
 */
const kpi = (widget) => ({ widget, size: "kpi" });
const wide = (widget) => ({ widget, size: "wide" });
const side = (widget) => ({ widget, size: "side" });

export const DASHBOARD_WIDGETS_BY_ROLE = {
  // Owner's order (2026-12-10). Removed as duplicates or low value: Payments
  // This Month (= the Money In tile), Present Today (= Staff checked in),
  // Hot Leads, Customers Overview, Recently Added Customers. AMC renewals
  // and Payroll status are one small "Coming up" card.
  admin: [
    kpi(MoneyKpisWidget),
    kpi(NewLeadsKpiWidget),
    kpi(OpenComplaintsKpiWidget),
    kpi(StaffCheckedInKpiWidget),
    wide(MoneyInOutChartWidget),
    // Live staff (2026-10-23) — the live map one click from the dashboard.
    side(LiveStaffWidget),
    // Who's on leave (21 Dec 2026), every role; hidden when nobody is off.
    side(WhoIsOffWidget),
    wide(TicketsOpenWidget),
    side(LeavePendingRequestsWidget),
    wide(TodayVisitsWidget),
    side(ExpenseClaimsPendingWidget),
    wide(LeadsPipelineWidget),
    side(LeadsFollowUpWidget),
    // Services (§7.72) — the SAME component as the manager's, at admin scope:
    // the server returns everyone's open items and the widget only lists
    // the five most urgent of what it is given.
    wide(TeamServicesWidget),
    side(ComingUpWidget),
  ],
  // Manager: the same layout and the same removals, team-scoped by the
  // server. NOT Leave/Payments/Payroll, which are deliberately admin-only per
  // §5's matrix (Payments/Payroll have no manager tier at all, unlike every
  // other workforce module). The money tiles and chart self-gate on
  // expenses.view_all + payments.view, which a default manager does not
  // hold. Expense claims are the manager's team's (expenses.view_team +
  // approve by default). "Coming up" shows only its AMC row for a manager.
  manager: [
    kpi(MoneyKpisWidget),
    kpi(NewLeadsKpiWidget),
    kpi(OpenComplaintsKpiWidget),
    kpi(StaffCheckedInKpiWidget),
    // A default manager has no money chart and no complaints card (both
    // self-gate), so the pairs are built from what a manager does see:
    // visits + live staff, claims (wide, so names and dates are not cut
    // off) + Coming up, pipeline + follow-ups, then services. When the
    // chart or complaints card does show, the dense grid backfills the
    // live staff card beside it.
    wide(MoneyInOutChartWidget),
    wide(TodayVisitsWidget),
    side(LiveStaffWidget),
    side(WhoIsOffWidget),
    wide(TicketsOpenWidget),
    wide(ExpenseClaimsPendingWidget),
    side(ComingUpWidget),
    wide(LeadsPipelineWidget),
    side(LeadsFollowUpWidget),
    // Services (§7.72) — team + own open work, the five most urgent.
    wide(TeamServicesWidget),
  ],
  // Sales Associates hold full "own" CRUD on both Leads and Customers by
  // default (§5's permission matrix) — own-scoped automatically since every
  // widget reuses each module's own server-side-scoped fetch. The
  // operational widgets (Attendance/Leave/Tickets/AMC/Payments/Payroll) are
  // admin/manager-only by nature; their own day, leave and claims are theirs.
  sales_associate: [
    kpi(NewLeadsKpiWidget),
    wide(LeadsPipelineWidget),
    side(LeadsFollowUpWidget),
    wide(MyServicesWidget),
    side(MyDayWidget),
    side(WhoIsOffWidget),
    side(LeadsHotWidget),
    side(CustomersOverviewWidget),
    side(CustomersRecentWidget),
    side(MyLeaveWidget),
    side(MyClaimsWidget),
  ],
  // Employee: today's status, my work (Services §7.72 — open work assigned to
  // me, most urgent first, with inline completion), my leave, my claims.
  // Each self-gates; with no grants at all the page shows its "no widgets"
  // message.
  employee: [side(MyDayWidget), side(WhoIsOffWidget), wide(MyServicesWidget), side(MyLeaveWidget), side(MyClaimsWidget)],
  // Accountant (owner, Part 3, 2026-12-11): money first — the in/out tiles
  // and chart over project money, claims waiting to be checked, then
  // payroll status ("Coming up") and their own day, leave and claims. Each
  // widget self-gates on the accountant's own grants.
  accountant: [
    kpi(MoneyKpisWidget),
    wide(MoneyInOutChartWidget),
    side(ComingUpWidget),
    wide(ExpenseClaimsPendingWidget),
    side(MyDayWidget),
    side(WhoIsOffWidget),
    side(MyLeaveWidget),
    side(MyClaimsWidget),
  ],
  // The Customer Portal role never renders this page at all (`PortalLayout`
  // + `PortalHomePage` instead, see `RootRedirect`) — kept here for
  // completeness/documentation, not because it's reachable today.
  customer: [],
};

export function getDashboardWidgetsForRole(role) {
  return DASHBOARD_WIDGETS_BY_ROLE[role] || [];
}
