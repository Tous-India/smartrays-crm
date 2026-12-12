import { Linking, NativeModules, Vibration } from "react-native";
import { create } from "zustand";
import { getLanguage, t } from "../i18n";
import { readSetting, writeSetting } from "../store/settingsStorage";
import { openLocationAccuracySettings, openLocationSettings } from "../utils/location.utils";

/**
 * What the person feels and hears after an action (2026-12-08, owner's
 * tap-only brief):
 *
 *   confirmDone(message)   a big green tick, a short "ding", a short
 *                          vibration and — unless switched off in Me — the
 *                          confirmation spoken aloud ("आपका चेक-इन हो गया").
 *   showProblem({ message, fix })
 *                          a big red sign, a low tone, a double vibration,
 *                          the message spoken, and ONE button that fixes it
 *                          (FIXES below: turn on location, open settings,
 *                          try again) — or "OK" when nothing on the phone
 *                          can fix it (the server said no).
 *
 * The overlay is FeedbackHost (mounted once, above the navigator). Sound and
 * speech come from the native SmartraysFeedback module (Android
 * ToneGenerator and TextToSpeech, no extra library); without it — Jest, an
 * old build — the overlay and vibration still work, silently.
 */
const DONE_VISIBLE_MS = 1800;
// If the tick window never reports that it is on screen, it still goes.
const DONE_LONGEST_MS = 15000;
const VOICE_SETTING = "app.voice";

export const useFeedbackStore = create(() => ({ current: null }));
export const useVoiceStore = create(() => ({ enabled: true }));

let hideTimer = null;

function nativeFeedback() {
  return NativeModules.SmartraysFeedback;
}

function play(kind) {
  nativeFeedback()?.playTone?.(kind);
}

/**
 * A push that arrived while the app is open: the phone's notification sound
 * and a short buzz, as a closed app would get from Android. Attendance pushes
 * stay quiet, like their silent channel.
 */
export function alertForPush(type) {
  if (String(type || "").startsWith("attendance_")) {
    return;
  }

  nativeFeedback()?.playNotificationSound?.();
  Vibration.vibrate([0, 200, 100, 200]);
}

/** Speaks a line in the app's language, if spoken confirmations are on. */
export function speak(text) {
  if (!text || !useVoiceStore.getState().enabled) {
    return;
  }

  nativeFeedback()?.speak?.(String(text), getLanguage() === "hi" ? "hi-IN" : "en-IN");
}

// How long a screen takes to close (native stack). A tick drawn while the
// screen is closing did not show on the phone (emulator walk, 2026-12-08).
export const AFTER_LEAVING_MS = 450;
let showTimer = null;

export function hideFeedback() {
  clearTimeout(hideTimer);
  clearTimeout(showTimer);
  useFeedbackStore.setState({ current: null });
}

/**
 * The green tick. `spoken` is said instead of `message` when given (a fuller
 * sentence). `afterLeaving`: the caller is closing its screen — the sound,
 * vibration and voice come at once, the picture once the screen has closed.
 */
export function confirmDone(message, { spoken, afterLeaving = false } = {}) {
  clearTimeout(hideTimer);
  clearTimeout(showTimer);
  Vibration.vibrate(80);
  play("success");
  speak(spoken || message);

  // The 1.8 s count starts when the tick is really on screen (doneShown,
  // from FeedbackHost): after a camera screen closes, Android can be busy
  // for seconds, and a tick timed from here was gone before it ever appeared
  // (emulator, 2026-12-08).
  const show = () => {
    useFeedbackStore.setState({ current: { kind: "done", message, id: Date.now() } });
    hideTimer = setTimeout(hideFeedback, DONE_LONGEST_MS);
  };
  if (afterLeaving) {
    showTimer = setTimeout(show, AFTER_LEAVING_MS);
  } else {
    show();
  }
}

/** FeedbackHost: the tick is on screen now — it stays DONE_VISIBLE_MS from here. */
export function doneShown() {
  if (useFeedbackStore.getState().current?.kind !== "done") return;
  clearTimeout(hideTimer);
  hideTimer = setTimeout(hideFeedback, DONE_VISIBLE_MS);
}

/** The red sign with one fixing button. `fix` is one of FIXES (or { label, icon, onPress }). */
export function showProblem({ message, fix, spoken } = {}) {
  clearTimeout(hideTimer);
  clearTimeout(showTimer);
  useFeedbackStore.setState({ current: { kind: "problem", message, fix: fix || FIXES.ok(), id: Date.now() } });
  Vibration.vibrate([0, 120, 90, 120]);
  play("error");
  speak(spoken || message);
}

/** A question with one answer button ("Log out?") — blue, no error sound; the × says no. */
export function askConfirm({ message, answer }) {
  clearTimeout(hideTimer);
  clearTimeout(showTimer);
  useFeedbackStore.setState({ current: { kind: "ask", message, fix: answer, id: Date.now() } });
  speak(message);
}

/** The one button under a problem. Each returns { label, icon, onPress }. */
export const FIXES = {
  location: () => ({
    label: t("Turn on location"),
    icon: "location",
    onPress: () => openLocationSettings(),
  }),
  accuracy: () => ({ label: t("Turn on Location Accuracy"), icon: "wifi", onPress: () => openLocationAccuracySettings() }),
  settings: () => ({ label: t("Open settings"), icon: "settings", onPress: () => Linking.openSettings() }),
  retry: (onPress) => ({ label: t("Try again"), icon: "refresh", onPress }),
  ok: () => ({ label: t("OK"), icon: "checkmark", onPress: () => {} }),
};

export async function loadVoiceSetting() {
  const saved = await readSetting(VOICE_SETTING).catch(() => null);

  useVoiceStore.setState({ enabled: saved !== "off" });
}

export async function setVoiceEnabled(enabled) {
  useVoiceStore.setState({ enabled });
  await writeSetting(VOICE_SETTING, enabled ? "on" : "off").catch(() => {});
}
