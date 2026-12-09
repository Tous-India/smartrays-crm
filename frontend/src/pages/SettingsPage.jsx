import { Tabs, Result } from "antd";
import { useLocation, useNavigate } from "react-router-dom";
import useSessionStore from "../store/sessionStore";
import { can } from "../utils/permission.utils";
import { ROUTE_PATHS } from "../constants/routePaths.constants";
import UserManagementPage from "../modules/user/components/UserManagementPage";
import TeamManagementPage from "../modules/team/components/TeamManagementPage";
import PermissionManagementPage from "../modules/permission/components/PermissionManagementPage";
import AccountSecurityPage from "../modules/auth/components/AccountSecurityPage";
import EmployeeSettingsPage from "./EmployeeSettingsPage";
import PageHeader from "../components/ui/PageHeader";

/**
 * `/settings/users` and `/settings/permissions` both render this one page —
 * User Management and Permissions are tabs on a single Settings page rather
 * than two routes reached via a sidebar submenu (§ sidebar redesign,
 * replacing the earlier collapsible-submenu approach). The URL itself still
 * deep-links to a specific tab (`activeKey` derived from the current path,
 * `onChange` navigates) — only the SIDEBAR interaction changed, not the
 * route map.
 */
function SettingsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useSessionStore((state) => state.user);

  const canViewUsers = can(user, "users", "view_all") || can(user, "users", "view_team");
  const canManagePermissions = can(user, "permissions", "manage");
  // Either grant opens the Teams tab (2026-08-05); which of the two the
  // caller holds decides whether it renders read-only — see
  // `TeamManagementPage`, which makes that call itself.
  const canSeeTeams = can(user, "teams", "manage") || can(user, "teams", "view_team");

  // §7.39 — an employee's Settings is their own read-only role/permissions
  // plus Account, not a tab set of administrative screens they can't use.
  if (user?.role === "employee") {
    return <EmployeeSettingsPage />;
  }

  const items = [
    // Account is available to EVERY signed-in user — 2FA and password change
    // are personal security settings, not administrative ones.
    {
      key: ROUTE_PATHS.SETTINGS_ACCOUNT,
      label: "Account",
      children: <AccountSecurityPage />,
    },
    canViewUsers && {
      key: ROUTE_PATHS.SETTINGS_USERS,
      label: "User Management",
      children: <UserManagementPage />,
    },
    canSeeTeams && {
      key: ROUTE_PATHS.SETTINGS_TEAMS,
      label: "Teams",
      children: <TeamManagementPage />,
    },
    canManagePermissions && {
      key: ROUTE_PATHS.SETTINGS_PERMISSIONS,
      label: "Permissions",
      children: <PermissionManagementPage />,
    },
  ].filter(Boolean);

  if (items.length === 0) {
    return (
      <Result status="403" title="Not authorized" subTitle="You do not have permission to view Settings." />
    );
  }

  // Falls back to whichever tab IS visible when the current path doesn't
  // match any rendered tab's key (e.g. a stale bookmark/link to a tab this
  // particular user no longer holds the grant for) — AntD's `Tabs` renders
  // blank content for an `activeKey` with no matching item otherwise.
  const activeKey = items.some((item) => item.key === location.pathname)
    ? location.pathname
    : items[0].key;

  return (
    <>
      <PageHeader
        title="Settings"
        description="Your account, the people who use the CRM, their teams and what each of them can do."
        className="!mb-2"
      />
      <Tabs activeKey={activeKey} onChange={(key) => navigate(key)} items={items} />
    </>
  );
}

export default SettingsPage;
