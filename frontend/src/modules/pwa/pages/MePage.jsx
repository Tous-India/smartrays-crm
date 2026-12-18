import { Avatar } from "antd";
import {
  AccountBookOutlined,
  CalendarOutlined,
  EditOutlined,
  FileDoneOutlined,
  LockOutlined,
  LogoutOutlined,
  MobileOutlined,
  SettingOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import useSessionStore from "../../../store/sessionStore";
import { can, canViewOwnPayslips } from "../../../utils/permission.utils";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { USER_ROLE_LABELS } from "../../user/constants/user.constants";
import { useNavItems } from "../../../layouts/NavItemsContext";
import PushNotificationToggle from "../../notification/components/PushNotificationToggle";
import { isInstalledApp } from "../../../layouts/phoneShell";
import { HubRow, HubSection, HubTitle } from "../HubList";

function initialsOf(name = "") {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("") || "?";
}

/**
 * The Me tab (iPhone PWA, Step 2) — the Android app's Me screen: who I am,
 * my things (attendance, leave, payslips, claims), this phone (notifications,
 * the app), and Sign out.
 */
export default function MePage() {
  const user = useSessionStore((state) => state.user);
  const { leaveTo, onSignOut, onEditProfile } = useNavItems();
  const isAdmin = user?.role === "admin";
  const settingsTo = user?.role === "employee" || user?.role === "accountant" ? ROUTE_PATHS.SETTINGS_ACCOUNT : ROUTE_PATHS.SETTINGS_USERS;
  const installed = isInstalledApp();

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4" data-testid="me-page">
      <HubTitle>Me</HubTitle>
      <section className="flex items-center gap-4 rounded-xl border border-ink-200 bg-white p-4 shadow-card" data-testid="me-card">
        <Avatar size={52} className="!bg-navy-700 !text-base !font-semibold">{initialsOf(user?.name)}</Avatar>
        <div className="min-w-0">
          <div className="truncate text-[17px] font-semibold text-ink-900">{user?.name}</div>
          <div className="truncate text-sm text-ink-600">{USER_ROLE_LABELS[user?.role] || user?.role}</div>
          {user?.email && <div className="truncate text-xs text-ink-500">{user.email}</div>}
        </div>
      </section>

      <HubSection title="My things">
        {!isAdmin && <HubRow icon={<CalendarOutlined />} label="Attendance" text="Check in, your days and hours" to={ROUTE_PATHS.ATTENDANCE} testId="me-attendance" />}
        <HubRow icon={<FileDoneOutlined />} label={isAdmin ? "Leave requests" : "My leave"} text={isAdmin ? "Approve or decline" : "Your balance and requests"} to={leaveTo} testId="me-leave" />
        {canViewOwnPayslips(user) && <HubRow icon={<WalletOutlined />} label="Payslips" text="Approved payroll runs, as PDFs" to={ROUTE_PATHS.PAYROLL} testId="me-payslips" />}
        {can(user, "expenses", "create") && <HubRow icon={<AccountBookOutlined />} label="My claims" text="Claim money you paid for work" to={ROUTE_PATHS.EXPENSES} testId="me-claims" />}
        <HubRow icon={<EditOutlined />} label="Edit profile" text="Name, phone and photo" onClick={onEditProfile} testId="me-edit-profile" />
        <HubRow icon={<LockOutlined />} label="Password and security" to={ROUTE_PATHS.SETTINGS_ACCOUNT} testId="me-account" />
        {settingsTo !== ROUTE_PATHS.SETTINGS_ACCOUNT && <HubRow icon={<SettingOutlined />} label="Settings" text="Users, teams and permissions" to={settingsTo} testId="me-settings" />}
      </HubSection>

      <HubSection title="This phone">
        <li className="px-4 py-3" data-testid="me-push">
          <PushNotificationToggle />
        </li>
        <HubRow icon={<MobileOutlined />} label={installed ? "The app" : "Get the app"} text={installed ? "Installed on this phone" : "Android download, or install on iPhone"} to={ROUTE_PATHS.APP_DOWNLOAD} testId="me-app" />
      </HubSection>

      <HubSection>
        <HubRow icon={<LogoutOutlined />} label="Sign out" onClick={onSignOut} danger testId="me-sign-out" />
      </HubSection>
    </div>
  );
}
