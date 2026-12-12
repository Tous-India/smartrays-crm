import { cleanup, fireEvent, render, waitFor } from "@testing-library/react-native";
import SetupWizardScreen from "./SetupWizardScreen";
import SetupCheckScreen from "./SetupCheckScreen";
import useSessionStore from "../../../store/sessionStore";

jest.mock("../phoneSetup", () => ({
  allowCamera: jest.fn(),
  allowLocation: jest.fn(),
  allowNotifications: jest.fn(),
  confirmBrandSetting: jest.fn(),
  markSetupDone: jest.fn(),
  openBatterySettings: jest.fn(),
  openLocationSwitch: jest.fn(),
  readPhoneSetup: jest.fn(async () => ({
    camera: false,
    location: false,
    locationAlways: false,
    locationOn: true,
    notifications: false,
    battery: false,
    oem: { label: "Xiaomi", steps: [] },
    oemConfirmed: false,
    disclosure: null,
  })),
}));
jest.mock("@react-navigation/native", () => {
  const { useEffect } = require("react");
  return { useFocusEffect: (callback) => useEffect(callback, [callback]) };
});

/**
 * An admin is not tracked (2026-12-10): their phone's setup asks only for
 * the camera and notifications. Everyone else's is unchanged.
 */
const navigation = { navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => false, reset: jest.fn() };

afterEach(async () => {
  await cleanup();
});

async function walkPages(screen) {
  const seen = [];
  for (let step = 0; step < 10; step += 1) {
    const page = screen.getByTestId(/^setup-wizard-/).props.testID.replace("setup-wizard-", "");
    seen.push(page);
    if (page === "done") break;
    await fireEvent.press(screen.getByTestId("setup-next"));
  }
  return seen;
}

test("admin (English only, no language page): camera → notifications → done (no location all the time, battery or brand)", async () => {
  useSessionStore.setState({ user: { _id: "a1", name: "Arjun", role: "admin" } });
  const screen = await render(<SetupWizardScreen navigation={navigation} route={{ params: {} }} />);
  await waitFor(() => expect(screen.getByTestId("setup-wizard-camera")).toBeTruthy());

  expect(await walkPages(screen)).toEqual(["camera", "notifications", "done"]);
});

test("manager: every page as before", async () => {
  useSessionStore.setState({ user: { _id: "m1", name: "Neha", role: "manager" } });
  const screen = await render(<SetupWizardScreen navigation={navigation} route={{ params: {} }} />);
  await waitFor(() => expect(screen.getByTestId("setup-wizard-camera")).toBeTruthy());

  const pages = await walkPages(screen);
  expect(pages).toEqual(expect.arrayContaining(["camera", "location", "notifications", "battery", "done"]));
});

test("Setup check for an admin lists only the camera and notifications", async () => {
  useSessionStore.setState({ user: { _id: "a1", name: "Arjun", role: "admin" } });
  const screen = await render(<SetupCheckScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByTestId("setup-check-camera")).toBeTruthy());
  expect(screen.getByTestId("setup-check-notifications")).toBeTruthy();
  ["location", "locationAlways", "locationOn", "battery", "brand"].forEach((key) =>
    expect(screen.queryByTestId(`setup-check-${key}`)).toBeNull()
  );
});
