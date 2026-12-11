import { Linking, NativeModules, PermissionsAndroid } from "react-native";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import CaptureScreen from "./CaptureScreen";
import { checkIn, checkOut } from "../api/attendanceApi";
import { openAppSettings } from "../../../utils/permissions.utils";
import { isLateNow } from "../attendance.utils";

jest.mock("../api/attendanceApi", () => ({ checkIn: jest.fn(), checkOut: jest.fn() }));
jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));
// The clock decides whether a late reason is asked; pinned to on time here.
jest.mock("../attendance.utils", () => ({ ...jest.requireActual("../attendance.utils"), isLateNow: jest.fn(() => false) }));
jest.mock("../../../utils/permissions.utils", () => {
  const actual = jest.requireActual("../../../utils/permissions.utils");
  return { ...actual, openAppSettings: jest.fn() };
});

/**
 * The both-or-nothing rule and the permission/fix outcomes, driven through
 * the mocked camera, resizer and geolocation (jest.setup.js).
 */

const navigation = { goBack: jest.fn() };
const checkInRoute = { params: { mode: "check-in" } };
const checkOutRoute = { params: { mode: "check-out" } };

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(PermissionsAndroid, "request").mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
  global.mockGeolocationNext(null);
  isLateNow.mockReturnValue(false);
});

afterEach(() => {
  jest.restoreAllMocks();
  delete NativeModules.SmartraysPhone;
});

const at = (accuracy) => ({ coords: { latitude: 28.61, longitude: 77.2, accuracy } });

async function takePhoto(screen) {
  await waitFor(() => expect(screen.getByTestId("capture-take-photo")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("capture-take-photo"));
  await waitFor(() => expect(screen.getByTestId("capture-photo-preview")).toBeTruthy());
}

test("confirm stays disabled until BOTH the photo and the location are present", async () => {
  global.mockGeolocationNext({ coords: { latitude: 28.61, longitude: 77.2, accuracy: 9 } });
  const screen = await render(<CaptureScreen navigation={navigation} route={checkInRoute} />);

  await waitFor(() => expect(screen.getByTestId("capture-location-found")).toBeTruthy());
  expect(screen.getByTestId("capture-confirm").props.accessibilityState.disabled).toBe(true);
  expect(screen.getByText("Take a photo to continue.")).toBeTruthy();

  await takePhoto(screen);

  expect(screen.getByText(/Photo ready · 184 KB/)).toBeTruthy();
  expect(screen.getByTestId("capture-confirm").props.accessibilityState.disabled).toBe(false);
  expect(screen.queryByTestId("capture-blocking-reason")).toBeNull();
});

test("check-in sends the compressed photo and the coords WITH accuracy, then goes back", async () => {
  global.mockGeolocationNext({ coords: { latitude: 28.61, longitude: 77.2, accuracy: 9 } });
  checkIn.mockResolvedValueOnce({ data: { data: {} } });
  const screen = await render(<CaptureScreen navigation={navigation} route={checkInRoute} />);

  await takePhoto(screen);
  await waitFor(() => expect(screen.getByTestId("capture-confirm").props.accessibilityState.disabled).toBe(false));
  await fireEvent.press(screen.getByTestId("capture-confirm"));

  await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
  expect(checkIn).toHaveBeenCalledWith({
    coords: { lat: 28.61, lng: 77.2, accuracy: 9 },
    photoUri: "file:///tmp/photo-small.jpg",
    faceCheck: { faces: 1, checked: true },
  }, { requestKey: expect.any(String) });
  expect(checkOut).not.toHaveBeenCalled();
});

test("no face in the selfie still checks in — the count goes along as a flag, nothing blocks", async () => {
  global.mockFaceDetection.next = [];
  global.mockGeolocationNext({ coords: { latitude: 28.61, longitude: 77.2, accuracy: 9 } });
  checkIn.mockResolvedValueOnce({ data: { data: {} } });
  const screen = await render(<CaptureScreen navigation={navigation} route={checkInRoute} />);

  try {
    await takePhoto(screen);
    await waitFor(() => expect(screen.getByTestId("capture-confirm").props.accessibilityState.disabled).toBe(false));
    await fireEvent.press(screen.getByTestId("capture-confirm"));

    await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
    expect(checkIn.mock.calls[0][0].faceCheck).toEqual({ faces: 0, checked: true });
  } finally {
    global.mockFaceDetection.next = null;
  }
});

test("a face check that fails is sent as checked: false and the check-out goes through", async () => {
  global.mockFaceDetection.next = new Error("not linked");
  global.mockGeolocationNext({ coords: { latitude: 28.61, longitude: 77.2, accuracy: 9 } });
  checkOut.mockResolvedValueOnce({ data: { data: {} } });
  const screen = await render(<CaptureScreen navigation={navigation} route={checkOutRoute} />);

  try {
    await takePhoto(screen);
    await waitFor(() => expect(screen.getByTestId("capture-confirm").props.accessibilityState.disabled).toBe(false));
    await fireEvent.press(screen.getByTestId("capture-confirm"));

    await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
    expect(checkOut.mock.calls[0][0].faceCheck).toEqual({ checked: false, reason: "failed" });
  } finally {
    global.mockFaceDetection.next = null;
  }
});

test("check-out mode calls the check-out endpoint and shows the server's refusal", async () => {
  const error = new Error("refused");
  error.response = { status: 409, data: { message: "No open check-in found — check in before checking out." } };
  checkOut.mockRejectedValueOnce(error);
  const screen = await render(<CaptureScreen navigation={navigation} route={checkOutRoute} />);

  await takePhoto(screen);
  await waitFor(() => expect(screen.getByTestId("capture-confirm").props.accessibilityState.disabled).toBe(false));
  await fireEvent.press(screen.getByTestId("capture-confirm"));

  expect(await screen.findByText("No open check-in found — check in before checking out.")).toBeTruthy();
  expect(navigation.goBack).not.toHaveBeenCalled();
});

test("while looking it shows the seconds and the accuracy so far (indoors, 2026-12-10)", async () => {
  global.mockGeolocationNext({ pending: true });
  const screen = await render(<CaptureScreen navigation={navigation} route={checkInRoute} />);

  await waitFor(() => expect(screen.getByText(/Finding your location… 0 s \(up to 45 s\)/)).toBeTruthy());
  await waitFor(() => expect(global.mockGeolocationWatchCount()).toBe(1));
  await act(async () => global.mockGeolocationEmit(at(240)));

  expect(screen.getByTestId("capture-location-progress").props.children).toMatch(/now ±240 m/);

  await act(async () => global.mockGeolocationEmit(at(70)));
  await waitFor(() => expect(screen.getByTestId("capture-location-found")).toBeTruthy());
});

test("a poor fix is offered, not taken: Use anyway enables confirm", async () => {
  global.mockGeolocationNext({ pending: true });
  const screen = await render(<CaptureScreen navigation={navigation} route={checkInRoute} />);

  await waitFor(() => expect(global.mockGeolocationWatchCount()).toBe(1));
  await act(async () => global.mockGeolocationEmit(at(420)));
  // The provider's time is up with only the imprecise fix.
  await act(async () => global.mockGeolocationEmit({ error: { code: 3 } }));
  await waitFor(() => expect(screen.getByTestId("capture-location-poor")).toBeTruthy());
  expect(screen.getByText(/±420 m/)).toBeTruthy();
  await takePhoto(screen);
  expect(screen.getByTestId("capture-confirm").props.accessibilityState.disabled).toBe(true);

  await fireEvent.press(screen.getByTestId("capture-location-accept"));

  await waitFor(() => expect(screen.getByTestId("capture-confirm").props.accessibilityState.disabled).toBe(false));
});

test("a GPS timeout ends with a message and a retry, never a hang", async () => {
  global.mockGeolocationNext({ error: { code: 3 } });
  const screen = await render(<CaptureScreen navigation={navigation} route={checkInRoute} />);

  await waitFor(() => expect(screen.getByTestId("capture-location-timeout")).toBeTruthy());
  expect(screen.getByText(/Couldn't find your location in 45 seconds/)).toBeTruthy();

  global.mockGeolocationNext({ coords: { latitude: 28.61, longitude: 77.2, accuracy: 5 } });
  await fireEvent.press(screen.getByTestId("capture-location-retry"));

  await waitFor(() => expect(screen.getByTestId("capture-location-found")).toBeTruthy());
});

test("camera denied once explains and asks again; blocked links to the app settings", async () => {
  PermissionsAndroid.request.mockImplementation(async (permission) =>
    permission === PermissionsAndroid.PERMISSIONS.CAMERA
      ? PermissionsAndroid.RESULTS.DENIED
      : PermissionsAndroid.RESULTS.GRANTED
  );
  const screen = await render(<CaptureScreen navigation={navigation} route={checkInRoute} />);

  await waitFor(() => expect(screen.getByTestId("capture-camera-denied")).toBeTruthy());
  expect(screen.queryByTestId("capture-take-photo")).toBeNull();

  PermissionsAndroid.request.mockImplementation(async (permission) =>
    permission === PermissionsAndroid.PERMISSIONS.CAMERA
      ? PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
      : PermissionsAndroid.RESULTS.GRANTED
  );
  await fireEvent.press(screen.getByTestId("capture-camera-ask"));

  await waitFor(() => expect(screen.getByTestId("capture-camera-blocked")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("capture-camera-settings"));
  expect(openAppSettings).toHaveBeenCalled();
});

test("location blocked links to the app settings, and confirm stays disabled", async () => {
  PermissionsAndroid.request.mockImplementation(async (permission) =>
    permission === PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
      ? PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
      : PermissionsAndroid.RESULTS.GRANTED
  );
  const screen = await render(<CaptureScreen navigation={navigation} route={checkInRoute} />);

  await waitFor(() => expect(screen.getByTestId("capture-location-blocked")).toBeTruthy());
  await takePhoto(screen);
  expect(screen.getByTestId("capture-confirm").props.accessibilityState.disabled).toBe(true);
  expect(screen.getByText("Waiting for your location.")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("capture-location-settings"));
  expect(openAppSettings).toHaveBeenCalled();
});

test("location services off → says so, with a button straight to the phone's location setting (2026-10-23)", async () => {
  const sendIntent = jest.spyOn(Linking, "sendIntent").mockResolvedValue();
  NativeModules.SmartraysPhone = { getLocationState: jest.fn(async () => ({ enabled: false, network: false })) };
  const screen = await render(<CaptureScreen navigation={navigation} route={checkInRoute} />);

  await waitFor(() => expect(screen.getByTestId("capture-location-unavailable")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("capture-location-turn-on"));
  expect(sendIntent).toHaveBeenCalledWith("android.settings.LOCATION_SOURCE_SETTINGS");
});

test("Google Location Accuracy off → a hint while looking, then the reason and a button to its setting (2026-12-10)", async () => {
  const sendIntent = jest.spyOn(Linking, "sendIntent").mockResolvedValue();
  NativeModules.SmartraysPhone = { getLocationState: jest.fn(async () => ({ enabled: true, network: false })) };
  global.mockGeolocationNext({ pending: true });
  const screen = await render(<CaptureScreen navigation={navigation} route={checkInRoute} />);

  await waitFor(() => expect(screen.getByTestId("capture-location-accuracy-hint")).toBeTruthy());
  await waitFor(() => expect(global.mockGeolocationWatchCount()).toBe(1));
  await act(async () => global.mockGeolocationEmit({ error: { code: 3 } }));

  await waitFor(() => expect(screen.getByTestId("capture-location-accuracy-off")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("capture-location-accuracy"));
  expect(sendIntent).toHaveBeenCalledWith("com.google.android.gms.location.settings.LOCATION_ACCURACY");
});

describe("late and early reasons (owner, 2026-12-11)", () => {
  test("after 10:00 a check-in needs a reason, and the reason is sent", async () => {
    isLateNow.mockReturnValue(true);
    global.mockGeolocationNext({ coords: { latitude: 28.61, longitude: 77.2, accuracy: 9 } });
    checkIn.mockResolvedValueOnce({ data: { data: {} } });
    const screen = await render(<CaptureScreen navigation={navigation} route={checkInRoute} />);

    await takePhoto(screen);
    await waitFor(() => expect(screen.getByTestId("capture-location-found")).toBeTruthy());
    expect(screen.getByTestId("capture-confirm").props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText("Write why you are late to continue.")).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId("capture-late-reason"), "  Bike puncture  ");
    await waitFor(() => expect(screen.getByTestId("capture-confirm").props.accessibilityState.disabled).toBe(false));
    await fireEvent.press(screen.getByTestId("capture-confirm"));

    await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
    expect(checkIn).toHaveBeenCalledWith(expect.objectContaining({ lateReason: "Bike puncture" }), expect.anything());
  });

  test("on time there is no reason box", async () => {
    global.mockGeolocationNext({ coords: { latitude: 28.61, longitude: 77.2, accuracy: 9 } });
    const screen = await render(<CaptureScreen navigation={navigation} route={checkInRoute} />);

    await waitFor(() => expect(screen.getByTestId("capture-location-found")).toBeTruthy());
    expect(screen.queryByTestId("capture-late-reason")).toBeNull();
  });

  test("check-out offers an optional early reason and sends it when typed", async () => {
    global.mockGeolocationNext({ coords: { latitude: 28.61, longitude: 77.2, accuracy: 9 } });
    checkOut.mockResolvedValueOnce({ data: { data: {} } });
    const screen = await render(<CaptureScreen navigation={navigation} route={checkOutRoute} />);

    await takePhoto(screen);
    await waitFor(() => expect(screen.getByTestId("capture-confirm").props.accessibilityState.disabled).toBe(false));
    await fireEvent.changeText(screen.getByTestId("capture-early-reason"), "Doctor visit");
    await fireEvent.press(screen.getByTestId("capture-confirm"));

    await waitFor(() => expect(checkOut).toHaveBeenCalledWith(expect.objectContaining({ earlyReason: "Doctor visit" }), expect.anything()));
  });

  test("a fake-GPS fix is passed on as mocked, for the server to flag", async () => {
    global.mockGeolocationNext({ coords: { latitude: 28.61, longitude: 77.2, accuracy: 9 }, mocked: true });
    checkIn.mockResolvedValueOnce({ data: { data: {} } });
    const screen = await render(<CaptureScreen navigation={navigation} route={checkInRoute} />);

    await takePhoto(screen);
    await waitFor(() => expect(screen.getByTestId("capture-confirm").props.accessibilityState.disabled).toBe(false));
    await fireEvent.press(screen.getByTestId("capture-confirm"));

    await waitFor(() =>
      expect(checkIn).toHaveBeenCalledWith(expect.objectContaining({ coords: { lat: 28.61, lng: 77.2, accuracy: 9, mocked: true } }), expect.anything())
    );
  });
});
