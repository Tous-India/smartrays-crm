import { Link, useLocation } from "react-router-dom";
import {
  AppstoreFilled,
  AppstoreOutlined,
  CalendarFilled,
  CalendarOutlined,
  HomeFilled,
  HomeOutlined,
  MessageFilled,
  MessageOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { ROUTE_PATHS } from "../constants/routePaths.constants";
import { activePhoneTab, TAB_BAR_HEIGHT } from "./phoneShell";

/**
 * The bottom tabs of the phone layout — the Android 2.8 app's bar: white,
 * thin line on top, navy for the tab you are on, grey for the rest, 24px
 * icons, 11px labels. Sits above the iPhone home bar (safe area).
 */
export default function PhoneTabBar({ leaveTo, badges = {} }) {
  const location = useLocation();
  const active = activePhoneTab(location.pathname, location.search);
  const tabs = [
    { key: "home", label: "Home", to: ROUTE_PATHS.DASHBOARD, icon: [HomeFilled, HomeOutlined] },
    { key: "work", label: "Work", to: ROUTE_PATHS.WORK, icon: [AppstoreFilled, AppstoreOutlined] },
    { key: "leave", label: "Leave", to: leaveTo, icon: [CalendarFilled, CalendarOutlined] },
    { key: "messages", label: "Messages", to: ROUTE_PATHS.MESSAGES, icon: [MessageFilled, MessageOutlined] },
    { key: "me", label: "Me", to: ROUTE_PATHS.ME, icon: [UserOutlined, UserOutlined] },
  ];

  return (
    <nav
      aria-label="Main"
      data-testid="phone-tab-bar"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-200 bg-white"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <ul className="m-0 grid list-none grid-cols-5 p-0" style={{ height: TAB_BAR_HEIGHT }}>
        {tabs.map(({ key, label, to, icon: [ActiveIcon, Icon] }) => {
          const on = key === active;
          const Glyph = on ? ActiveIcon : Icon;
          return (
            <li key={key} className="flex">
              <Link
                to={to}
                aria-current={on ? "page" : undefined}
                data-testid={`tab-${key}`}
                className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 pt-1 no-underline ${on ? "!text-navy-700" : "!text-ink-500"}`}
              >
                <Glyph className="text-[24px]" />
                <span className="text-[11px] font-semibold leading-4">{label}</span>
                {badges[key] > 0 && (
                  <span className="absolute left-1/2 top-1.5 ml-2 min-w-[18px] rounded-full bg-danger-fg px-1 text-center text-[10px] font-semibold leading-[18px] text-white" data-testid={`tab-${key}-badge`}>
                    {badges[key] > 99 ? "99+" : badges[key]}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
