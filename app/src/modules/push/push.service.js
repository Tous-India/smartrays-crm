import { AppState, PermissionsAndroid, Platform } from "react-native";
import { deleteToken, getToken, onTokenRefresh } from "@react-native-firebase/messaging";
import { isFirebaseAvailable, messaging } from "./firebase";
import { registerPushDevice, unregisterPushDevice } from "./pushApi";
import { getDeviceId } from "../../store/tokenStorage";
import { APP_VERSION } from "../../constants/appVersion";

/**
 * This install's push registration (STEP 4, mobile-backend-plan.md §2).
 *
 * After every sign-in and launch restore the FCM token is sent to
 * `POST /notifications/devices` with the same device id the refresh token
 * carries, so a logout can silence the device from either end; a token the
 * SDK rotates is re-sent the same way. Sign-out unregisters the token first
 * and then deletes it locally, so a phone handed to someone else starts
 * clean. Nothing here throws to a caller — push is a convenience, never a
 * reason a sign-in fails — and with no Firebase config in the build it all
 * quietly does nothing.
 *
 * Notification permission (Android 13+) is the one the tracking disclosure
 * already asks for; `ensureNotificationPermission` asks only when it was
 * never answered, which Android handles as a single dialog per install.
 */
let currentToken = null;
let stopTokenRefresh = null;
let foregroundWatch = null;
let lastForegroundSync = 0;
const FOREGROUND_SYNC_GAP_MS = 60 * 1000;

export async function ensureNotificationPermission() {
  if (Platform.OS !== "android" || Platform.Version < 33) {
    return true;
  }

  const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;

  if (await PermissionsAndroid.check(permission)) {
    return true;
  }

  // Already refused once means Android shows nothing and answers "denied"
  // straight away; already granted answers without a dialog. Either way
  // this is never a second prompt.
  const result = await PermissionsAndroid.request(permission);

  return result === PermissionsAndroid.RESULTS.GRANTED;
}

export async function registerForPush() {
  if (!isFirebaseAvailable()) {
    return null;
  }

  try {
    await ensureNotificationPermission();

    const token = await getToken(messaging());
    await sendToken(token);

    if (!stopTokenRefresh) {
      stopTokenRefresh = onTokenRefresh(messaging(), (refreshed) => {
        sendToken(refreshed).catch(() => {});
      });
    }
    watchForeground();

    return token;
  } catch (error) {
    console.log(`[push] registration skipped: ${error.message}`);
    return null;
  }
}

/**
 * Every time the app comes back to the front (18 Dec 2026), the token is
 * sent again with whether notifications are allowed now — never asking, only
 * telling the server. A person who turned them on in Android's settings
 * starts getting pushes, and the admin's "App notifications off" stays true
 * to the phone. At most once a minute.
 */
function watchForeground() {
  if (foregroundWatch) return;
  foregroundWatch = AppState.addEventListener("change", (state) => {
    if (state !== "active" || Date.now() - lastForegroundSync < FOREGROUND_SYNC_GAP_MS) return;
    lastForegroundSync = Date.now();
    syncPushRegistration().catch(() => {});
  });
}

/** Sends this phone's token and notification state again, without asking for anything. */
export async function syncPushRegistration() {
  if (!isFirebaseAvailable()) {
    return null;
  }
  try {
    const token = await getToken(messaging());
    await sendToken(token);
    return token;
  } catch (error) {
    console.log(`[push] sync skipped: ${error.message}`);
    return null;
  }
}

async function sendToken(token) {
  currentToken = token;
  // The release's own version (the server picks the Android channel by it);
  // package.json's never changes.
  await registerPushDevice({ token, deviceId: await getDeviceId(), appVersion: APP_VERSION, notificationsAllowed: Boolean(await notificationsAllowed()) });
}

/**
 * Sign-out: tell the server first (best effort — the session may already be
 * dead), then drop the token so a new sign-in gets a fresh one.
 */
export async function unregisterForPush() {
  if (!isFirebaseAvailable()) {
    return;
  }

  if (stopTokenRefresh) {
    stopTokenRefresh();
    stopTokenRefresh = null;
  }
  if (foregroundWatch) {
    foregroundWatch.remove();
    foregroundWatch = null;
  }

  const token = currentToken;
  currentToken = null;

  if (token) {
    try {
      await unregisterPushDevice(token);
    } catch (error) {
      // The server-side logout deactivates the device by id regardless.
    }
  }

  try {
    await deleteToken(messaging());
  } catch (error) {
    // Nothing to do: the next sign-in registers whatever token exists then.
  }
}

/** Tests: the token the last registration sent, if any. */
export function getCurrentPushToken() {
  return currentToken;
}

/**
 * Are phone pop-ups allowed? (2026-12-10, Me → Phone pop-ups.) Only checks —
 * never shows Android's dialog. Below Android 13 there is no runtime switch.
 */
export async function notificationsAllowed() {
  if (Platform.OS !== "android" || Platform.Version < 33) {
    return true;
  }
  return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
}
