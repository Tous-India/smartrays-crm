import { cleanup, fireEvent, render, waitFor } from "@testing-library/react-native";
import HomeScreen from "./HomeScreen";
import { getMyAttendance } from "../../attendance/api/attendanceApi";
import { listNotifications } from "../../notifications/api/notificationApi";
import { listComplaints } from "../../complaints/api/complaintApi";
import { listServices } from "../../services/api/serviceApi";
import { getMyLiveStatus, getTeamLiveStatus } from "../../live/api/liveApi";
import useTrackingLifecycle from "../../tracking/hooks/useTrackingLifecycle";
import useSessionStore from "../../../store/sessionStore";
import { SCREENS } from "../../../constants/screens.constants";

jest.mock("../../attendance/api/attendanceApi", () => ({ getMyAttendance: jest.fn(), checkIn: jest.fn(), checkOut: jest.fn() }));
jest.mock("../../notifications/api/notificationApi", () => ({ listNotifications: jest.fn() }));
jest.mock("../../complaints/api/complaintApi", () => ({ listComplaints: jest.fn() }));
jest.mock("../../services/api/serviceApi", () => ({ listServices: jest.fn() }));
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
});

afterEach(async () => {
  await cleanup();
});

test("admin: no Check In, no tracking — a big Open Live Map tile that opens the live map", async () => {
  useSessionStore.setState({ user: { _id: "a1", name: "Arjun", role: "admin" } });
  const screen = await render(<HomeScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByTestId("home-live-map-tile")).toBeTruthy());
  expect(screen.queryByTestId("shift-check-in")).toBeNull();
  expect(screen.queryByTestId("shift-card-not-checked-in")).toBeNull();
  expect(useTrackingLifecycle).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));

  await fireEvent.press(screen.getByTestId("home-live-map-tile"));
  expect(navigation.navigate).toHaveBeenCalledWith(
    SCREENS.TEAM_TAB,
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

test("the staff checked-in KPI tile opens the live list; the bell is no longer drawn inside Home", async () => {
  getTeamLiveStatus.mockReturnValue(ok({ people: [{ status: "moving" }, { status: "location_off" }, { status: "not_checked_in" }] }));
  useSessionStore.setState({ user: { _id: "m1", name: "Neha", role: "manager" } });
  const screen = await render(<HomeScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByTestId("kpi-staff-checked-in-value").props.children).toBe("2 / 3"));
  expect(screen.queryByTestId("notification-bell")).toBeNull();
  expect(screen.queryByTestId("home-live-map-web")).toBeNull();

  await fireEvent.press(screen.getByTestId("kpi-staff-checked-in"));
  expect(navigation.navigate).toHaveBeenCalledWith(SCREENS.TEAM_TAB, expect.objectContaining({ screen: SCREENS.TEAM }));
}, 20000);
