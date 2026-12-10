/**
 * The version of THIS build, compared with the web's /app/version.json to
 * tell the user a newer app is out. Must match versionName / versionCode in
 * android/app/build.gradle — `appVersion.test.js` reads that file and fails
 * when they differ, so a release cannot ship with a stale number.
 */
export const APP_VERSION = "1.9";
export const APP_BUILD = 10;
