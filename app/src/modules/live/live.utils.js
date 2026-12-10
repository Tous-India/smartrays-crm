import { isHindi, markT, t } from "../../i18n";
import { TONES, toneFor } from "../../theme/tones";

// Live employee status (2026-10-23): plain words for what the server sends.
// The names and colours themselves come from GET /location/config.

export const COUNTED = ["moving", "stationary", "at_site", "offline", "location_off", "disconnected"];

// Filters that cover more than one status ("today at a glance").
export const FILTER_GROUPS = {
  on_shift: COUNTED,
  attention: ["location_off", "disconnected"],
};

export const GROUP_LABELS = {
  on_shift: markT("On shift"),
  attention: markT("Need attention"),
  not_checked_in: markT("Not checked in"),
  checked_out: markT("Checked out"),
  on_leave: markT("On leave"),
};

/** Does this person match the list's filter — a status key or a group? */
export function matchesFilter(person, filter) {
  if (!filter) return true;
  return (FILTER_GROUPS[filter] ?? [filter]).includes(person.status);
}

// The same colours the server serves — used only until the config has loaded.
export const FALLBACK_META = {
  moving: { label: markT("Moving"), color: "#1971c2" },
  stationary: { label: markT("Stationary"), color: "#f08c00" },
  at_site: { label: markT("At site"), color: "#2f9e44" },
  offline: { label: markT("Offline"), color: "#868e96" },
  location_off: { label: markT("Location off"), color: "#e03131" },
  disconnected: { label: markT("Disconnected"), color: "#343a40" },
  checked_out: { label: markT("Checked out"), color: "#495057" },
  not_checked_in: { label: markT("Not checked in"), color: "#adb5bd" },
  on_leave: { label: markT("On leave"), color: "#7048e8" },
};

/**
 * The status names come from the server; the colours are the CRM's tones
 * (2026-12-10), the same as the web's live map list and legend — so the app
 * and the website never show one status in two colours.
 */
export function withToneColors(meta) {
  return Object.fromEntries(
    Object.entries(meta).map(([key, status]) => {
      const tone = toneFor("live", key);
      return [key, { ...status, tone, color: TONES[tone].solid }];
    })
  );
}

export function metaFrom(statuses) {
  if (!statuses?.length) return withToneColors(FALLBACK_META);
  return withToneColors(Object.fromEntries(statuses.map((status) => [status.key, status])));
}

export function minutesSince(iso, now = Date.now()) {
  return iso ? Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000)) : null;
}

export function duration(minutes) {
  if (minutes === null || minutes === undefined) return "";
  if (minutes < 60) return t("{minutes} min", { minutes });
  return t("{hours} h {minutes} min", { hours: Math.floor(minutes / 60), minutes: String(minutes % 60).padStart(2, "0") });
}

/** The line under a name: what the status means right now. */
export function detailLine(person, now = Date.now()) {
  const parts = [];
  if (person.status === "moving" && person.speedKmh) parts.push(t("about {speed} km/h", { speed: person.speedKmh }));
  if (person.status === "stationary") parts.push(t("at the same place for {time}", { time: duration(minutesSince(person.since, now)) }));
  if (person.place) parts.push(person.place);
  if (person.status === "offline" || person.status === "disconnected") parts.push(t("last synced {time} ago", { time: duration(minutesSince(person.lastSyncAt, now)) }));
  if (person.status === "location_off") parts.push(t("for {time}", { time: duration(minutesSince(person.since, now)) }));
  return parts.join(" · ");
}

// What an employee can do about their own status (GET /location/my-status `fix`).
export const FIX_TEXT = {
  turn_on_location: { message: markT("Location is off on your phone, so your manager cannot see you."), action: markT("Turn on location"), icon: "location" },
  check_internet: { message: markT("No internet. Your locations are saved and will upload when you are back online."), action: markT("Open Wi-Fi settings"), icon: "wifi" },
  open_app: { message: markT("Nothing has reached the office from your phone for a while."), action: markT("Check tracking"), icon: "navigate" },
  charge_phone: { message: markT("Battery is low. Please charge your phone so tracking keeps working."), action: null },
};

/** A status or timeline word from the server ("Moving", "At Sharma site") in the app's language. */
export function liveLabel(label) {
  if (!label) return label;
  const at = isHindi() ? /^At (.+)$/.exec(label) : null;
  if (at && at[1] !== "site") return t("At {place}", { place: at[1] });
  return t(label);
}

/** Today's YYYY-MM-DD in India (the server's day for the timeline), whatever the phone's zone. */
export function todayKey(now = new Date()) {
  const india = new Date(now.getTime() + 330 * 60000);
  return `${india.getUTCFullYear()}-${String(india.getUTCMonth() + 1).padStart(2, "0")}-${String(india.getUTCDate()).padStart(2, "0")}`;
}
