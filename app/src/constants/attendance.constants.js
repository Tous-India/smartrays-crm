/**
 * The capture screen's own thresholds (app-plan.md §1.2). These are about
 * the phone's fix, not about attendance rules — the geofence radius, what a
 * violation means and photo retention are the server's (final-plan.md §7.4b,
 * §6.5) and are never evaluated here.
 */
export const LOCATION_FIX_TIMEOUT_MS = 20000;

/**
 * Check-in indoors (2026-12-10): the fused provider (GPS + Wi-Fi + mobile)
 * starts from a fix no older than LAST_KNOWN_MAX_AGE_MS, is accepted at
 * ACCEPTABLE_ACCURACY_METERS and keeps improving until it is PRECISE or
 * LOCATION_FIX_MAX_WAIT_MS have passed.
 */
export const LOCATION_FIX_MAX_WAIT_MS = 45000;
export const LAST_KNOWN_MAX_AGE_MS = 120000;
export const PRECISE_ACCURACY_METERS = 20;

/** A fix less precise than this is offered as "use anyway", not taken silently. */
export const ACCEPTABLE_ACCURACY_METERS = 100;

/** Longest edge and JPEG quality the photo is reduced to before upload. */
export const PHOTO_MAX_EDGE_PX = 1280;
export const PHOTO_JPEG_QUALITY = 70;
