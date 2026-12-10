import { AppState, NativeModules, PermissionsAndroid } from "react-native";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import Geolocation from "@react-native-community/geolocation";
import useLocationFix, { FIX_STATUS } from "./useLocationFix";

/**
 * Every way a fix can end, each as one state with the coords it carries.
 * The permission, the phone's location switches and the provider are all
 * mocked at the module boundary.
 *
 * Indoors (2026-12-10): the fused provider, a last-known start, accept at
 * 100 m, keep improving, up to 45 s, a reason for each failure, and a fresh
 * look when the person comes back from the phone's settings.
 */

const at = (accuracy) => ({ coords: { latitude: 28.61, longitude: 77.2, accuracy } });
let appStateHandler = null;

beforeEach(() => {
  jest.spyOn(PermissionsAndroid, "request").mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
  jest.spyOn(AppState, "addEventListener").mockImplementation((type, handler) => {
    appStateHandler = handler;
    return { remove: jest.fn() };
  });
  NativeModules.SmartraysPhone = { getLocationState: jest.fn(async () => ({ enabled: true, network: true })) };
  global.mockGeolocationNext(null);
  Geolocation.getCurrentPosition.mockClear();
  Geolocation.watchPosition.mockClear();
  Geolocation.setRNConfiguration.mockClear();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  delete NativeModules.SmartraysPhone;
  appStateHandler = null;
});

test("a precise last-known fix → found at once, from the fused provider", async () => {
  global.mockGeolocationNext(at(8));

  const { result } = await renderHook(() => useLocationFix());

  await waitFor(() => expect(result.current.status).toBe(FIX_STATUS.FOUND));
  expect(result.current.coords).toEqual({ lat: 28.61, lng: 77.2, accuracy: 8 });
  expect(Geolocation.setRNConfiguration).toHaveBeenCalledWith(expect.objectContaining({ locationProvider: "playServices" }));
  expect(Geolocation.getCurrentPosition.mock.calls[0][2]).toEqual(
    expect.objectContaining({ enableHighAccuracy: true, maximumAge: 120000, timeout: 45000 })
  );
});

test("an indoor 80 m fix is accepted, then improved while the person lines up the photo", async () => {
  global.mockGeolocationNext({ pending: true });

  const { result } = await renderHook(() => useLocationFix());
  await waitFor(() => expect(global.mockGeolocationWatchCount()).toBe(1));

  await act(async () => global.mockGeolocationEmit(at(80)));
  expect(result.current.status).toBe(FIX_STATUS.FOUND);
  expect(result.current.coords.accuracy).toBe(80);

  await act(async () => global.mockGeolocationEmit(at(140)));
  expect(result.current.coords.accuracy).toBe(80);

  await act(async () => global.mockGeolocationEmit(at(15)));
  expect(result.current.status).toBe(FIX_STATUS.FOUND);
  expect(result.current.coords.accuracy).toBe(15);
  // Precise enough: the watch is stopped.
  expect(global.mockGeolocationWatchCount()).toBe(0);
});

test("while looking it shows the seconds and the best accuracy so far; after 45 s an imprecise fix is poor", async () => {
  jest.useFakeTimers();
  global.mockGeolocationNext({ pending: true });

  const { result } = await renderHook(() => useLocationFix());
  await waitFor(() => expect(global.mockGeolocationWatchCount()).toBe(1));

  await act(async () => global.mockGeolocationEmit(at(350)));
  await act(async () => jest.advanceTimersByTime(5000));
  expect(result.current.status).toBe(FIX_STATUS.LOCATING);
  expect(result.current.elapsedSeconds).toBe(5);
  expect(result.current.coords.accuracy).toBe(350);

  await act(async () => jest.advanceTimersByTime(40000));
  expect(result.current.status).toBe(FIX_STATUS.POOR);
  expect(global.mockGeolocationWatchCount()).toBe(0);

  await act(async () => result.current.acceptPoorFix());
  expect(result.current.status).toBe(FIX_STATUS.FOUND);
  expect(result.current.coords.accuracy).toBe(350);
});

test("nothing in 45 s → timeout; with Google Location Accuracy off → accuracy_off", async () => {
  jest.useFakeTimers();
  global.mockGeolocationNext({ pending: true });

  const first = await renderHook(() => useLocationFix());
  await waitFor(() => expect(global.mockGeolocationWatchCount()).toBe(1));
  await act(async () => jest.advanceTimersByTime(45000));
  expect(first.result.current.status).toBe(FIX_STATUS.TIMEOUT);
  expect(first.result.current.coords).toBeNull();
  await first.unmount();

  NativeModules.SmartraysPhone.getLocationState.mockResolvedValue({ enabled: true, network: false });
  const second = await renderHook(() => useLocationFix());
  await waitFor(() => expect(second.result.current.accuracyOff).toBe(true));
  await act(async () => jest.advanceTimersByTime(45000));
  expect(second.result.current.status).toBe(FIX_STATUS.ACCURACY_OFF);
});

test("location switched off → unavailable, without asking the provider", async () => {
  NativeModules.SmartraysPhone.getLocationState.mockResolvedValue({ enabled: false, network: false });

  const { result } = await renderHook(() => useLocationFix());

  await waitFor(() => expect(result.current.status).toBe(FIX_STATUS.UNAVAILABLE));
  expect(Geolocation.getCurrentPosition).not.toHaveBeenCalled();
  expect(Geolocation.watchPosition).not.toHaveBeenCalled();
});

test("provider errors: denied → blocked; unavailable with the switch now off → unavailable; a passing gap is waited out", async () => {
  global.mockGeolocationNext({ error: { code: 1, message: "x" } });
  const blocked = await renderHook(() => useLocationFix());
  await waitFor(() => expect(blocked.result.current.status).toBe(FIX_STATUS.BLOCKED));
  await blocked.unmount();

  global.mockGeolocationNext({ pending: true });
  const gap = await renderHook(() => useLocationFix());
  await waitFor(() => expect(global.mockGeolocationWatchCount()).toBe(1));
  await act(async () => global.mockGeolocationEmit({ error: { code: 2, message: "indoors" } }));
  expect(gap.result.current.status).toBe(FIX_STATUS.LOCATING);
  await act(async () => global.mockGeolocationEmit(at(60)));
  expect(gap.result.current.status).toBe(FIX_STATUS.FOUND);
  await gap.unmount();

  global.mockGeolocationNext({ pending: true });
  const off = await renderHook(() => useLocationFix());
  await waitFor(() => expect(global.mockGeolocationWatchCount()).toBe(1));
  NativeModules.SmartraysPhone.getLocationState.mockResolvedValue({ enabled: false, network: false });
  await act(async () => global.mockGeolocationEmit({ error: { code: 2, message: "off" } }));
  await waitFor(() => expect(off.result.current.status).toBe(FIX_STATUS.UNAVAILABLE));
});

test("permission denied once → denied; never-ask-again → blocked; neither asks the provider", async () => {
  PermissionsAndroid.request.mockResolvedValueOnce(PermissionsAndroid.RESULTS.DENIED);
  const denied = await renderHook(() => useLocationFix());
  await waitFor(() => expect(denied.result.current.status).toBe(FIX_STATUS.DENIED));

  PermissionsAndroid.request.mockResolvedValueOnce(PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN);
  const blocked = await renderHook(() => useLocationFix());
  await waitFor(() => expect(blocked.result.current.status).toBe(FIX_STATUS.BLOCKED));

  expect(Geolocation.getCurrentPosition).not.toHaveBeenCalled();
});

test("back in the app after turning location on → it looks again by itself", async () => {
  NativeModules.SmartraysPhone.getLocationState.mockResolvedValue({ enabled: false, network: false });
  const { result } = await renderHook(() => useLocationFix());
  await waitFor(() => expect(result.current.status).toBe(FIX_STATUS.UNAVAILABLE));

  NativeModules.SmartraysPhone.getLocationState.mockResolvedValue({ enabled: true, network: true });
  global.mockGeolocationNext(at(30));
  await act(async () => appStateHandler("active"));

  await waitFor(() => expect(result.current.status).toBe(FIX_STATUS.FOUND));
  expect(result.current.coords.accuracy).toBe(30);
});

test("returning to the app while a fix is found does not start over", async () => {
  global.mockGeolocationNext(at(10));
  const { result } = await renderHook(() => useLocationFix());
  await waitFor(() => expect(result.current.status).toBe(FIX_STATUS.FOUND));
  const calls = Geolocation.getCurrentPosition.mock.calls.length;

  await act(async () => appStateHandler("active"));

  expect(Geolocation.getCurrentPosition.mock.calls.length).toBe(calls);
  expect(result.current.status).toBe(FIX_STATUS.FOUND);
});

test("leaving the screen stops the watch", async () => {
  global.mockGeolocationNext({ pending: true });
  const { unmount } = await renderHook(() => useLocationFix());
  await waitFor(() => expect(global.mockGeolocationWatchCount()).toBe(1));

  await unmount();

  expect(global.mockGeolocationWatchCount()).toBe(0);
});
