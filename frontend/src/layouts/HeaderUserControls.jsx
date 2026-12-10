import { Link } from "react-router-dom";
import { Avatar, Button, Dropdown, Tooltip } from "antd";
import { SettingOutlined, LogoutOutlined, UserOutlined } from "@ant-design/icons";
import NotificationBell from "../modules/notification/components/NotificationBell";
import { ROUTE_PATHS } from "../constants/routePaths.constants";
import { USER_ROLE_LABELS } from "../modules/user/constants/user.constants";

/**
 * User controls in the fixed top strip (2026-08-05) — moved out of the left
 * sidebar's footer, in the order [bell] [gear] [name] [sign out].
 *
 * The bell is the SAME `NotificationBell` instance that used to sit here
 * alone — relocated, not rebuilt — so its polling and visibilitychange
 * refetch (in `useNotifications`) are untouched.
 *
 * **Responsive (§4):** below `sm` the name and Sign out collapse into an
 * avatar dropdown, because at 390px the full row plus the attendance
 * controls would otherwise overflow the strip. The same actions stay
 * reachable, just one tap deeper — nothing is dropped and the header never
 * scrolls horizontally.
 */
function HeaderUserControls({ user, canViewSettings, onSignOut, onEditProfile }) {
  const roleLabel = USER_ROLE_LABELS[user?.role] || user?.role;

  const collapsedMenu = {
    items: [
      { key: "who", label: <span className="font-medium">{user?.name}</span>, disabled: true },
      { key: "role", label: <span className="text-xs text-ink-600">{roleLabel}</span>, disabled: true },
      { type: "divider" },
      { key: "profile", label: "Edit profile", onClick: onEditProfile },
      { key: "app", label: <Link to={ROUTE_PATHS.APP_DOWNLOAD}>Get the mobile app</Link> },
      ...(canViewSettings
        ? [{ type: "divider" }, { key: "settings", label: <Link to={ROUTE_PATHS.SETTINGS_USERS}>Settings</Link> }]
        : []),
      { type: "divider" },
      { key: "signout", label: "Sign out", danger: true, onClick: onSignOut },
    ],
  };

  const initials = (user?.name || "?").split(/s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="flex items-center gap-1 sm:gap-2">
      <NotificationBell />
      {canViewSettings && (
        <Tooltip title="Settings">
          <Link
            to={ROUTE_PATHS.SETTINGS_USERS}
            aria-label="Settings"
            className="hidden h-9 w-9 items-center justify-center rounded-lg !text-ink-600 hover:bg-ink-100 hover:!text-ink-900 sm:flex"
          >
            <SettingOutlined className="text-base" />
          </Link>
        </Tooltip>
      )}
      <span aria-hidden className="mx-1 hidden h-6 w-px bg-ink-200 sm:block" />
      {/* Name + role, from `sm` up. Clicking it opens Edit Profile. */}
      <Tooltip title="Edit profile">
        <button
          type="button"
          onClick={onEditProfile}
          aria-label="Edit profile"
          className="hidden cursor-pointer items-center gap-2.5 rounded-lg py-1 pe-2 ps-1 text-start hover:bg-ink-100 sm:flex"
        >
          <Avatar size={32} className="!bg-navy-700 !text-xs !font-semibold">{initials}</Avatar>
          <span className="flex flex-col leading-tight">
            <span className="text-sm font-semibold text-ink-900">{user?.name}</span>
            <span className="text-xs text-ink-600">{roleLabel}</span>
          </span>
        </button>
      </Tooltip>
      <Button
        type="text"
        icon={<LogoutOutlined />}
        onClick={onSignOut}
        className="!hidden !text-ink-600 hover:!text-ink-900 sm:!inline-flex"
      >
        Sign out
      </Button>
      {/* Collapsed equivalent, below `sm` only. */}
      <Dropdown menu={collapsedMenu} trigger={["click"]} placement="bottomRight">
        <button type="button" aria-label="Account menu" className="flex sm:hidden">
          <Avatar size={32} icon={<UserOutlined />} className="!bg-navy-700" />
        </button>
      </Dropdown>
    </div>
  );
}

export default HeaderUserControls;
