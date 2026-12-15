// Report cells in India time, as text: the Excel and PDF writers format a Date
// in the server's own zone (UTC on Vercel), which would show the day before.
const INDIA = "Asia/Kolkata";

export function indiaDay(date) {
  return date ? new Date(date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: INDIA }) : null;
}

export function indiaTime(date) {
  return date ? new Date(date).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: INDIA }) : null;
}

/** "From 2026-11-01 to 2026-11-30", or undefined for all dates. */
export function rangeText({ from, to }) {
  return [from && `From ${from}`, to && `to ${to}`].filter(Boolean).join(" ") || undefined;
}
