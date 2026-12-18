import { useEffect, useState } from "react";
import { ROUTE_PATHS } from "../constants/routePaths.constants";

/**
 * The phone layout (iPhone PWA, Step 2, 18 Dec 2026): on a phone-size screen,
 * or when the CRM runs as an installed Home Screen app on a small tablet, the
 * sidebar gives way to the Android app's five bottom tabs —
 *
 *   Home · Work · Leave · Messages · Me
 */
export const PHONE_MAX_WIDTH = 767;
export const INSTALLED_MAX_WIDTH = 1023;
// Tab bar: 56px of tabs + 8px padding; the iPhone home bar is added in CSS.
export const TAB_BAR_HEIGHT = 64;

export function isInstalledApp() {
  if (typeof window === "undefined") return false;
  return window.navigator.standalone === true || Boolean(window.matchMedia?.("(display-mode: standalone)")?.matches);
}

export function wantsPhoneShell(width = window.innerWidth, installed = isInstalledApp()) {
  return width <= PHONE_MAX_WIDTH || (installed && width <= INSTALLED_MAX_WIDTH);
}

export function usePhoneShell() {
  const [phone, setPhone] = useState(() => (typeof window === "undefined" ? false : wantsPhoneShell()));
  useEffect(() => {
    const update = () => setPhone(wantsPhoneShell());
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return phone;
}

/** Where the Leave tab goes: own leave page, or the Leave tab of Attendance. */
export function leaveTabTarget(user, needsOwnLeaveLink) {
  if (needsOwnLeaveLink) return ROUTE_PATHS.LEAVE;
  return user?.role === "admin" ? `${ROUTE_PATHS.ATTENDANCE}?tab=leave-requests` : `${ROUTE_PATHS.ATTENDANCE}?tab=leave`;
}

const ME_PATHS = [ROUTE_PATHS.ME, ROUTE_PATHS.PROFILE, ROUTE_PATHS.SETTINGS];

/** Which tab is lit for a location. Everything not Home/Leave/Messages/Me is Work. */
export function activePhoneTab(pathname, search = "") {
  const under = (base) => pathname === base || pathname.startsWith(`${base}/`);
  if (under(ROUTE_PATHS.DASHBOARD)) return "home";
  if (under(ROUTE_PATHS.LEAVE) || (pathname === ROUTE_PATHS.ATTENDANCE && /[?&]tab=leave/.test(search))) return "leave";
  if (under(ROUTE_PATHS.MESSAGES)) return "messages";
  if (ME_PATHS.some(under)) return "me";
  return "work";
}
