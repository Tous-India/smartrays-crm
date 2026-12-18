import { Linking, PermissionsAndroid } from "react-native";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import PushOffBanner from "./PushOffBanner";

/**
 * Home's "Turn on notifications to get new tasks" (18 Dec 2026): only when
 * Android says the app may not notify; the button asks, then opens settings.
 */
jest.mock("./push.service", () => ({ ...jest.requireActual("./push.service"), syncPushRegistration: jest.fn(async () => null) }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: (callback) => require("react").useEffect(() => callback(), [callback]) }));

afterEach(() => jest.restoreAllMocks());

test("hidden while notifications are allowed", async () => {
  jest.spyOn(PermissionsAndroid, "check").mockResolvedValue(true);
  const screen = await render(<PushOffBanner />);
  await waitFor(() => expect(PermissionsAndroid.check).toHaveBeenCalled());
  expect(screen.queryByTestId("push-off-banner")).toBeNull();
});

test("shown when they are off; the button opens the app's settings when Android will not ask", async () => {
  jest.spyOn(PermissionsAndroid, "check").mockResolvedValue(false);
  jest.spyOn(PermissionsAndroid, "request").mockResolvedValue(PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN);
  const openSettings = jest.spyOn(Linking, "openSettings").mockResolvedValue();
  const screen = await render(<PushOffBanner />);

  expect(await screen.findByText("Turn on notifications to get new tasks")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("push-off-turn-on"));
  await waitFor(() => expect(openSettings).toHaveBeenCalledTimes(1));
});

test("the button hides it when Android grants the permission", async () => {
  jest.spyOn(PermissionsAndroid, "check").mockResolvedValue(false);
  jest.spyOn(PermissionsAndroid, "request").mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
  const screen = await render(<PushOffBanner />);
  await screen.findByTestId("push-off-banner");
  await fireEvent.press(screen.getByTestId("push-off-turn-on"));
  await waitFor(() => expect(screen.queryByTestId("push-off-banner")).toBeNull());
});
