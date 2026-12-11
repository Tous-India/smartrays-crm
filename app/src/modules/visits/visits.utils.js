import Geolocation from "@react-native-community/geolocation";
import { LOCATION_FIX_TIMEOUT_MS } from "../../constants/attendance.constants";
import { FINE_LOCATION_PERMISSION, PERMISSION_STATUS, requestPermission } from "../../utils/permissions.utils";
import { markT, t } from "../../i18n";
import { STATUS_TONES } from "../../theme/tones";

// Verified site visits (2026-10-22): helpers for the app side.

export const VISIT_STATUS_LABEL = {
  not_started: markT("Not started"),
  not_at_site: markT("Not at site"),
  at_site: markT("At the site"),
  left_early: markT("Left early"),
  verified: markT("Done ✓"),
};

/** A visit status in the app's language; the server's word for one the app does not know. */
export function visitStatusLabel(status) {
  return VISIT_STATUS_LABEL[status] ? t(VISIT_STATUS_LABEL[status]) : status;
}

/**
 * Visits for a lead (2026-12-11): the server sends `kind` ("lead" |
 * "customer") and `target` { kind, _id, name, phone }. A lead visit still
 * fills `customer` with the lead's name and `_id: null` — so never open a
 * customer page from `customer._id` without checking this first.
 */
export function isLeadVisit(visit) {
  return visit?.kind === "lead" || visit?.target?.kind === "lead" || Boolean(visit?.lead?._id);
}

/** Who the visit is for — the lead's or the customer's name. */
export function visitTargetName(visit) {
  return visit?.target?.name || visit?.customer?.companyName || visit?.lead?.companyName || visit?.lead?.name || null;
}

export function visitTargetPhone(visit) {
  return visit?.target?.phone || visit?.customer?.phone || visit?.lead?.phone || null;
}

export const NEW_LEAD_TAG = markT("New lead / नया लीड");

// The web's visit colours (theme/status.js), shared since the 2026-12-10 redesign.
export const VISIT_STATUS_TONE = STATUS_TONES.visit;

/** Straight-line distance in metres (the server makes the real decision). */
export function distanceMeters(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function plainDistance(meters) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

/**
 * One fresh, high-accuracy fix — the same request the check-in screen makes.
 * Resolves { lat, lng, accuracy }; rejects with a message the employee can act on.
 */
export async function getFreshFix() {
  const permission = await requestPermission(FINE_LOCATION_PERMISSION);
  if (permission !== PERMISSION_STATUS.GRANTED) {
    throw new Error(t("Location permission is needed to prove you are at the site."));
  }

  return new Promise((resolve, reject) => {
    Geolocation.getCurrentPosition(
      (position) =>
        resolve({ lat: position.coords.latitude, lng: position.coords.longitude, accuracy: position.coords.accuracy }),
      () => reject(new Error(t("Could not get your location. Step into the open and try again."))),
      { enableHighAccuracy: true, timeout: LOCATION_FIX_TIMEOUT_MS, maximumAge: 0 }
    );
  });
}
