// Live staff status groups, shared by the "Live staff" card and the staff KPI.
// The same groups as the app's "Today at a glance" and the Live Map counts.

/** On a shift right now (checked in, whatever the phone is doing). */
export const ON_SHIFT = ["moving", "stationary", "at_site", "offline", "location_off", "disconnected"];

/** On a shift but someone needs to act. */
export const ATTENTION = ["location_off", "disconnected"];

/** The breakdown shown on the dashboard, in reading order. Colours: theme/status.js "live". */
export const LIVE_BREAKDOWN = [
  { key: "moving", label: "Moving" },
  { key: "at_site", label: "At site" },
  { key: "stationary", label: "Stationary" },
  { key: "offline", label: "Offline" },
  { key: "location_off", label: "Location off" },
  { key: "disconnected", label: "Disconnected" },
];

export function countStatuses(people, statuses) {
  return (people || []).filter((person) => statuses.includes(person.status)).length;
}
