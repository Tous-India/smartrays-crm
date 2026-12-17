import { useEffect, useState } from "react";
import { Linking, NativeModules } from "react-native";
import { getOemGuidance } from "../tracking/oem.utils";
import * as tracking from "../tracking/trackingAdapter";
import { getDisclosureAnswer, requestTrackingPermissions } from "../tracking/tracking.service";
import { DISCLOSURE_ANSWERS } from "../../constants/tracking.constants";
import { CAMERA_PERMISSION, PERMISSION_STATUS, hasPermission, openAppSettings, requestPermission } from "../../utils/permissions.utils";
import { readSetting, writeSetting } from "../../store/settingsStorage";

/**
 * What a phone needs for the shift to be recorded properly (2026-12-08,
 * first-time setup and the "Setup check"): camera, location allowed "all the
 * time", the phone's location switch on, notifications, Android's battery
 * optimisation off for Smartrays, and — on brands that kill background apps
 * — the brand's own auto-start setting (which no API can read, so a person
 * confirms it once).
 *
 * Only reads and opens the phone's own settings; nothing here changes how
 * tracking or the shift work.
 */
export const SETUP_DONE_SETTING = "setup.done";
const OEM_CONFIRMED_SETTING = "setup.oemConfirmed";

function phone() {
  return NativeModules.SmartraysPhone;
}

async function safe(promise, fallback) {
  try {
    return await promise;
  } catch {
    return fallback;
  }
}

export async function readPhoneSetup() {
  const [camera, permissions, locationOn, batteryFree, disclosure, oemConfirmed] = await Promise.all([
    safe(hasPermission(CAMERA_PERMISSION), false),
    safe(tracking.getPermissionState(), { fine: false, background: false, notifications: false }),
    safe(phone()?.isLocationEnabled?.() ?? Promise.resolve(true), true),
    safe(phone()?.isIgnoringBatteryOptimizations?.() ?? Promise.resolve(false), false),
    safe(getDisclosureAnswer(), null),
    safe(readSetting(OEM_CONFIRMED_SETTING), null),
  ]);
  const oem = getOemGuidance();

  return {
    camera: Boolean(camera),
    location: Boolean(permissions.fine),
    // getDisclosureAnswer() gives { answer, version } (or null), not the bare answer.
    locationAlways: Boolean(permissions.background) && disclosure?.answer === DISCLOSURE_ANSWERS.GRANTED,
    locationOn: locationOn !== false,
    notifications: Boolean(permissions.notifications),
    battery: Boolean(batteryFree),
    oem,
    oemConfirmed: Boolean(oemConfirmed),
    disclosure,
  };
}

/** The items a phone still needs, in the order setup asks for them. */
export function missingItems(state) {
  if (!state) return [];
  return [
    !state.camera && "camera",
    (!state.location || !state.locationAlways || !state.locationOn) && "location",
    !state.notifications && "notifications",
    !state.battery && "battery",
    state.oem && !state.oemConfirmed && "brand",
  ].filter(Boolean);
}

export async function allowCamera() {
  const status = await requestPermission(CAMERA_PERMISSION);
  if (status === PERMISSION_STATUS.BLOCKED) await openAppSettings();
  return status;
}

/**
 * Location "all the time". The Google Play disclosure must come first and is
 * its own screen (TrackingDisclosure) — the caller navigates there when this
 * returns "disclosure". With the disclosure already accepted, the system
 * questions are asked straight away.
 */
export async function allowLocation() {
  if ((await getDisclosureAnswer())?.answer !== DISCLOSURE_ANSWERS.GRANTED) {
    return "disclosure";
  }
  const granted = await requestTrackingPermissions();
  if (granted.fine === PERMISSION_STATUS.BLOCKED || granted.background === PERMISSION_STATUS.BLOCKED) {
    await openAppSettings();
  }
  return "asked";
}

export function openLocationSwitch() {
  return Linking.sendIntent("android.settings.LOCATION_SOURCE_SETTINGS").catch(() => openAppSettings());
}

export async function allowNotifications() {
  const status = await tracking.requestNotifications();
  if (status === PERMISSION_STATUS.BLOCKED) await openAppSettings();
  return status;
}

/** Android's own list, where the person picks "Don't optimise" for Smartrays (Play restricts the direct dialog). */
/**
 * Android's one-tap "always run in the background?" prompt first; only on a
 * phone without it, the list of every app (where the person must find
 * Smartrays) — and the app's own page as the last resort.
 */
export async function openBatterySettings() {
  if (await safe(phone()?.requestIgnoreBatteryOptimizations?.() ?? Promise.resolve(false), false)) return;
  await Linking.sendIntent("android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS").catch(() => openAppSettings());
}

export function confirmBrandSetting() {
  return writeSetting(OEM_CONFIRMED_SETTING, new Date().toISOString());
}

export async function markSetupDone() {
  await writeSetting(SETUP_DONE_SETTING, new Date().toISOString());
}

/** null while reading; then true/false — whether first-time setup was finished on this phone. */
export function useSetupDone() {
  const [done, setDone] = useState(null);

  useEffect(() => {
    let cancelled = false;
    readSetting(SETUP_DONE_SETTING)
      .catch(() => null)
      .then((value) => !cancelled && setDone(Boolean(value)));
    return () => {
      cancelled = true;
    };
  }, []);

  return done;
}
