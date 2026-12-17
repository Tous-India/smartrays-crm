import { NativeModules } from "react-native";
import { getFreshFix } from "../visits/visits.utils";
import { FINE_LOCATION_PERMISSION, hasPermission } from "../../utils/permissions.utils";
import { FIXES } from "../../feedback/feedback";
import { t } from "../../i18n";

/**
 * Shared by the tap-only job screens (2026-12-08): take a fresh GPS fix and
 * run a server action with it, and turn a location failure into the one
 * button that fixes it.
 */
export async function runWithFix(action) {
  const coords = await getFreshFix();
  return action(coords);
}

async function locationSwitchOn() {
  try {
    return (await NativeModules.SmartraysPhone?.isLocationEnabled?.()) !== false;
  } catch {
    return true;
  }
}

/**
 * A problem for showProblem() when `error` is the phone failing to give a
 * location (not the server refusing) — or null, and the caller shows the
 * server's words.
 */
export async function locationProblem(error, retry) {
  if (!error || error.response || error.request) {
    return null;
  }

  if (!(await locationSwitchOn())) {
    return { message: t("Location is off. Turn it on."), fix: FIXES.location() };
  }

  if (!(await hasPermission(FINE_LOCATION_PERMISSION).catch(() => true))) {
    return { message: t("Location is not allowed for Smartrays."), fix: FIXES.settings() };
  }

  return { message: t("Location not found. Step outside and try again."), fix: FIXES.retry(retry) };
}
