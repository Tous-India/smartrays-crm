import { Linking } from "react-native";
import { openLocationAccuracySettings } from "./location.utils";

afterEach(() => jest.restoreAllMocks());

test("Location Accuracy: the current screen name first, then the older one, then the location page", async () => {
  const sendIntent = jest.spyOn(Linking, "sendIntent").mockRejectedValueOnce(new Error("no")).mockRejectedValueOnce(new Error("no")).mockResolvedValue();

  await openLocationAccuracySettings();

  expect(sendIntent.mock.calls.map((call) => call[0])).toEqual([
    "com.google.android.gms.location.settings.LOCATION_ACCURACY",
    "com.google.android.gms.location.settings.GOOGLE_LOCATION_ACCURACY",
    "android.settings.LOCATION_SOURCE_SETTINGS",
  ]);
});
