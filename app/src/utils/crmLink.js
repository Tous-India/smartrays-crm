import Config from "react-native-config";

/**
 * A page of the web CRM (2026-12-11, app B3), for the things that do not fit
 * a phone — the full add-customer wizard, contracts, the activity log, adding
 * or editing an AMC. `path` is the web's own route ("/customers/abc"). Null
 * when the build has no WEB_APP_URL, so the caller hides its button.
 */
export function crmUrl(path = "") {
  if (!Config.WEB_APP_URL) return null;
  const base = Config.WEB_APP_URL.replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
