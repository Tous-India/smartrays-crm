import { SCREENS } from "../../constants/screens.constants";
import { FIELD_APP_ROLES } from "../../constants/roles.constants";
import useSessionStore from "../../store/sessionStore";

/**
 * Where a tapped notification lands (STEP 4). The `data` envelope is the
 * backend's push.service.js#fcmData: `type`, and the related entity's
 * `module` and `id`. Unknown types go Home — a tap must always land somewhere.
 *
 * Managers and admins (ManagerNavigator) land either inside MainTabs (a tab,
 * plus the screen in its stack) or, for the CRM screens added by the
 * 2026-12-10 redesign, on a screen of the role stack itself (`root: true`).
 * Field staff (EmployeeNavigator) have no tabs: see fieldRouteForNotification.
 */
export function routeForNotification(data = {}) {
  const { type, id } = data;
  const kind = typeof type === "string" ? type : "";

  if (kind === "service_assigned" && id) {
    return { name: SCREENS.SERVICES_TAB, params: { screen: SCREENS.SERVICE_DETAIL, params: { serviceId: id }, initial: false } };
  }

  if (kind === "service_assigned") {
    return { name: SCREENS.SERVICES_TAB };
  }

  // Customer complaints (2026-10-23): new, assigned to me, an update, a
  // send-back or a reminder → that complaint; the daily summary → the list.
  if (kind.startsWith("complaint_") && kind !== "complaint_daily_summary" && id) {
    return { name: SCREENS.SERVICES_TAB, params: { screen: SCREENS.COMPLAINT_DETAIL, params: { ticketId: id }, initial: false } };
  }

  if (kind.startsWith("complaint_")) {
    return { name: SCREENS.SERVICES_TAB, params: { screen: SCREENS.COMPLAINTS, initial: false } };
  }

  // AMC and system warranty reminders (2026-12-11, app B3): that contract /
  // that customer, on the role stack.
  if (kind === "amc_renewal_due" || kind === "amc_assigned") {
    return id ? { name: SCREENS.AMC_DETAIL, params: { amcId: id }, root: true } : { name: SCREENS.AMC_LIST, root: true };
  }

  if (kind === "warranty_ending" && id) {
    return { name: SCREENS.CUSTOMER_DETAIL, params: { customerId: id }, root: true };
  }

  // Live status (2026-10-23): someone's location is off / disconnected →
  // the Team tab's Live list, filtered to who needs attention.
  if (kind === "staff_location_alert") {
    return { name: SCREENS.TEAM_TAB, params: { screen: SCREENS.TEAM, params: { segment: "live", filter: "attention", openedAt: Date.now() } } };
  }

  // 2026-12-10: a request to decide → the leave requests; my own answer → my leave.
  if (kind === "leave_requested") {
    return { name: SCREENS.LEAVE_APPROVALS, root: true };
  }

  if (kind.startsWith("leave_")) {
    return { name: SCREENS.LEAVE_TAB };
  }

  // Leads (2026-12-10): new, assigned or follow-up due → that lead.
  if (kind.startsWith("lead_")) {
    return id ? { name: SCREENS.LEAD_DETAIL, params: { leadId: id }, root: true } : { name: SCREENS.LEADS, root: true };
  }

  // Expenses (2026-12-10): a claim to check → the office list; my own claim's answer → my expenses.
  if (kind === "expense_claimed") {
    return { name: SCREENS.EXPENSES_OFFICE, root: true };
  }

  if (kind.startsWith("expense_")) {
    return { name: SCREENS.ME_TAB, params: { screen: SCREENS.MY_EXPENSES, initial: false } };
  }

  // Project money due (2026-12-11) → that project, read only.
  if (kind === "project_payment_due" || kind === "project_assigned") {
    return id ? { name: SCREENS.PROJECT_DETAIL, params: { projectId: id }, root: true } : { name: SCREENS.PROJECTS, root: true };
  }

  // A team member's check-in, check-out or break → the day's attendance.
  if (kind.startsWith("attendance_")) {
    return { name: SCREENS.ATTENDANCE_OFFICE, root: true };
  }

  return { name: SCREENS.HOME };
}

/**
 * The field app's version (2026-12-10). Field staff and sales associates use
 * EmployeeNavigator: one stack, no tabs, big tiles — so each type maps to
 * one of its screens.
 */
export function fieldRouteForNotification(data = {}) {
  const { type, id } = data;
  const kind = typeof type === "string" ? type : "";

  // 2026-12-11 (app B3): the field app has the complaint and service screens
  // now — a notification about one opens it; the daily summary opens the
  // list; one without an id still opens My Work.
  if (kind === "service_assigned" && id) {
    return { name: SCREENS.SERVICE_DETAIL, params: { serviceId: id } };
  }

  if (kind === "complaint_daily_summary") {
    return { name: SCREENS.COMPLAINTS };
  }

  if (kind.startsWith("complaint_") && id) {
    return { name: SCREENS.COMPLAINT_DETAIL, params: { ticketId: id } };
  }

  if (kind === "service_assigned" || kind.startsWith("complaint_")) {
    return { name: SCREENS.MY_WORK };
  }

  if (kind === "amc_renewal_due" || kind === "amc_assigned") {
    return id ? { name: SCREENS.AMC_DETAIL, params: { amcId: id } } : { name: SCREENS.AMC_LIST };
  }

  if (kind === "warranty_ending" && id) {
    return { name: SCREENS.CUSTOMER_DETAIL, params: { customerId: id } };
  }

  if (kind.startsWith("leave_")) {
    return { name: SCREENS.FIELD_LEAVE };
  }

  // A claim to check (the accountant) → the office list, not my own claims.
  if (kind === "expense_claimed") {
    return { name: SCREENS.EXPENSES_OFFICE };
  }

  if (kind.startsWith("expense_")) {
    return { name: SCREENS.MY_EXPENSES };
  }

  if (kind.startsWith("lead_")) {
    return id ? { name: SCREENS.LEAD_DETAIL, params: { leadId: id } } : { name: SCREENS.LEADS };
  }

  // My own check-in, check-out, or the decision on a late one → my hours.
  if (kind.startsWith("attendance_")) {
    return { name: SCREENS.ATTENDANCE_HISTORY };
  }

  // The accountant (2026-12-11): project money due → that project.
  if (kind === "project_payment_due" || kind === "project_assigned") {
    return id ? { name: SCREENS.PROJECT_DETAIL, params: { projectId: id } } : { name: SCREENS.PROJECTS };
  }

  return { name: SCREENS.FIELD_HOME };
}

function isFieldRole(role) {
  return FIELD_APP_ROLES.includes(role);
}

function currentRole() {
  return useSessionStore.getState().user?.role || null;
}

/**
 * The same target as seen from ABOVE the tabs — the root navigator, or a
 * screen in the role stack such as Notifications (2026-10-23). React
 * Navigation only handles a tab name from inside the tabs; from up here it
 * has to go through MainTabs, or the tap does nothing.
 */
export function rootRouteForNotification(data = {}, role = currentRole()) {
  if (isFieldRole(role)) {
    return fieldRouteForNotification(data);
  }

  const target = routeForNotification(data);
  if (target.root) {
    return { name: target.name, params: target.params };
  }

  return { name: SCREENS.MAIN_TABS, params: { screen: target.name, params: target.params } };
}

/**
 * Navigates the given container ref to the notification's screen, when the
 * container is ready. A quit-state tap arrives before the navigator has
 * mounted; the caller retries then.
 */
export function navigateForNotification(navigationRef, data, role = currentRole()) {
  if (!navigationRef?.isReady?.()) {
    return false;
  }

  const target = rootRouteForNotification(data, role);
  navigationRef.navigate(target.name, target.params);

  return true;
}
