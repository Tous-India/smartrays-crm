import Config from "react-native-config";
import { create } from "zustand";
import { APP_BUILD } from "../../constants/appVersion";
import { readSetting, writeSetting } from "../../store/settingsStorage";

/**
 * "A newer app is out" (2026-12-10). On launch, and again when the app comes
 * back to the front a day or more after the last check, the app reads the
 * web's /app/version.json. When its build number is higher than this build's,
 * a banner offers Update, which opens the web's /app download page. It never
 * blocks the app: the banner can be dismissed, and any failure (offline, no
 * file, bad JSON) is silent.
 */
export const CHECK_EVERY_MS = 24 * 60 * 60 * 1000;
const LAST_CHECK_SETTING = "update.lastCheckAt";
const TIMEOUT_MS = 10000;

export function versionFileUrl(webUrl = Config.WEB_APP_URL) {
  return webUrl ? `${webUrl.replace(/\/+$/, "")}/app/version.json` : null;
}

export function downloadPageUrl(webUrl = Config.WEB_APP_URL) {
  return webUrl ? `${webUrl.replace(/\/+$/, "")}/app` : null;
}

export function isDue(lastCheckAt, now = Date.now()) {
  const last = Number(lastCheckAt);
  return !Number.isFinite(last) || last <= 0 || now - last >= CHECK_EVERY_MS;
}

/** The newer release described by version.json, or null when this build is current or the file is unusable. */
export function newerRelease(info, currentBuild = APP_BUILD) {
  const build = Number(info?.build);
  if (!Number.isInteger(build) || build <= currentBuild) {
    return null;
  }

  return { build, version: typeof info.version === "string" ? info.version : String(build) };
}

export async function fetchVersionInfo(url, fetchImpl = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetchImpl(url, { signal: controller.signal, headers: { "Cache-Control": "no-cache" } });
    return response.ok ? await response.json() : null;
  } finally {
    clearTimeout(timer);
  }
}

export const useUpdateStore = create((set) => ({
  available: null,
  dismissed: false,
  setAvailable: (available) => set({ available, dismissed: false }),
  dismiss: () => set({ dismissed: true }),
}));

/**
 * Checks when due (or always with `force`, i.e. on launch). Returns the newer
 * release or null; never throws.
 */
export async function checkForUpdate({ force = false, now = Date.now(), fetchImpl } = {}) {
  const url = versionFileUrl();
  if (!url) {
    return null;
  }

  try {
    if (!force && !isDue(await readSetting(LAST_CHECK_SETTING), now)) {
      return null;
    }

    await writeSetting(LAST_CHECK_SETTING, now);
    const release = newerRelease(await fetchVersionInfo(url, fetchImpl));
    if (release) {
      useUpdateStore.getState().setAvailable(release);
    }

    return release;
  } catch {
    return null;
  }
}
