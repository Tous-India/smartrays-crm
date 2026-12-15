import { NativeModules, PermissionsAndroid } from "react-native";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import FieldCaptureScreen from "./FieldCaptureScreen";
import { checkIn } from "../../attendance/api/attendanceApi";
import { showProblem } from "../../../feedback/feedback";

/**
 * Check In for field staff, indoors (2026-12-10): the line under the camera
 * says how the look is going, and each failure brings its own reason and
 * the one button that fixes it.
 */

jest.mock("../../attendance/api/attendanceApi", () => ({ checkIn: jest.fn(async () => ({})), checkOut: jest.fn() }));
jest.mock("../../../feedback/feedback", () => {
  const actual = jest.requireActual("../../../feedback/feedback");
  return { ...actual, showProblem: jest.fn(), confirmDone: jest.fn() };
});
jest.mock("../components/TapCamera", () => {
  const React = require("react");
  const { Pressable: P, Text: T, View: V } = require("react-native");
  return function TapCameraStub({ status, onPhoto }) {
    return React.createElement(
      V,
      null,
      React.createElement(T, { testID: "status" }, status),
      React.createElement(P, { testID: "shutter", onPress: () => onPhoto({ uri: "file:///photo.jpg" }) })
    );
  };
});


const navigation = { goBack: jest.fn(), addListener: jest.fn(() => () => {}) };
const route = { params: { mode: "check-in" } };
const at = (accuracy) => ({ coords: { latitude: 28.61, longitude: 77.2, accuracy } });

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(PermissionsAndroid, "request").mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
  NativeModules.SmartraysPhone = { getLocationState: jest.fn(async () => ({ enabled: true, network: true })) };
  global.mockGeolocationNext(null);
});

afterEach(() => {
  jest.restoreAllMocks();
  delete NativeModules.SmartraysPhone;
});

test("an indoor fix within 100 m is enough: the photo is sent with it", async () => {
  global.mockGeolocationNext({ pending: true });
  const screen = await render(<FieldCaptureScreen navigation={navigation} route={route} />);

  await waitFor(() => expect(global.mockGeolocationWatchCount()).toBe(1));
  await act(async () => global.mockGeolocationEmit(at(160)));
  expect(screen.getByTestId("status").props.children).toMatch(/now ±160 m/);

  await act(async () => global.mockGeolocationEmit(at(85)));
  await fireEvent.press(screen.getByTestId("shutter"));

  await waitFor(() => expect(checkIn).toHaveBeenCalled());
  expect(checkIn.mock.calls[0][0].coords.accuracy).toBe(85);
});

test("location off → the reason, with Turn on location", async () => {
  NativeModules.SmartraysPhone.getLocationState.mockResolvedValue({ enabled: false, network: false });
  const screen = await render(<FieldCaptureScreen navigation={navigation} route={route} />);

  await waitFor(() => expect(screen.getByTestId("status").props.children).toBe("Location is off. Turn it on."));
  await fireEvent.press(screen.getByTestId("shutter"));

  await waitFor(() => expect(showProblem).toHaveBeenCalled());
  expect(showProblem.mock.calls.at(-1)[0].fix.label).toBe("Turn on location");
  expect(checkIn).not.toHaveBeenCalled();
});

test("Google Location Accuracy off and nothing found → the reason, with Turn on Location Accuracy", async () => {
  NativeModules.SmartraysPhone.getLocationState.mockResolvedValue({ enabled: true, network: false });
  global.mockGeolocationNext({ error: { code: 3 } });
  const screen = await render(<FieldCaptureScreen navigation={navigation} route={route} />);

  await fireEvent.press(screen.getByTestId("shutter"));

  await waitFor(() => expect(showProblem).toHaveBeenCalled());
  expect(showProblem.mock.calls.at(-1)[0].message).toBe("Google Location Accuracy is off. Turn it on to check in indoors.");
  expect(showProblem.mock.calls.at(-1)[0].fix.label).toBe("Turn on Location Accuracy");
});

test("permission blocked → Open settings; nothing found in time → Try again", async () => {
  PermissionsAndroid.request.mockResolvedValue(PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN);
  const blocked = await render(<FieldCaptureScreen navigation={navigation} route={route} />);
  await fireEvent.press(blocked.getByTestId("shutter"));
  await waitFor(() => expect(showProblem.mock.calls.at(-1)?.[0].fix.label).toBe("Open settings"));
  await blocked.unmount();

  PermissionsAndroid.request.mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
  global.mockGeolocationNext({ error: { code: 3 } });
  const timeout = await render(<FieldCaptureScreen navigation={navigation} route={route} />);
  await fireEvent.press(timeout.getByTestId("shutter"));
  await waitFor(() =>
    expect(showProblem.mock.calls.at(-1)?.[0].message).toBe("Location not found. Move near a window or door and try again.")
  );
  expect(showProblem.mock.calls.at(-1)[0].fix.label).toBe("Try again");
});

test("only an imprecise fix in the time → sent as it is; the server decides", async () => {
  global.mockGeolocationNext({ pending: true });
  const screen = await render(<FieldCaptureScreen navigation={navigation} route={route} />);
  await waitFor(() => expect(global.mockGeolocationWatchCount()).toBe(1));
  await act(async () => global.mockGeolocationEmit(at(400)));
  await fireEvent.press(screen.getByTestId("shutter"));
  expect(checkIn).not.toHaveBeenCalled();

  await act(async () => global.mockGeolocationEmit({ error: { code: 3 } }));

  await waitFor(() => expect(checkIn).toHaveBeenCalled());
  expect(checkIn.mock.calls[0][0].coords.accuracy).toBe(400);
});

test("face check (flag only): two faces in the selfie still check in, with the count sent along", async () => {
  global.mockFaceDetection.next = [{}, {}];
  global.mockGeolocationNext({ pending: true });
  const screen = await render(<FieldCaptureScreen navigation={navigation} route={route} />);

  try {
    await waitFor(() => expect(global.mockGeolocationWatchCount()).toBe(1));
    await act(async () => global.mockGeolocationEmit(at(30)));
    await fireEvent.press(screen.getByTestId("shutter"));

    await waitFor(() => expect(checkIn).toHaveBeenCalled());
    expect(checkIn.mock.calls[0][0].faceCheck).toEqual({ faces: 2, checked: true });
    expect(checkIn.mock.calls[0][0].photoUri).toBe("file:///photo.jpg");
  } finally {
    global.mockFaceDetection.next = null;
  }
});

// App audit, 2026-12-15: location switched on from the quick settings (the app
// never left the screen, so nothing looked again) left every photo refused.
test("location was off, now it is on: the next photo looks again and checks in", async () => {
  NativeModules.SmartraysPhone.getLocationState.mockResolvedValue({ enabled: false, network: false });
  const screen = await render(<FieldCaptureScreen navigation={navigation} route={route} />);
  await waitFor(() => expect(screen.getByTestId("status").props.children).toBe("Location is off. Turn it on."));

  NativeModules.SmartraysPhone.getLocationState.mockResolvedValue({ enabled: true, network: true });
  global.mockGeolocationNext(at(12));
  await fireEvent.press(screen.getByTestId("shutter"));

  await waitFor(() => expect(checkIn).toHaveBeenCalled());
  expect(showProblem).not.toHaveBeenCalled();
});
