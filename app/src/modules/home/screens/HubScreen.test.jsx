import { cleanup, fireEvent, render } from "@testing-library/react-native";
import HubScreen from "./HubScreen";
import { permissionsFor } from "../../../hooks/useMyPermissions";
import { SCREENS } from "../../../constants/screens.constants";

let mockPermissions = null;
jest.mock("../../../hooks/useMyPermissions", () => {
  const actual = jest.requireActual("../../../hooks/useMyPermissions");
  return { ...actual, __esModule: true, default: () => ({ permissions: mockPermissions }) };
});

/** The Sales and Money tabs (2026-12-11, redesign B1): one row per screen the person may open. */
const navigation = { navigate: jest.fn() };

afterEach(async () => {
  await cleanup();
  jest.clearAllMocks();
});

test("Money for an admin: payments, expenses, money in vs out, projects, payroll — a row opens its screen", async () => {
  mockPermissions = permissionsFor({ role: "admin" });
  const screen = await render(<HubScreen navigation={navigation} route={{ params: { hub: "money" } }} />);

  ["payments", "expenses", "money", "projects", "payroll"].forEach((key) => expect(screen.getByTestId(`hub-item-${key}`)).toBeTruthy());
  await fireEvent.press(screen.getByTestId("hub-item-payments"));
  expect(navigation.navigate).toHaveBeenCalledWith(SCREENS.PAYMENTS, undefined);
});

test("Sales for a manager without customers: only what they may open", async () => {
  mockPermissions = { leads: { view: true }, services: { create: true } };
  const screen = await render(<HubScreen navigation={navigation} route={{ params: { hub: "sales" } }} />);

  expect(screen.getByTestId("hub-item-leads")).toBeTruthy();
  expect(screen.getByTestId("hub-item-visits")).toBeTruthy();
  expect(screen.queryByTestId("hub-item-customers")).toBeNull();
});

test("nothing allowed → an empty state, not a blank screen; loading → placeholders", async () => {
  mockPermissions = {};
  const screen = await render(<HubScreen navigation={navigation} route={{ params: { hub: "money" } }} />);
  expect(screen.getByTestId("hub-money-empty")).toBeTruthy();

  mockPermissions = null;
  await screen.rerender(<HubScreen navigation={navigation} route={{ params: { hub: "money" } }} />);
  expect(screen.queryByTestId("hub-money-empty")).toBeNull();
});

// App audit, 2026-12-15: React Navigation ignores a params object it has
// already used, so the second tap on Team did nothing at all.
test("every tap on a row sends its own params object", async () => {
  mockPermissions = permissionsFor({ role: "admin" });
  const screen = await render(<HubScreen navigation={navigation} route={{ params: { hub: "work" } }} />);

  await fireEvent.press(screen.getByTestId("hub-item-team"));
  await fireEvent.press(screen.getByTestId("hub-item-team"));
  const [[, first], [, second]] = navigation.navigate.mock.calls;
  expect(first).toEqual({ screen: SCREENS.TEAM, initial: false });
  expect(second).toEqual(first);
  expect(second).not.toBe(first);
});
