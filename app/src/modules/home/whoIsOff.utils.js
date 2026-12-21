/** Who's on leave (21 Dec 2026) — the same rules as the web card. */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const IST_MS = 330 * 60 * 1000;

/** Today in India, YYYY-MM-DD (leave days are India days). */
export function indiaToday(now = new Date()) {
  return new Date(now.getTime() + IST_MS).toISOString().slice(0, 10);
}

export function addDays(key, days) {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const parts = (key) => {
  const d = new Date(`${key}T00:00:00Z`);
  return { day: d.getUTCDate(), month: MONTHS[d.getUTCMonth()], weekday: DAYS[d.getUTCDay()] };
};
/** "23 Dec" */
export const shortDate = (key) => `${parts(key).day} ${parts(key).month}`;
/** "Tue 22 Dec" */
export const dayDate = (key) => `${parts(key).weekday} ${shortDate(key)}`;

/** Splits the server's list into today's and later this week. */
export function splitWhoIsOff(people = [], today = indiaToday()) {
  return {
    today: people.filter((p) => p.from <= today && p.to >= today),
    later: people.filter((p) => p.from > today),
  };
}

/** `{ text, params }` for t(): "till {date}" / "Half day" / "Short leave" / "Today". */
export function todayLabel(person, today) {
  if (person.kind === "half") return { text: "Half day" };
  if (person.kind === "short") return { text: "Short leave" };
  return person.to > today ? { text: "till {date}", params: { date: shortDate(person.to) } } : { text: "Today" };
}

/** "Tue 22 Dec" or "Tue 22 – Thu 24 Dec" (the kind is added by the card). */
export function rangeText(person) {
  if (person.from === person.to) return dayDate(person.from);
  const a = parts(person.from);
  return `${a.weekday} ${a.day} – ${dayDate(person.to)}`;
}
