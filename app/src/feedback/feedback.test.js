import { NativeModules, Vibration } from "react-native";
import { AFTER_LEAVING_MS, alertForPush, confirmDone, doneShown, hideFeedback, showProblem, useFeedbackStore } from "./feedback";

/**
 * On the phone a tick drawn while its screen was closing never showed
 * (emulator walk, 2026-12-08): with afterLeaving the sound and vibration come
 * at once and the picture once the screen has closed.
 */
beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(Vibration, "vibrate").mockImplementation(() => {});
  hideFeedback();
});
afterEach(() => {
  hideFeedback();
  jest.useRealTimers();
});

test("a plain tick shows at once and goes 1.8 s after it is on screen", () => {
  confirmDone("Saved");
  expect(useFeedbackStore.getState().current).toMatchObject({ kind: "done", message: "Saved" });
  doneShown();
  jest.advanceTimersByTime(2000);
  expect(useFeedbackStore.getState().current).toBeNull();
});

test("a phone busy for seconds: the tick still stays 1.8 s once it finally appears", () => {
  confirmDone("Check In done", { afterLeaving: true });
  jest.advanceTimersByTime(9000); // Android still closing the camera screen
  expect(useFeedbackStore.getState().current).toMatchObject({ kind: "done" });
  doneShown();
  jest.advanceTimersByTime(1500);
  expect(useFeedbackStore.getState().current).toMatchObject({ kind: "done" });
  jest.advanceTimersByTime(500);
  expect(useFeedbackStore.getState().current).toBeNull();
});

test("a tick that never reports it is on screen still goes in the end", () => {
  confirmDone("Saved");
  jest.advanceTimersByTime(15000);
  expect(useFeedbackStore.getState().current).toBeNull();
});

test("afterLeaving: vibration now, the tick once the screen has closed", () => {
  confirmDone("Check In done", { afterLeaving: true });
  expect(Vibration.vibrate).toHaveBeenCalled();
  expect(useFeedbackStore.getState().current).toBeNull();
  jest.advanceTimersByTime(AFTER_LEAVING_MS);
  expect(useFeedbackStore.getState().current).toMatchObject({ kind: "done", message: "Check In done" });
});

test("a problem that comes first cancels a pending tick", () => {
  confirmDone("Done", { afterLeaving: true });
  showProblem({ message: "No internet" });
  jest.advanceTimersByTime(AFTER_LEAVING_MS + 10);
  expect(useFeedbackStore.getState().current).toMatchObject({ kind: "problem" });
});

test("a push while the app is open plays the phone's notification sound and buzzes; attendance stays quiet", () => {
  const playNotificationSound = jest.fn();
  NativeModules.SmartraysFeedback = { playNotificationSound };
  alertForPush("complaint_assigned");
  expect(playNotificationSound).toHaveBeenCalledTimes(1);
  expect(Vibration.vibrate).toHaveBeenLastCalledWith([0, 200, 100, 200]);
  alertForPush("attendance_check_in");
  expect(playNotificationSound).toHaveBeenCalledTimes(1);
  delete NativeModules.SmartraysFeedback;
  expect(() => alertForPush("leave_approved")).not.toThrow();
});
