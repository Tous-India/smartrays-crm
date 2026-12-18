import { AppState, PermissionsAndroid } from "react-native";
import apiClient, { refreshClient } from "../../api/apiClient";
import { saveTokens, clearTokens } from "../../store/tokenStorage";
import { registerForPush, unregisterForPush, getCurrentPushToken } from "./push.service";
import { APP_VERSION } from "../../constants/appVersion";
import { routeForNotification, navigateForNotification } from "./pushNavigation";

/**
 * Push (STEP 4): the token goes to the server on registration and again on
 * refresh; sign-out unregisters and deletes it; a build without Firebase
 * does nothing at all; a tap lands on the right screen.
 */
function respond(config, status, data) {
  return Promise.resolve({ status, statusText: String(status), headers: {}, config, data });
}

const calls = [];

beforeEach(async () => {
  calls.length = 0;
  jest.clearAllMocks();
  global.mockFirebase.apps = [{ name: "[DEFAULT]" }];
  global.mockFirebase.token = "fcm-token-1";
  global.mockFirebase.listeners.refresh.length = 0;
  global.mockFirebase.deleted = 0;
  jest.spyOn(PermissionsAndroid, "check").mockResolvedValue(true);
  refreshClient.defaults.adapter = (config) => Promise.reject(Object.assign(new Error("Network Error"), { config, request: {} }));
  apiClient.defaults.adapter = async (config) => {
    calls.push({ method: config.method, url: config.url, body: config.data ? JSON.parse(config.data) : null });
    return respond(config, 201, { data: {} });
  };
  await clearTokens();
  await saveTokens({ accessToken: "a", refreshToken: "r" });
  await unregisterForPush();
  calls.length = 0;
  global.mockFirebase.deleted = 0;
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("registration sends the FCM token with the install's device id and app version, and re-sends a refreshed token", async () => {
  const token = await registerForPush();

  expect(token).toBe("fcm-token-1");
  expect(calls).toEqual([
    {
      method: "post",
      url: "/notifications/devices",
      body: { token: "fcm-token-1", platform: "android", deviceId: expect.any(String), appVersion: APP_VERSION, notificationsAllowed: true },
    },
  ]);

  global.mockFirebase.listeners.refresh.forEach((listener) => listener("fcm-token-2"));
  await new Promise((resolve) => setTimeout(resolve, 0));

  expect(calls[1]).toMatchObject({ method: "post", body: { token: "fcm-token-2" } });
  expect(getCurrentPushToken()).toBe("fcm-token-2");
});

test("sign-out unregisters the token on the server and deletes it on the device", async () => {
  await registerForPush();
  calls.length = 0;

  await unregisterForPush();

  expect(calls).toEqual([{ method: "delete", url: "/notifications/devices/fcm-token-1", body: null }]);
  expect(global.mockFirebase.deleted).toBe(1);
  expect(getCurrentPushToken()).toBeNull();
});

test("a build without Firebase (no google-services.json) registers nothing and never touches the server", async () => {
  global.mockFirebase.apps = [];

  expect(await registerForPush()).toBeNull();
  await unregisterForPush();

  expect(calls).toEqual([]);
});

test("the notification permission is asked only when it was never answered", async () => {
  PermissionsAndroid.check.mockResolvedValue(false);
  jest.spyOn(PermissionsAndroid, "request").mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);

  await registerForPush();
  expect(PermissionsAndroid.request).toHaveBeenCalledTimes(1);

  PermissionsAndroid.check.mockResolvedValue(true);
  await registerForPush();
  expect(PermissionsAndroid.request).toHaveBeenCalledTimes(1);
});

test("a tap lands on the screen the notification is about", () => {
  expect(routeForNotification({ type: "service_assigned", module: "services", id: "s1" })).toEqual({
    name: "ServicesTab",
    params: { screen: "ServiceDetail", params: { serviceId: "s1" }, initial: false },
  });
  expect(routeForNotification({ type: "leave_approved", module: "leave", id: "l1" })).toEqual({ name: "LeaveTab" });
  expect(routeForNotification({ type: "shift_open_reminder", module: "attendance", id: "a1" })).toEqual({ name: "Home" });
  expect(routeForNotification({})).toEqual({ name: "Home" });

  const ref = { isReady: () => true, navigate: jest.fn() };
  expect(navigateForNotification(ref, { type: "leave_declined" })).toBe(true);
  // From the root navigator a tab is reached THROUGH the tabs (2026-10-23):
  // a bare "LeaveTab" is not handled by any navigator up there.
  expect(ref.navigate).toHaveBeenCalledWith("MainTabs", { screen: "LeaveTab", params: undefined });
  expect(navigateForNotification({ isReady: () => false, navigate: jest.fn() }, {})).toBe(false);
});

// Customer complaints (2026-10-23): every complaint push opens that complaint;
// the daily summary opens the list.
test("a complaint push opens that complaint; the daily summary opens the list", () => {
  for (const type of ["complaint_new", "complaint_assigned", "complaint_status", "complaint_sent_back", "complaint_reminder"]) {
    expect(routeForNotification({ type, module: "complaints", id: "t1" })).toEqual({
      name: "ServicesTab",
      params: { screen: "ComplaintDetail", params: { ticketId: "t1" }, initial: false },
    });
  }
  expect(routeForNotification({ type: "complaint_daily_summary", module: "complaint_summary", id: "" })).toEqual({
    name: "ServicesTab",
    params: { screen: "Complaints", initial: false },
  });
});

// Live status (2026-10-23): "someone's location is off / disconnected" opens
// the Team tab's Live list filtered to the people who need attention.
test("a staff location alert opens Team → Live, filtered to who needs attention", () => {
  expect(routeForNotification({ type: "staff_location_alert", module: "users", id: "u1" })).toEqual({
    name: "TeamTab",
    params: { screen: "Team", params: { segment: "live", filter: "attention", openedAt: expect.any(Number) } },
  });
});

// App redesign (2026-12-10): every CRM notification opens the right screen —
// for managers/admins the new CRM screens sit on the role stack, and field
// staff (no tabs) get their own screens.
describe("every notification type lands somewhere useful", () => {
  const { rootRouteForNotification, fieldRouteForNotification } = jest.requireActual("./pushNavigation");

  test("managers and admins", () => {
    expect(rootRouteForNotification({ type: "lead_assigned", id: "L1" }, "manager")).toEqual({ name: "LeadDetail", params: { leadId: "L1" } });
    expect(rootRouteForNotification({ type: "lead_created" }, "admin")).toEqual({ name: "Leads", params: undefined });
    expect(rootRouteForNotification({ type: "leave_requested", id: "v1" }, "manager")).toEqual({ name: "LeaveApprovals", params: undefined });
    expect(rootRouteForNotification({ type: "leave_approved", id: "v1" }, "manager")).toEqual({ name: "MainTabs", params: { screen: "LeaveTab", params: undefined } });
    expect(rootRouteForNotification({ type: "expense_claimed", id: "x1" }, "admin")).toEqual({ name: "ExpensesOffice", params: undefined });
    expect(rootRouteForNotification({ type: "expense_paid_back", id: "x1" }, "manager")).toEqual({
      name: "MainTabs",
      params: { screen: "MeTab", params: { screen: "MyExpenses", initial: false } },
    });
    expect(rootRouteForNotification({ type: "attendance_check_in", id: "a1" }, "manager")).toEqual({ name: "AttendanceOffice", params: undefined });
    expect(rootRouteForNotification({ type: "ticket_assigned", id: "t1" }, "manager")).toEqual({ name: "MainTabs", params: { screen: "Home", params: undefined } });
  });

  test("field staff and sales associates", () => {
    // 2026-12-11 (app B3): the field app opens the service or complaint itself.
    expect(rootRouteForNotification({ type: "service_assigned", id: "s1" }, "employee")).toEqual({ name: "ServiceDetail", params: { serviceId: "s1" } });
    expect(rootRouteForNotification({ type: "complaint_assigned", id: "c1" }, "employee")).toEqual({ name: "ComplaintDetail", params: { ticketId: "c1" } });
    expect(rootRouteForNotification({ type: "complaint_assigned" }, "employee")).toEqual({ name: "MyWork" });
    expect(rootRouteForNotification({ type: "leave_declined" }, "employee")).toEqual({ name: "FieldLeave" });
    expect(rootRouteForNotification({ type: "expense_rejected" }, "employee")).toEqual({ name: "MyExpenses" });
    expect(rootRouteForNotification({ type: "lead_follow_up_due", id: "L2" }, "sales_associate")).toEqual({ name: "LeadDetail", params: { leadId: "L2" } });
    expect(fieldRouteForNotification({ type: "shift_open_reminder" })).toEqual({ name: "FieldHome" });

    const ref = { isReady: () => true, navigate: jest.fn() };
    navigateForNotification(ref, { type: "leave_approved" }, "employee");
    expect(ref.navigate).toHaveBeenCalledWith("FieldLeave", undefined);
  });
});

// App B3 (2026-12-11): complaints, services and AMC reminders open their own screen in both apps.
describe("complaint, service and AMC notifications (app B3)", () => {
  const { rootRouteForNotification, fieldRouteForNotification } = jest.requireActual("./pushNavigation");

  test("field app: a service or complaint opens it; the summary opens the list; without an id, My Work", () => {
    expect(fieldRouteForNotification({ type: "service_assigned", id: "s9" })).toEqual({ name: "ServiceDetail", params: { serviceId: "s9" } });
    expect(fieldRouteForNotification({ type: "service_assigned" })).toEqual({ name: "MyWork" });
    for (const type of ["complaint_new", "complaint_assigned", "complaint_status", "complaint_sent_back", "complaint_reminder"]) {
      expect(fieldRouteForNotification({ type, id: "t1" })).toEqual({ name: "ComplaintDetail", params: { ticketId: "t1" } });
    }
    expect(fieldRouteForNotification({ type: "complaint_daily_summary", id: "" })).toEqual({ name: "Complaints" });
    expect(rootRouteForNotification({ type: "complaint_new", id: "t2" }, "sales_associate")).toEqual({ name: "ComplaintDetail", params: { ticketId: "t2" } });
  });

  test("AMC renewal due opens the contract; warranty ending opens the customer", () => {
    expect(rootRouteForNotification({ type: "amc_renewal_due", module: "amc", id: "a1" }, "admin")).toEqual({ name: "AmcDetail", params: { amcId: "a1" } });
    expect(rootRouteForNotification({ type: "amc_renewal_due" }, "manager")).toEqual({ name: "AmcList", params: undefined });
    expect(rootRouteForNotification({ type: "warranty_ending", module: "customers", id: "k1" }, "admin")).toEqual({ name: "CustomerDetail", params: { customerId: "k1" } });
    expect(rootRouteForNotification({ type: "warranty_ending" }, "admin")).toEqual({ name: "MainTabs", params: { screen: "Home", params: undefined } });

    expect(fieldRouteForNotification({ type: "amc_renewal_due", id: "a1" })).toEqual({ name: "AmcDetail", params: { amcId: "a1" } });
    expect(fieldRouteForNotification({ type: "amc_renewal_due" })).toEqual({ name: "AmcList" });
    expect(fieldRouteForNotification({ type: "warranty_ending", id: "k1" })).toEqual({ name: "CustomerDetail", params: { customerId: "k1" } });
    expect(fieldRouteForNotification({ type: "warranty_ending" })).toEqual({ name: "FieldHome" });

    const ref = { isReady: () => true, navigate: jest.fn() };
    navigateForNotification(ref, { type: "amc_renewal_due", id: "a2" }, "admin");
    expect(ref.navigate).toHaveBeenCalledWith("AmcDetail", { amcId: "a2" });
  });
});

test("coming back to the app sends the token again with the phone's notification state, without asking (18 Dec)", async () => {
  const handlers = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((event, handler) => {
    handlers.push(handler);
    return { remove: jest.fn() };
  });
  await registerForPush();
  calls.length = 0;
  PermissionsAndroid.check.mockResolvedValue(false);
  const request = jest.spyOn(PermissionsAndroid, "request");

  handlers.forEach((handler) => handler("background"));
  handlers.forEach((handler) => handler("active"));
  await new Promise((resolve) => setTimeout(resolve, 0));

  expect(handlers).toHaveLength(1);
  expect(request).not.toHaveBeenCalled();
  expect(calls).toEqual([expect.objectContaining({ method: "post", url: "/notifications/devices", body: expect.objectContaining({ token: "fcm-token-1", notificationsAllowed: false }) })]);
});
