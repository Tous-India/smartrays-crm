import crypto from "crypto";
import { haversineDistanceMeters as haversineMeters } from "../../services/geo.service.js";

/**
 * Attendance rules approved by the owner on 2026-12-11. Pure functions only —
 * no database — so every rule is tested on its own and the services just
 * apply them.
 *
 * TIME IS ALWAYS THE SERVER'S. A phone's clock can be set to anything, so the
 * band a check-in falls in is read from the moment the server received it, on
 * the India (Asia/Kolkata) clock. The phone's own time is only compared with
 * it, to flag a phone whose clock was changed.
 */

export const ON_TIME_FROM = "09:30";
// Up to and including 10:00 is on time; 10:01–10:05 is ORANGE; from 10:06 RED.
export const ON_TIME_UNTIL_MINUTES = 10 * 60;
export const ORANGE_UNTIL_MINUTES = 10 * 60 + 5;

/** 8.5 working hours make a full day; checking out earlier needs a reason. */
export const FULL_DAY_HOURS = 8.5;

export const LATE_LEVELS = ["on_time", "orange", "red"];

/** Minutes since midnight on the India clock for a moment. */
export function indiaMinutesOfDay(moment) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(moment);
  const hour = Number(parts.find((part) => part.type === "hour").value);
  const minute = Number(parts.find((part) => part.type === "minute").value);

  return hour * 60 + minute;
}

/**
 * The band a check-in falls in. `minutesLate` counts from 10:00 — the end of
 * the on-time window — so ORANGE is 1–5 and RED is 6 or more.
 */
export function lateLevelAt(moment) {
  const minutes = indiaMinutesOfDay(moment);

  if (minutes <= ON_TIME_UNTIL_MINUTES) {
    return { level: "on_time", minutesLate: 0 };
  }

  const minutesLate = minutes - ON_TIME_UNTIL_MINUTES;

  return { level: minutes <= ORANGE_UNTIL_MINUTES ? "orange" : "red", minutesLate };
}

/**
 * Days deducted for a month's CONFIRMED lates (only the ones the admin
 * confirmed; a late the admin ignored is not counted).
 *
 *   0–2 → 0 · 3 → ½ · 4 → 1 · 5 → 1½ · 6 → 2 · each further late +½
 *
 * The owner set 3, 4 and 6. 5, and everything after 6, extend the same
 * half-day steps; they are listed under WAITING FOR OWNER until confirmed.
 */
export function lateDeductionDays(confirmedLates) {
  const count = Math.max(0, Math.floor(Number(confirmedLates) || 0));

  if (count <= 2) {
    return 0;
  }

  return (count - 2) * 0.5;
}

/** Hours worked between check-in and check-out, without breaks. */
export function workedHours(checkInTime, checkOutTime, breakMs = 0) {
  if (!checkInTime || !checkOutTime) {
    return null;
  }

  const ms = new Date(checkOutTime).getTime() - new Date(checkInTime).getTime() - (breakMs || 0);

  return Math.max(0, ms / 3600000);
}

export function isEarlyCheckOut(hours) {
  return hours != null && hours < FULL_DAY_HOURS;
}

// --- Check-in flags ("suspicious" evidence; never a deduction by itself) ---

export const FLAG_CODES = {
  MOCK_LOCATION: "mock_location",
  DEVICE_TIME_OFF: "device_time_off",
  POOR_ACCURACY: "poor_accuracy",
  NEW_DEVICE: "new_device",
  SHARED_DEVICE: "shared_device",
  PHOTO_REUSED: "photo_reused",
  NO_FACE: "no_face",
  MULTIPLE_FACES: "multiple_faces",
  OUTSIDE_OFFICE: "outside_office",
  LATE_NO_REASON: "late_no_reason",
  NO_MOVEMENT: "no_movement",
  SLOW_FIRST_VISIT: "slow_first_visit",
  TRACKING_GAPS: "tracking_gaps",
  LOCATION_OFF: "location_off",
  IMPOSSIBLE_SPEED: "impossible_speed",
  EARLY_CHECKOUT_NO_REASON: "early_checkout_no_reason",
};

export const DEVICE_TIME_TOLERANCE_MS = 5 * 60 * 1000;
export const POOR_ACCURACY_METERS = 500;

/** SHA-256 of the photo's bytes — the same file sent twice has the same hash. */
export function photoHash(photo) {
  if (!photo) {
    return null;
  }

  let bytes = photo;

  if (typeof photo === "string") {
    const base64 = photo.includes(",") ? photo.slice(photo.indexOf(",") + 1) : photo;
    bytes = Buffer.from(base64, "base64");
  }

  return crypto.createHash("sha256").update(bytes).digest("hex");
}

/**
 * Flags that can be decided the moment a check-in arrives. Everything here is
 * evidence for the admin, nothing blocks the check-in: a false alarm costs the
 * admin one tap, a blocked genuine check-in costs the employee a day.
 *
 * `meta` is what the phone said about itself (all optional — older app
 * versions send none of it): deviceTime, deviceId, mocked, faceCount.
 * `context` is what the server already knows: the user (workType,
 * boundDeviceId), the office fence, whether the photo hash was seen before,
 * and whether another employee used the same phone.
 */
export function checkInFlags({ now, coords, meta = {}, context = {} }) {
  const flags = [];
  const add = (code, detail) => flags.push({ code, detail, at: now });

  if (meta.mocked === true) {
    add(FLAG_CODES.MOCK_LOCATION, "The phone reported a fake (mock) location.");
  }

  if (meta.deviceTime) {
    const deviceMs = new Date(meta.deviceTime).getTime();

    if (!Number.isNaN(deviceMs)) {
      const differenceMs = deviceMs - now.getTime();

      if (Math.abs(differenceMs) > DEVICE_TIME_TOLERANCE_MS) {
        const minutes = Math.round(Math.abs(differenceMs) / 60000);
        add(
          FLAG_CODES.DEVICE_TIME_OFF,
          `Phone clock was ${minutes} min ${differenceMs > 0 ? "ahead of" : "behind"} the server. Server time was used.`
        );
      }
    }
  }

  if (coords?.accuracy != null && coords.accuracy > POOR_ACCURACY_METERS) {
    add(FLAG_CODES.POOR_ACCURACY, `Location was only accurate to ${Math.round(coords.accuracy)} m.`);
  }

  if (meta.deviceId && context.boundDeviceId && meta.deviceId !== context.boundDeviceId) {
    add(FLAG_CODES.NEW_DEVICE, "Checked in from a different phone than the one registered (possible reinstall). If it is the same person, use Reset phone on the user.");
  }

  if (context.sharedWithName) {
    add(FLAG_CODES.SHARED_DEVICE, `The same phone was used by ${context.sharedWithName}.`);
  }

  if (context.photoSeenBefore) {
    add(FLAG_CODES.PHOTO_REUSED, `The same photo was already used on ${context.photoSeenBefore}.`);
  }

  flags.push(...faceFlags({ faces: meta.faceCount, now, when: "check-in" }));

  if (context.workType === "office" && context.office && coords?.lat != null && coords?.lng != null) {
    const distance = haversineMeters(coords, context.office);
    const slack = Math.min(coords.accuracy || 0, POOR_ACCURACY_METERS);

    if (distance - slack > context.office.radiusMeters) {
      add(FLAG_CODES.OUTSIDE_OFFICE, `Checked in ${formatDistance(distance)} from the office.`);
    }
  }

  return flags;
}

/**
 * The selfie's face count (from the app's on-device ML Kit check, or the
 * plain `faceCount` field) as flags: none, or more than one. ML Kit only
 * counts faces — it cannot say WHO it is — so these are the only two flags,
 * and like every flag they never block or deduct anything. No count (an
 * older app, or the check could not run) means no flag.
 */
export function faceFlags({ faces, now, when = "check-in" }) {
  if (!Number.isInteger(faces) || faces < 0 || faces === 1) {
    return [];
  }

  const selfie = when === "check-out" ? "the check-out selfie" : "the selfie";

  if (faces === 0) {
    return [{ code: FLAG_CODES.NO_FACE, detail: `No face in ${selfie}.`, at: now }];
  }

  return [{ code: FLAG_CODES.MULTIPLE_FACES, detail: `More than one face in ${selfie} (${faces} found).`, at: now }];
}

export function formatDistance(meters) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}
