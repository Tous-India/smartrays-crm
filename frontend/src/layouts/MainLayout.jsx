import { useEffect, useMemo, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Layout, Menu, Badge, Button, Tooltip } from "antd";
import {
  SettingOutlined,
  DashboardOutlined,
  RiseOutlined,
  TeamOutlined,
  CalendarOutlined,
  FileDoneOutlined,
  WalletOutlined,
  CreditCardOutlined,
  ProjectOutlined,
  AccountBookOutlined,
  BarChartOutlined,
  IdcardOutlined,
  CheckSquareOutlined,
  CustomerServiceOutlined,
  EnvironmentOutlined,
  ShopOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  MobileOutlined,
  SafetyCertificateOutlined,
  HistoryOutlined,
  RestOutlined,
} from "@ant-design/icons";
import useSessionStore from "../store/sessionStore";
import { can, canViewOwnPayslips } from "../utils/permission.utils";
import useSidebarBadgeCounts from "../hooks/useSidebarBadgeCounts";
import { useAssignedWork } from "../hooks/useAssignedWork";
import { ROUTE_PATHS } from "../constants/routePaths.constants";
import BrandLogo from "../components/BrandLogo";
import EditProfileModal from "../modules/user/components/EditProfileModal";
import { layout } from "../theme/tokens";
import LiveClock from "./LiveClock";
import HeaderAttendanceControl from "./HeaderAttendanceControl";
import HeaderUserControls from "./HeaderUserControls";
import PhoneTabBar from "./PhoneTabBar";
import PushPromptBanner from "../modules/notification/components/PushPromptBanner";
import { NavItemsContext } from "./NavItemsContext";
import { leaveTabTarget, TAB_BAR_HEIGHT, usePhoneShell } from "./phoneShell";

const { Header, Sider, Content } = Layout;

const SIDER_WIDTH = layout.siderWidth;
const SIDER_COLLAPSED_WIDTH = layout.siderCollapsedWidth;
const COLLAPSE_STORAGE_KEY = "smartrays.sidebar.collapsed";

/**
 * Picks which nav key should render "selected," matching on the LONGEST
 * key that's either an exact match or a real path segment prefix of the
 * current location (`/leads/board`/`/leads/:id` all still highlight the
 * `/leads` item; the `/` boundary stops a hypothetical `/lead` matching `/leads`).
 */
function resolveSelectedKey(pathname, candidateKeys) {
  const matches = candidateKeys.filter((key) => pathname === key || pathname.startsWith(`${key}/`));
  if (matches.length === 0) {
    return null;
  }
  return matches.reduce((longest, key) => (key.length > longest.length ? key : longest));
}

function readCollapsedPreference() {
  try {
    return window.localStorage.getItem(COLLAPSE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * The one shell every non-customer role shares (§7.13). Nav items are
 * composed by role + permission with the same `can()` check `PermissionGate`
 * uses (UI convenience only — the backend enforces access on every request).
 *
 * UI redesign 2026-12 (visual only — the items, their permission checks,
 * badges and links are unchanged):
 * - **Sidebar:** deep navy with the white logo, items grouped into Sales,
 *   Customers, Money, Team and Admin; the active item is a soft white pill
 *   with a green bar. On desktop it collapses to icons (the choice is kept
 *   in localStorage); collapsed, a badge count becomes a dot on the icon and
 *   the label shows as a tooltip.
 * - **Mobile (< lg):** the same Sider becomes an off-canvas drawer with a
 *   backdrop; Ant's zero-width trigger is restyled as the top bar's menu
 *   button, and the drawer closes on any route change (tap, back/forward).
 * - **Top bar:** white, with the current section and page, the live clock,
 *   attendance control (not for admin, §7.4c), notifications and profile.
 *   There is no global search endpoint, so there is no search box.
 * - **Content:** the dashboard sits straight on the canvas as cards; every
 *   other page sits in one white surface, so pages not yet restyled still
 *   read correctly.
 */
function MainLayout() {
  const user = useSessionStore((state) => state.user);
  const logout = useSessionStore((state) => state.logout);
  const navigate = useNavigate();
  const location = useLocation();
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);

  // Mobile drawer open/closed (`collapsed` = closed) and the desktop
  // icons-only preference are separate, so closing the drawer on a phone
  // never collapses the desktop sidebar and vice versa.
  const [collapsed, setCollapsed] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(readCollapsedPreference);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  // iPhone PWA, Step 2 (18 Dec 2026): phone size or installed app → bottom
  // tabs instead of the sidebar, like the Android app.
  const isPhoneShell = usePhoneShell();

  useEffect(() => {
    // The "Update available" bar sits above the tab bar.
    document.documentElement.style.setProperty("--app-bottom-nav", isPhoneShell ? `${TAB_BAR_HEIGHT}px` : "0px");
  }, [isPhoneShell]);

  useEffect(() => {
    if (isMobileViewport) {
      setCollapsed(true);
    }
    // `location.pathname` only: a real route change (tap, back/forward,
    // programmatic navigate), not a search-param update within a page.
  }, [location.pathname, isMobileViewport]);

  function toggleDesktopCollapsed() {
    setDesktopCollapsed((value) => {
      try {
        window.localStorage.setItem(COLLAPSE_STORAGE_KEY, value ? "0" : "1");
      } catch {
        // private mode — the preference just isn't remembered
      }
      return !value;
    });
  }

  // Every signed-in user reaches Settings — it holds their own Account (2FA,
  // password). Which TABS appear inside is still permission-gated.
  const canViewSettings = true;

  // Work assigned to me, per kind (18 Dec 2026): a module I may not browse
  // still appears when something in it is mine.
  const { counts: assigned } = useAssignedWork();
  const canViewLeads = can(user, "leads", "view") || assigned.leads > 0;
  // Employees get a narrower, self-service nav (§7.39).
  const isEmployee = user?.role === "employee";
  // Leave link (app parity B0, 2026-12-11): every role whose Attendance page
  // has no Leave tab — employee, sales associate, accountant — needs its own
  // way to apply. Admin and team managers have Leave inside Attendance.
  const needsOwnLeaveLink = Boolean(user) && user.role !== "admin" && !can(user, "attendance", "view_team");
  // Customer complaints: every staff member may be assigned one ("My
  // complaints"); assigners see them all ("Complaints").
  const canViewComplaints = Boolean(user) && user.role !== "customer";
  const isComplaintAssigner = can(user, "complaints", "assign") || can(user, "complaints", "view_all");
  const { newLeadsCount, pendingLeaveCount, newComplaintsCount } = useSidebarBadgeCounts({
    canViewLeads,
    canViewComplaints,
  });

  const isIconsOnly = !isMobileViewport && desktopCollapsed;

  const { menuItems, flatItems } = useMemo(() => {
    // Same items, permission checks and badges as before the redesign —
    // only grouped. Badge sources: Leads = unread lead_created/lead_assigned
    // (§7.29; clicking does NOT mark read, §7.43); Attendance = leave
    // notifications (Leave lives inside /attendance since 2026-08-05);
    // Complaints = unread complaint notifications.
    const groups = [
      {
        key: "overview",
        items: [{ key: ROUTE_PATHS.DASHBOARD, label: "Dashboard", icon: <DashboardOutlined />, show: true }],
      },
      {
        key: "sales",
        label: "Sales",
        items: [{ key: ROUTE_PATHS.LEADS, label: "Leads", icon: <RiseOutlined />, show: canViewLeads, badgeCount: newLeadsCount }],
      },
      {
        key: "customers",
        label: "Customers",
        items: [
          { key: ROUTE_PATHS.CUSTOMERS, label: "Customers", icon: <ShopOutlined />, show: can(user, "customers", "view") },
          // Services (§7.72) and verified site visits share the services.view grant.
          // 18 Dec 2026: also shown to anyone with work assigned there, without the grant.
          { key: ROUTE_PATHS.SERVICES, label: "Services", icon: <CheckSquareOutlined />, show: can(user, "services", "view") || assigned.services + assigned.visits > 0 },
          { key: ROUTE_PATHS.VISITS, label: "Site visits", icon: <EnvironmentOutlined />, show: can(user, "services", "view") || assigned.visits > 0 },
          // AMC contracts (owner, 2026-12-11).
          { key: ROUTE_PATHS.AMC, label: "AMC", icon: <SafetyCertificateOutlined />, show: can(user, "amc", "view") || assigned.amc > 0 },
          {
            key: ROUTE_PATHS.COMPLAINTS,
            label: isComplaintAssigner ? "Complaints" : "My complaints",
            icon: <CustomerServiceOutlined />,
            show: canViewComplaints,
            badgeCount: newComplaintsCount,
          },
        ],
      },
      {
        key: "money",
        label: "Money",
        items: [
          // Projects tab (owner, Part 3, 2026-12-11).
          { key: ROUTE_PATHS.PROJECTS, label: "Projects", icon: <ProjectOutlined />, show: (can(user, "projects", "view") && (can(user, "projects", "create") || can(user, "payments", "view"))) || assigned.projects > 0 },
          { key: ROUTE_PATHS.PAYMENTS, label: "Payments", icon: <CreditCardOutlined />, show: can(user, "payments", "view") },
          {
            // The general Expenses tab is gone (owner, Part 3): spending is
            // entered inside a project. What stays is staff claims.
            key: ROUTE_PATHS.EXPENSES,
            label: "Claims",
            icon: <AccountBookOutlined />,
            show: ["view", "view_team", "view_all", "create"].some((action) => can(user, "expenses", action)),
          },
          { key: ROUTE_PATHS.PAYROLL, label: "Payroll", icon: <WalletOutlined />, show: canViewOwnPayslips(user) || can(user, "payroll", "run") },
        ],
      },
      {
        key: "team",
        label: "Team",
        items: [
          { key: ROUTE_PATHS.ATTENDANCE, label: "Attendance", icon: <CalendarOutlined />, show: true, badgeCount: pendingLeaveCount },
          // §7.39 employee-only destinations (Leave is a tab of Attendance for admin/manager).
          { key: ROUTE_PATHS.LEAVE, label: "Leave", icon: <FileDoneOutlined />, show: needsOwnLeaveLink },
          { key: ROUTE_PATHS.TEAM, label: "Team", icon: <TeamOutlined />, show: isEmployee },
          { key: ROUTE_PATHS.PROFILE, label: "Profile", icon: <IdcardOutlined />, show: isEmployee },
        ],
      },
      {
        key: "admin",
        label: isEmployee ? "More" : "Admin",
        items: [
          { key: ROUTE_PATHS.REPORTS, label: "Reports", icon: <BarChartOutlined />, show: true },
          // The public Android download page (2026-12-10), for everyone.
          { key: ROUTE_PATHS.APP_DOWNLOAD, label: "Get the mobile app", icon: <MobileOutlined />, show: true },
          {
            // Keyed to the bare `/settings` prefix so the item stays selected on
            // every Settings tab; links to the tab this role lands on.
            key: ROUTE_PATHS.SETTINGS,
            label: "Settings",
            icon: <SettingOutlined />,
            show: canViewSettings,
            to: isEmployee || user?.role === "accountant" ? ROUTE_PATHS.SETTINGS_ACCOUNT : ROUTE_PATHS.SETTINGS_USERS,
          },
          // The admin ROLE only (14 Dec 2026), whatever the permission template says.
          { key: ROUTE_PATHS.AUDIT_LOG, label: "Audit log", icon: <HistoryOutlined />, show: user?.role === "admin" },
          { key: ROUTE_PATHS.DELETED_ITEMS, label: "Deleted items", icon: <RestOutlined />, show: user?.role === "admin" },
        ],
      },
    ];

    const toMenuItem = (item) => ({
      key: item.key,
      icon: item.badgeCount ? (
        <Badge dot={isIconsOnly} count={isIconsOnly ? undefined : 0} offset={[2, 0]}>
          {item.icon}
        </Badge>
      ) : (
        item.icon
      ),
      title: item.label,
      label: (
        <Link to={item.to || item.key} className="flex items-center justify-between gap-2">
          <span className="truncate">{item.label}</span>
          {Boolean(item.badgeCount) && <Badge count={item.badgeCount} size="small" className="app-nav-badge" />}
        </Link>
      ),
    });

    const visibleGroups = groups
      .map((group) => ({ ...group, items: group.items.filter((item) => item.show) }))
      .filter((group) => group.items.length > 0);

    const flat = visibleGroups.flatMap((group) => group.items.map((item) => ({ ...item, group: group.label })));
    const items = isIconsOnly
      ? flat.map(toMenuItem)
      : visibleGroups.map((group) =>
          group.label
            ? { type: "group", key: `group-${group.key}`, label: group.label, children: group.items.map(toMenuItem) }
            : { type: "group", key: `group-${group.key}`, children: group.items.map(toMenuItem) }
        );

    return { menuItems: items, flatItems: flat };
  }, [user, canViewLeads, canViewComplaints, canViewSettings, isComplaintAssigner, isEmployee, needsOwnLeaveLink, newLeadsCount, pendingLeaveCount, newComplaintsCount, isIconsOnly, assigned]);

  const selectedKey = resolveSelectedKey(
    location.pathname,
    flatItems.map((item) => item.key)
  );
  const selectedKeys = selectedKey ? [selectedKey] : [];
  const current = flatItems.find((item) => item.key === selectedKey);

  async function handleLogout() {
    await logout();
    navigate(ROUTE_PATHS.LOGIN);
  }

  const contentOffset = isPhoneShell || isMobileViewport ? 0 : isIconsOnly ? SIDER_COLLAPSED_WIDTH : SIDER_WIDTH;
  const leaveTo = leaveTabTarget(user, needsOwnLeaveLink);
  const isDashboard = location.pathname === ROUTE_PATHS.DASHBOARD;
  const isDrawerOpen = isMobileViewport && !collapsed;
  // The phone hubs are lists of cards straight on the canvas, like the dashboard.
  const isPhoneHub = [ROUTE_PATHS.WORK, ROUTE_PATHS.MESSAGES, ROUTE_PATHS.ME].includes(location.pathname);
  const navContext = useMemo(() => ({ flatItems, leaveTo, isPhoneShell, onSignOut: handleLogout, onEditProfile: () => setIsEditProfileOpen(true) }), [flatItems, leaveTo, isPhoneShell]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Layout className="min-h-screen !bg-canvas">
      {!isPhoneShell && (
      <Sider
        width={SIDER_WIDTH}
        breakpoint="lg"
        collapsedWidth={isMobileViewport ? 0 : SIDER_COLLAPSED_WIDTH}
        collapsed={isMobileViewport ? collapsed : desktopCollapsed}
        onCollapse={(value, type) => {
          // Ant reports its own breakpoint change as "responsive" — that is
          // the mobile drawer starting closed; a trigger tap toggles it.
          if (type === "responsive" || isMobileViewport) setCollapsed(value);
        }}
        onBreakpoint={setIsMobileViewport}
        className={`app-sider ${isDrawerOpen ? "app-sider-open" : ""}`}
        style={{ position: "fixed", insetInlineStart: 0, top: 0, bottom: 0, height: "100vh", zIndex: 40 }}
      >
        {/* The sidebar is navy from top to bottom; the original colour logo sits on
            a small white rounded badge inside it, so its navy and green stay
            visible (owner decision 2026-12-10, replacing a full-width white
            strip that merged with the white top bar). Collapsed: the colour "S"
            mark on a small white square, same style. */}
        <div className={`shrink-0 ${isIconsOnly ? "px-3 pb-3 pt-3" : "px-4 pb-4 pt-4"}`}>
          <div
            data-testid="sider-logo"
            className={`flex items-center justify-center rounded-xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.25),0_4px_12px_rgba(0,0,0,0.2)] ${
              isIconsOnly ? "mx-auto h-12 w-12 p-2" : "px-3 py-2.5"
            }`}
          >
            {isIconsOnly ? (
              <BrandLogo className="!h-7 !w-auto" layout="mark" />
            ) : (
              <BrandLogo className="w-40" layout="horizontal" />
            )}
          </div>
        </div>

        {/* The only scrolling region, and only when the list is taller than the
            screen (scrollbar hidden, see styles/index.css). */}
        <div className="app-sidebar-scroll min-h-0 flex-1 overflow-y-auto pb-6">
          <Menu mode="inline" theme="dark" className="app-sidebar-menu !border-e-0 !bg-transparent" items={menuItems} selectedKeys={selectedKeys} />
        </div>
      </Sider>
      )}

      {/* Mobile: tapping outside the open drawer closes it. */}
      {isDrawerOpen && !isPhoneShell && <div className="fixed inset-0 z-30 bg-navy-950/40 backdrop-blur-[1px] lg:hidden" onClick={() => setCollapsed(true)} aria-hidden />}

      <Layout className="!bg-canvas" style={{ marginInlineStart: contentOffset }}>
        <Header
          className="app-topbar-height app-topbar !flex items-center justify-between gap-3 border-b border-ink-200 !bg-white/95 px-4 !leading-none backdrop-blur sm:px-6"
          style={{ position: "fixed", top: 0, insetInlineEnd: 0, insetInlineStart: contentOffset, width: "auto", zIndex: 20, paddingTop: isPhoneShell ? "env(safe-area-inset-top, 0px)" : undefined }}
        >
          <div className="flex min-w-0 items-center gap-3">
            {isPhoneShell ? (
              <Link to={ROUTE_PATHS.DASHBOARD} aria-label="Home" data-testid="phone-logo" className="flex items-center">
                <BrandLogo className="!h-7 !w-auto" layout="horizontal" />
              </Link>
            ) : isMobileViewport ? (
              // Room for Ant's own drawer trigger, styled as this bar's menu
              // button in styles/index.css (.ant-layout-sider-zero-width-trigger).
              <span className="w-9 shrink-0" aria-hidden />
            ) : (
              <Tooltip title={desktopCollapsed ? "Expand sidebar" : "Collapse sidebar"}>
                <Button
                  type="text"
                  aria-label={desktopCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                  icon={desktopCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                  onClick={toggleDesktopCollapsed}
                  className="!text-ink-500"
                />
              </Tooltip>
            )}
            {/* Not on phones (owner, 2026-12-10): a truncated "D…" helps nobody, and the page header just below repeats the title. */}
            <div className={`hidden min-w-0 flex-col justify-center leading-tight ${isPhoneShell ? "" : "sm:flex"}`} data-testid="topbar-title">
              {current?.group && <span className="hidden text-[11px] font-semibold uppercase tracking-wider text-ink-500 sm:block">{current.group}</span>}
              <span className="truncate text-[15px] font-semibold text-ink-900">{current?.label || "Smartrays"}</span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="hidden xl:inline">
              <LiveClock />
            </span>
            {/* Admin is exempt from attendance (§7.4c) — not even mounted. */}
            {user?.role !== "admin" && <HeaderAttendanceControl />}
            <HeaderUserControls
              user={user}
              canViewSettings={canViewSettings}
              onSignOut={handleLogout}
              onEditProfile={() => setIsEditProfileOpen(true)}
            />
          </div>
        </Header>

        <Content
          className="px-3 pb-6 pt-[80px] sm:px-6"
          style={isPhoneShell ? { paddingTop: "calc(80px + env(safe-area-inset-top, 0px))", paddingBottom: `calc(${TAB_BAR_HEIGHT + 16}px + env(safe-area-inset-bottom, 0px))` } : undefined}
        >
          {isPhoneShell && isDashboard && <PushPromptBanner />}
          <div className={`mx-auto w-full max-w-[1600px] ${isDashboard || isPhoneHub ? "" : "app-page-surface min-h-[calc(100vh-7rem)] rounded-xl border border-ink-200 bg-white p-4 shadow-card sm:p-6"}`}>
            <NavItemsContext.Provider value={navContext}>
              <Outlet />
            </NavItemsContext.Provider>
          </div>
        </Content>
      </Layout>

      {isPhoneShell && <PhoneTabBar leaveTo={leaveTo} badges={{ leave: pendingLeaveCount }} />}

      <EditProfileModal open={isEditProfileOpen} onClose={() => setIsEditProfileOpen(false)} />
    </Layout>
  );
}

export default MainLayout;
