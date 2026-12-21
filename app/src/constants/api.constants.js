/** Backend paths the app calls, relative to API_BASE_URL. */
// The server's 403 code while an account still has to set its own password.
export const PASSWORD_CHANGE_REQUIRED = "PASSWORD_CHANGE_REQUIRED";

export const API_PATHS = {
  MOBILE_LOGIN: "/auth/mobile/login",
  MOBILE_TWO_FACTOR_VERIFY: "/auth/mobile/2fa/verify",
  MOBILE_REFRESH: "/auth/mobile/refresh",
  MOBILE_LOGOUT: "/auth/mobile/logout",
  SET_OWN_PASSWORD: "/auth/set-own-password",
  CURRENT_USER: "/auth/me",
  MY_ATTENDANCE: "/attendance/me",
  CHECK_IN: "/attendance/check-in",
  CHECK_OUT: "/attendance/check-out",
  HEARTBEAT: "/attendance/heartbeat",
  LOCATION_CONFIG: "/location/config",
  LOCATION_PINGS: "/location/pings",
  LOCATION_CONSENT: "/location/consent",
  LOCATION_CONSENT_ME: "/location/consent/me",
  SERVICES: "/services",
  LEAVE: "/leave",
  LEAVE_REQUEST: "/leave/request",
  LEAVE_BALANCE: "/leave/balance",
  // Who is on leave (21 Dec 2026): every member of staff, approved leave only.
  LEAVE_WHO_IS_OFF: "/leave/who-is-off",
  MY_TEAM: "/teams/mine",
  USER_DIRECTORY: "/users/dropdown",
  ORG_OPTIONS: "/org-options",
  USERS: "/users",
  MY_PERMISSIONS: "/users/me/permissions",
  PAYROLL: "/payroll",
  TEAM_ATTENDANCE: "/attendance/team",
  LOCATION_LIVE: "/location/live",
  SERVICE_ASSIGNEES: "/services/assignees",
  PUSH_DEVICES: "/notifications/devices",
  PUSH_TEST: "/notifications/test",
  // Customer complaints (2026-10-23) — the web's complaint endpoints.
  COMPLAINTS: "/complaints",
  // Verified site visits (2026-10-22).
  VISITS: "/visits",
  // Expenses (2026-12-07): claims with a receipt photo, and their approval.
  EXPENSES: "/expenses",
  // Leads and customers (2026-12-10, app redesign phase B): the web's endpoints.
  LEADS: "/leads",
  CUSTOMERS: "/customers",
  // AMC contracts (2026-12-11, app B3): the web's /amc endpoints.
  AMC: "/amc",
  // Payments, read only (2026-12-10, app redesign phase D).
  PAYMENTS: "/payments",
  // Project money, read only (2026-12-11, owner Part 3).
  PROJECTS: "/projects",
  // Site surveys (2026-12-11), filled after a visit.
  SITE_SURVEYS: "/site-surveys",
  // The web's lead Source list (2026-12-11, app parity B2).
  LEAD_SOURCES: "/lead-sources",
};

/** The header the trusted-device token travels in (the web uses a cookie). */
export const TRUSTED_DEVICE_HEADER = "X-Trusted-Device";

/** The server's positive "your credential is gone" code — the only 401 that means "go to login". */
export const SESSION_EXPIRED_CODE = "SESSION_EXPIRED";
