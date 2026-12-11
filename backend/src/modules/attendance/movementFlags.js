import { haversineDistanceMeters } from "../../services/geo.service.js";
import { FLAG_CODES, formatDistance } from "./attendanceRules.js";

/**
 * Suspicious-check-in evidence that only shows AFTER the check-in, worked out
 * from the day's location points, site visits and location on/off events.
 * Pure: the caller loads the data. Computed when the admin looks, never
 * stored, so the rules can improve without rewriting any record.
 *
 * Nothing here deducts anything. Each flag carries a plain-language detail
 * so the admin can judge it in one read.
 */

// "Moved" means more than this far from the check-in point.
export const MOVED_METERS = 300;
// Staying put this long right after a FIELD check-in is worth a look
// (typical "checked in at home, left an hour later").
export const NO_MOVEMENT_MINUTES = 60;
// Average road speed used to judge the trip to the first customer, with a
// fixed allowance for parking, tea, a wrong turn.
export const TRAVEL_KMPH = 25;
export const TRAVEL_ALLOWANCE_MINUTES = 30;
// The first visit counts as slow when it took this many times the expected
// trip AND at least an hour more than expected.
export const SLOW_FACTOR = 2;
export const SLOW_MIN_EXTRA_MINUTES = 60;
// A stretch without any location point while checked in.
export const GAP_MINUTES = 20;
// Faster than this between two points that are also far apart is not a road trip.
export const IMPOSSIBLE_KMPH = 150;
export const IMPOSSIBLE_MIN_METERS = 2000;

const minutesBetween = (a, b) => (new Date(b).getTime() - new Date(a).getTime()) / 60000;
const timeLabel = (moment) =>
  new Date(moment).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" });

/**
 * @param record   the attendance record (checkIn.time/coords, checkOut.time)
 * @param pings    the shift's location points, any order ({ coords, capturedAt })
 * @param visits   the employee's site visits that day ({ arrival: { at, coords }, site, customerName })
 * @param events   location on/off events that day ({ type, at, reason })
 * @param now      "now", for a shift that is still open
 * @param workType "field" | "office" — the movement checks are for FIELD staff
 */
export function movementFlags({ record, pings = [], visits = [], events = [], now = new Date(), workType = "field" }) {
  const flags = [];
  const checkInAt = record?.checkIn?.time;
  const origin = record?.checkIn?.coords;

  if (!checkInAt) {
    return flags;
  }

  const add = (code, detail, at) => flags.push({ code, detail, at: at ? new Date(at) : new Date(checkInAt) });
  const shiftEnd = record.checkOut?.time ? new Date(record.checkOut.time) : now;
  const points = pings
    .filter((ping) => ping?.coords?.lat != null && ping?.coords?.lng != null && ping.capturedAt)
    .filter((ping) => new Date(ping.capturedAt) >= new Date(checkInAt) && new Date(ping.capturedAt) <= shiftEnd)
    .sort((a, b) => new Date(a.capturedAt) - new Date(b.capturedAt));

  // 1. Checked in, then did not really move for an hour or more (FIELD only;
  //    an office worker is supposed to stay put).
  if (workType === "field" && origin?.lat != null) {
    const firstMove = points.find((ping) => haversineDistanceMeters(origin, ping.coords) > MOVED_METERS);
    const stayedUntil = firstMove ? new Date(firstMove.capturedAt) : points.length ? new Date(points[points.length - 1].capturedAt) : null;

    if (stayedUntil) {
      const stayedMinutes = minutesBetween(checkInAt, stayedUntil);

      if (stayedMinutes >= NO_MOVEMENT_MINUTES) {
        add(
          FLAG_CODES.NO_MOVEMENT,
          firstMove
            ? `Stayed at the check-in spot for ${Math.round(stayedMinutes)} min before moving (left at ${timeLabel(stayedUntil)}).`
            : `No movement from the check-in spot for ${Math.round(stayedMinutes)} min.`,
          stayedUntil
        );
      }
    }
  }

  // 2. First customer reached much later than the distance justifies (the
  //    "traffic" excuse) — compare the check-in point, the route and arrival.
  const firstVisit = visits
    .filter((visit) => visit?.arrival?.at && new Date(visit.arrival.at) >= new Date(checkInAt))
    .sort((a, b) => new Date(a.arrival.at) - new Date(b.arrival.at))[0];

  if (firstVisit && origin?.lat != null) {
    const target = firstVisit.site?.lat != null ? firstVisit.site : firstVisit.arrival.coords;

    if (target?.lat != null) {
      const distance = haversineDistanceMeters(origin, target);
      const expectedMinutes = (distance / 1000 / TRAVEL_KMPH) * 60 + TRAVEL_ALLOWANCE_MINUTES;
      const actualMinutes = minutesBetween(checkInAt, firstVisit.arrival.at);

      if (actualMinutes > expectedMinutes * SLOW_FACTOR && actualMinutes - expectedMinutes >= SLOW_MIN_EXTRA_MINUTES) {
        const stop = longestStop(points, new Date(checkInAt), new Date(firstVisit.arrival.at));
        const stopText = stop
          ? ` Longest stop on the way: ${Math.round(stop.minutes)} min from ${timeLabel(stop.from)}${
              stop.atCheckIn ? " at the check-in spot" : ""
            }.`
          : "";

        add(
          FLAG_CODES.SLOW_FIRST_VISIT,
          `First customer${firstVisit.customerName ? ` (${firstVisit.customerName})` : ""} is ${formatDistance(distance)} away — about ${Math.round(
            expectedMinutes
          )} min — but was reached after ${Math.round(actualMinutes)} min.${stopText}`,
          firstVisit.arrival.at
        );
      }
    }
  }

  // 3. Big gaps with no location at all while checked in (location off,
  //    tracking stopped, app killed, airplane mode, phone off).
  const gaps = [];
  let previous = new Date(checkInAt);

  points.forEach((ping) => {
    const at = new Date(ping.capturedAt);

    if (minutesBetween(previous, at) >= GAP_MINUTES) {
      gaps.push({ from: previous, to: at });
    }

    previous = at;
  });

  if (minutesBetween(previous, shiftEnd) >= GAP_MINUTES) {
    gaps.push({ from: previous, to: shiftEnd, open: !record.checkOut?.time });
  }

  if (gaps.length) {
    const totalMinutes = gaps.reduce((total, gap) => total + minutesBetween(gap.from, gap.to), 0);
    const longest = gaps.reduce((best, gap) => (minutesBetween(gap.from, gap.to) > minutesBetween(best.from, best.to) ? gap : best));

    add(
      FLAG_CODES.TRACKING_GAPS,
      `${gaps.length} gap${gaps.length > 1 ? "s" : ""} with no location, ${Math.round(totalMinutes)} min in all; the longest from ${timeLabel(
        longest.from
      )} to ${longest.open ? "now" : timeLabel(longest.to)}.`,
      longest.from
    );
  }

  // 4. The phone itself said location was switched off.
  const offEvents = events.filter((event) => event.type === "location_off" && new Date(event.at) >= new Date(checkInAt) && new Date(event.at) <= shiftEnd);

  if (offEvents.length) {
    add(
      FLAG_CODES.LOCATION_OFF,
      `Location was switched off ${offEvents.length} time${offEvents.length > 1 ? "s" : ""}, first at ${timeLabel(offEvents[0].at)}${
        offEvents[0].reason ? ` (${offEvents[0].reason})` : ""
      }.`,
      offEvents[0].at
    );
  }

  // 5. Impossible jumps — two points too far apart for the time between them.
  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1];
    const to = points[index];
    const meters = haversineDistanceMeters(from.coords, to.coords);
    const hours = minutesBetween(from.capturedAt, to.capturedAt) / 60;

    if (meters >= IMPOSSIBLE_MIN_METERS && hours > 0 && meters / 1000 / hours > IMPOSSIBLE_KMPH) {
      add(
        FLAG_CODES.IMPOSSIBLE_SPEED,
        `Jumped ${formatDistance(meters)} in ${Math.max(1, Math.round(hours * 60))} min at ${timeLabel(to.capturedAt)} (${Math.round(
          meters / 1000 / hours
        )} km/h).`,
        to.capturedAt
      );
      break;
    }
  }

  return flags;
}

/** The longest time spent within MOVED_METERS of one spot between two moments. */
function longestStop(points, from, to) {
  const inWindow = points.filter((ping) => new Date(ping.capturedAt) >= from && new Date(ping.capturedAt) <= to);
  let best = null;
  let anchor = 0;

  for (let index = 1; index <= inWindow.length; index += 1) {
    const left = index === inWindow.length || haversineDistanceMeters(inWindow[anchor].coords, inWindow[index].coords) > MOVED_METERS;

    if (left) {
      const minutes = minutesBetween(inWindow[anchor].capturedAt, inWindow[index - 1].capturedAt);

      if (!best || minutes > best.minutes) {
        best = { minutes, from: inWindow[anchor].capturedAt, atCheckIn: anchor === 0 };
      }

      anchor = index;
    }
  }

  return best && best.minutes >= 15 ? best : null;
}
