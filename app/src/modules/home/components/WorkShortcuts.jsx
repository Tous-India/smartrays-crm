import SectionTitle from "../../../components/SectionTitle";
import QuickActionGrid from "../../../components/QuickAction";
import { can, canAny } from "../../../hooks/useMyPermissions";
import { SCREENS } from "../../../constants/screens.constants";
import { canSeeProjects } from "../../money/projects.utils";
import { markT, t } from "../../../i18n";

/**
 * The CRM on the phone: one entry per part of the CRM this person may open —
 * the same permissions as the web's sidebar (admins see all). Home draws
 * them as Quick actions (2026-12-12, app redesign v2: a neat 4-column grid
 * of small navy icon buttons, no coloured tiles); the Work and Money tabs
 * list them as rows (HubScreen, tabs.config.js HUB_KEYS).
 *
 * `section` groups the Work tab's rows; `tone` is no longer drawn (one
 * colour for every action) and stays only for old callers.
 */
export const SHORTCUTS = [
  // 2026-12-12: Services, the first row of the office Work tab (always there, as the old Service tab was).
  { key: "services", label: markT("Services"), icon: "list-outline", section: "service", screen: SCREENS.SERVICES_TAB, params: { screen: SCREENS.SERVICES, initial: false }, allowed: () => true },
  // Complaints live in the Work tab's stack, so the entry opens it there.
  {
    key: "complaints",
    label: markT("Complaints"),
    icon: "alert-circle-outline",
    section: "service",
    screen: SCREENS.SERVICES_TAB,
    params: { screen: SCREENS.COMPLAINTS, initial: false },
    allowed: (p) => canAny(p, "complaints", ["assign", "view_all"]),
  },
  { key: "amc", label: markT("AMC"), icon: "shield-checkmark-outline", section: "service", screen: SCREENS.AMC_LIST, allowed: (p) => can(p, "amc", "view") },
  // Whoever sends people out (services.create) sees the day's visits.
  { key: "visits", label: markT("Site visits"), icon: "location-outline", section: "service", screen: SCREENS.SITE_VISITS, allowed: (p) => can(p, "services", "create") },
  { key: "leads", label: markT("Leads"), icon: "funnel-outline", section: "sales", screen: SCREENS.LEADS, allowed: (p) => can(p, "leads", "view") },
  { key: "customers", label: markT("Customers"), icon: "business-outline", section: "sales", screen: SCREENS.CUSTOMERS, allowed: (p) => can(p, "customers", "view") },
  // Money (phase D).
  { key: "payments", label: markT("Payments"), icon: "wallet-outline", section: "money", screen: SCREENS.PAYMENTS, allowed: (p) => can(p, "payments", "view") },
  {
    key: "expenses",
    label: markT("Claims"),
    icon: "receipt-outline",
    section: "money",
    screen: SCREENS.EXPENSES_OFFICE,
    allowed: (p) => canAny(p, "expenses", ["view_all", "view_team"]),
  },
  {
    key: "money",
    label: markT("Money In vs Out"),
    icon: "swap-vertical-outline",
    section: "money",
    screen: SCREENS.MONEY,
    allowed: (p) => can(p, "expenses", "view_all") && can(p, "payments", "view"),
  },
  // Project money, read only (2026-12-11, owner Part 3).
  { key: "projects", label: markT("Projects"), icon: "construct-outline", section: "money", screen: SCREENS.PROJECTS, allowed: (p) => canSeeProjects(p) },
  // People (phase E). 2026-12-12: the team, inside Work (the Team tab left the bar).
  { key: "team", label: markT("Team"), icon: "people-outline", section: "office", screen: SCREENS.SERVICES_TAB, params: { screen: SCREENS.TEAM, initial: false }, allowed: () => true },
  { key: "attendance", label: markT("Attendance"), icon: "time-outline", section: "office", screen: SCREENS.ATTENDANCE_OFFICE, allowed: (p) => canAny(p, "attendance", ["view_team", "view_all"]) },
  { key: "leave", label: markT("Leave requests"), icon: "calendar-outline", section: "office", screen: SCREENS.LEAVE_APPROVALS, allowed: (p) => canAny(p, "leave", ["view_team", "view_all"]) },
  { key: "payroll", label: markT("Payroll"), icon: "cash-outline", section: "money", screen: SCREENS.PAYROLL_OFFICE, allowed: (p) => can(p, "payroll", "run") },
  {
    key: "reports",
    label: markT("Reports"),
    icon: "bar-chart-outline",
    section: "office",
    screen: SCREENS.REPORTS,
    allowed: (p) => can(p, "leads", "view") || canAny(p, "attendance", ["view_team", "view_all"]),
  },
];

/**
 * Opens a shortcut with its own copy of the params, on every tap: React
 * Navigation ignores a params object it has already used, so the shared one
 * above worked once and then left the Work tab on whatever it had open.
 */
export function openShortcut(navigate, shortcut) {
  navigate(shortcut.screen, shortcut.params ? { ...shortcut.params } : undefined);
}

export function visibleShortcuts(permissions) {
  return SHORTCUTS.filter((shortcut) => shortcut.allowed(permissions));
}

/** Home's quick actions: the shortcuts this person may open, as a 4-column grid. */
function WorkShortcuts({ permissions, onOpen }) {
  const shortcuts = visibleShortcuts(permissions);
  if (shortcuts.length === 0) return null;

  return (
    <>
      <SectionTitle title={t("Quick actions")} />
      <QuickActionGrid
        testID="home-shortcuts"
        actions={shortcuts.map((shortcut) => ({
          key: shortcut.key,
          icon: shortcut.icon,
          label: t(shortcut.label),
          onPress: () => openShortcut(onOpen, shortcut),
          testID: `home-shortcut-${shortcut.key}`,
        }))}
      />
    </>
  );
}

export default WorkShortcuts;
