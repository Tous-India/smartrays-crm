import { cleanup, fireEvent, render, waitFor } from "@testing-library/react-native";
import HomeScreen from "./HomeScreen";
import { getMyAttendance } from "../../attendance/api/attendanceApi";
import { listNotifications } from "../../notifications/api/notificationApi";
import { listComplaints } from "../../complaints/api/complaintApi";
import { listServices } from "../../services/api/serviceApi";
import { getLeaveBalance } from "../../leave/api/leaveApi";
import { getMyLiveStatus, getTeamLiveStatus } from "../../live/api/liveApi";
import useTrackingLifecycle from "../../tracking/hooks/useTrackingLifecycle";
import useSessionStore from "../../../store/sessionStore";
import { SCREENS } from "../../../constants/screens.constants";

jest.mock("../../attendance/api/attendanceApi", () => ({ getMyAttendance: jest.fn(), checkIn: jest.fn(), checkOut: jest.fn() }));
jest.mock("../../notifications/api/notificationApi", () => ({ listNotifications: jest.fn() }));
jest.mock("../../complaints/api/complaintApi", () => ({ listComplaints: jest.fn() }));
jest.mock("../../services/api/serviceApi", () => ({ listServices: jest.fn() }));
jest.mock("../../leave/api/leaveApi", () => ({ getLeaveBalance: jest.fn(), getWhoIsOff: jest.fn(() => Promise.resolve({ data: { data: { people: [] } } })) }));
jest.mock("../../live/api/liveApi", () => ({ getMyLiveStatus: jest.fn(), getTeamLiveStatus: jest.fn() }));
jest.mock("../../live/hooks/useLiveMeta", () => () => ({}));
jest.mock("../../../hooks/useMyPermissions", () => {
  const actual = jest.requireActual("../../../hooks/useMyPermissions");
  return { ...actual, __esModule: true, default: () => ({ permissions: { location: { view_team: true, view_all: true } } }) };
});
jest.mock("../../tracking/hooks/useTrackingLifecycle", () => jest.fn(() => ({ trackingState: { status: "off", reason: null } })));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn() }));

/**
 * Home for managers and admins. An admin (2026-12-10) does not check in and
 * is not tracked: one big "Open Live Map" tile instead of the shift card.
 */
const ok = (data) => Promise.resolve({ data: { data } });
const navigation = { navigate: jest.fn() };

beforeEach(() => {
  jest.clearAllMocks();
  getMyAttendance.mockReturnValue(ok([]));
  listNotifications.mockReturnValue(ok([]));
  listComplaints.mockReturnValue(ok([]));
  listServices.mockReturnValue(ok([]));
  getMyLiveStatus.mockReturnValue(ok(null));
  getTeamLiveStatus.mockReturnValue(ok({ people: [] }));
  getLeaveBalance.mockReturnValue(ok({ paidLeaveRemaining: 1 }));
});

afterEach(async () => {
  await cleanup();
});

test("admin: no Check In, no tracking — a Live map row that opens the team's live list", async () => {
  useSessionStore.setState({ user: { _id: "a1", name: "Arjun", role: "admin" } });
  const screen = await render(<HomeScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByTestId("home-live-map-tile")).toBeTruthy());
  expect(screen.queryByTestId("shift-check-in")).toBeNull();
  expect(screen.queryByTestId("shift-card-not-checked-in")).toBeNull();
  expect(useTrackingLifecycle).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));

  await fireEvent.press(screen.getByTestId("home-live-map-tile"));
  // 2026-12-12: the team lives inside the Work tab now.
  expect(navigation.navigate).toHaveBeenCalledWith(
    SCREENS.SERVICES_TAB,
    expect.objectContaining({ screen: SCREENS.TEAM, params: expect.objectContaining({ segment: "live", filter: null }) })
  );
}, 20000);

test("manager: the shift card with Check In and tracking as before; no live map tile", async () => {
  useSessionStore.setState({ user: { _id: "m1", name: "Neha", role: "manager" } });
  const screen = await render(<HomeScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByTestId("shift-check-in")).toBeTruthy());
  expect(screen.queryByTestId("home-live-map-tile")).toBeNull();
  expect(useTrackingLifecycle).toHaveBeenCalledWith(expect.objectContaining({ enabled: true }));
});

// 2026-12-11 (redesign B1): the web's KPI tiles on Home, the web live map
// one tap away for the admin, and the bell moved to the shared tab header.
test("admin: 'Open in CRM' opens the web's live map; still no Check In", async () => {
  const { Linking } = require("react-native");
  const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  useSessionStore.setState({ user: { _id: "a1", name: "Arjun", role: "admin" } });
  const screen = await render(<HomeScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByTestId("home-live-map-web")).toBeTruthy());
  expect(screen.queryByTestId("shift-check-in")).toBeNull();
  await fireEvent.press(screen.getByTestId("home-live-map-web"));
  expect(openURL).toHaveBeenCalledWith("https://web.test/attendance?tab=live-map");
  openURL.mockRestore();
}, 20000);

test("manager: the team's check-ins as a row that opens the live list; the bell is not drawn inside Home", async () => {
  getTeamLiveStatus.mockReturnValue(ok({ people: [{ status: "moving" }, { status: "location_off" }, { status: "not_checked_in" }] }));
  useSessionStore.setState({ user: { _id: "m1", name: "Neha Arora", role: "manager" } });
  const screen = await render(<HomeScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByText("2 of 3 checked in")).toBeTruthy());
  expect(screen.queryByTestId("notification-bell")).toBeNull();
  expect(screen.queryByTestId("home-live-map-web")).toBeNull();

  await fireEvent.press(screen.getByTestId("kpi-staff-checked-in"));
  expect(navigation.navigate).toHaveBeenCalledWith(SCREENS.SERVICES_TAB, expect.objectContaining({ screen: SCREENS.TEAM }));
}, 20000);

// 2026-12-12 (app redesign v2, owner's spec): greeting, three stats, quick actions, today.
test("Home: greeting with the first name, three stat cards that open their lists, quick actions, today's rows with a chip", async () => {
  listServices.mockReturnValue(ok([{ _id: "s1", title: "Panel cleaning", assignedToId: "m1", dueDate: new Date().toISOString() }]));
  listNotifications.mockReturnValue(ok([{ _id: "n1", isRead: false }, { _id: "n2", isRead: true }]));
  useSessionStore.setState({ user: { _id: "m1", name: "Neha Arora", role: "manager" } });
  const screen = await render(<HomeScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByTestId("services-due-row-s1")).toBeTruthy());
  expect(screen.getByTestId("home-greeting")).toHaveTextContent(/^Good (morning|afternoon|evening), Neha/);
  expect(screen.getByTestId("stat-open-work-value").props.children).toBe("1");
  expect(screen.getByTestId("stat-leave-balance-value").props.children).toBe("1");
  expect(screen.getByTestId("stat-messages-value").props.children).toBe("1");
  expect(screen.getByTestId("home-shortcuts")).toBeTruthy();
  expect(screen.getByText("To do")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("stat-messages"));
  expect(navigation.navigate).toHaveBeenCalledWith(SCREENS.MESSAGES_TAB);
  await fireEvent.press(screen.getByTestId("stat-leave-balance"));
  expect(navigation.navigate).toHaveBeenCalledWith(SCREENS.LEAVE_TAB);
  await fireEvent.press(screen.getByTestId("services-due-row-s1"));
  expect(navigation.navigate).toHaveBeenCalledWith(SCREENS.SERVICES_TAB, expect.objectContaining({ screen: SCREENS.SERVICE_DETAIL, params: { serviceId: "s1" } }));
}, 20000);

// App audit, 2026-12-15: React Navigation ignores a params object it has
// already used — the second tap on Team showed whatever Work had open.
test("a quick action sends a fresh params object on every tap", async () => {
  useSessionStore.setState({ user: { _id: "m1", name: "Neha Arora", role: "manager" } });
  const screen = await render(<HomeScreen navigation={navigation} />);
  await waitFor(() => expect(screen.getByTestId("home-shortcut-team")).toBeTruthy());
  navigation.navigate.mockClear();

  await fireEvent.press(screen.getByTestId("home-shortcut-team"));
  await fireEvent.press(screen.getByTestId("home-shortcut-team"));
  const [[, first], [, second]] = navigation.navigate.mock.calls;
  expect(first).toEqual({ screen: SCREENS.TEAM, initial: false });
  expect(second).not.toBe(first);
}, 20000);
