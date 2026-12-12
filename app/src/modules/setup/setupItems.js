import { t } from "../../i18n";

/**
 * The setup items as pictures and one-line reasons (2026-12-08; navy
 * outline icons only since the 2026-12-12 redesign). Shared by
 * the first-time setup (one page each) and the Setup check (one row each).
 * Functions, so the words are read in the current language.
 */
export const SETUP_LOOK = {
  camera: { icon: "camera-outline", title: () => t("Camera"), why: () => t("For your photo at Check In and at the site") },
  location: {
    icon: "location-outline",
    title: () => t("Location"),
    why: () => t("So the office knows you are on duty — only while checked in"),
  },
  notifications: { icon: "notifications-outline", title: () => t("Notifications"), why: () => t("So you hear about leave and new work") },
  battery: { icon: "battery-charging-outline", title: () => t("Battery"), why: () => t("So the phone does not stop the app during duty") },
  brand: { icon: "phone-portrait-outline", title: () => t("Phone settings"), why: () => t("Your phone brand also stops apps. Change these once.") },
};

/**
 * An admin (2026-12-10) does not check in and is not tracked, so the items
 * that exist only for tracking — location all the time, battery and the
 * phone brand's setting — are not asked of an admin's phone.
 */
export const TRACKING_ONLY_ITEMS = ["location", "locationAlways", "locationOn", "battery", "brand"];

export function isUntrackedRole(role) {
  return role === "admin";
}
