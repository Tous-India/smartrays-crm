import { Linking, NativeModules } from "react-native";
import Geolocation from "@react-native-community/geolocation";

/**
 * The phone's location switches and the provider the app asks
 * (indoors, 2026-12-10).
 */

let fusedSelected = false;

/**
 * Ask Google Play services' fused provider (GPS + Wi-Fi + mobile network)
 * instead of GPS alone, which rarely gets a fix indoors. The library falls
 * back to the plain Android provider by itself when Play services is missing.
 */
export function selectFusedLocationProvider() {
  if (fusedSelected) {
    return;
  }
  fusedSelected = true;
  try {
    Geolocation.setRNConfiguration({ locationProvider: "playServices", skipPermissionRequests: true });
  } catch {
    fusedSelected = false;
  }
}

/**
 * { enabled, network }: is location switched on, and is the network provider
 * on — off when Google Location Accuracy is off, leaving only GPS. When the
 * phone cannot say, both are assumed on so nothing is blocked by a guess.
 */
export async function readLocationState() {
  const phone = NativeModules.SmartraysPhone;
  try {
    if (phone?.getLocationState) {
      const state = await phone.getLocationState();
      if (state) {
        return { enabled: state.enabled !== false, network: state.network !== false };
      }
    }
    if (phone?.isLocationEnabled) {
      return { enabled: (await phone.isLocationEnabled()) !== false, network: true };
    }
  } catch {
    // fall through
  }
  return { enabled: true, network: true };
}

/** The phone's location switch. */
export function openLocationSettings() {
  return Linking.sendIntent("android.settings.LOCATION_SOURCE_SETTINGS").catch(() => Linking.openSettings());
}

/**
 * Google Location Accuracy (Wi-Fi and mobile network for location). Current
 * Play services name the screen LOCATION_ACCURACY, older ones
 * GOOGLE_LOCATION_ACCURACY (checked on the emulator, 2026-12-10); failing
 * both, the phone's location page, which links to it.
 */
export function openLocationAccuracySettings() {
  return Linking.sendIntent("com.google.android.gms.location.settings.LOCATION_ACCURACY")
    .catch(() => Linking.sendIntent("com.google.android.gms.location.settings.GOOGLE_LOCATION_ACCURACY"))
    .catch(() => openLocationSettings());
}
