import { markT } from "../../i18n";
import { formatMonth } from "../../utils/date.utils";

/**
 * The periods the money screens offer (2026-12-10), as the server's
 * YYYY-MM-DD `from`/`to` (both inclusive), on India's calendar.
 */
export const PERIODS = [
  { value: "this_month", label: markT("This month") },
  { value: "last_month", label: markT("Last month") },
  { value: "last_3_months", label: markT("Last 3 months") },
  { value: "this_year", label: markT("This year") },
];

const pad = (n) => String(n).padStart(2, "0");
const key = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

/** India's today as { y, m (1–12), d }. */
function indiaToday(now) {
  const india = new Date(now.getTime() + 330 * 60000);
  return { y: india.getUTCFullYear(), m: india.getUTCMonth() + 1, d: india.getUTCDate() };
}

function lastDayOf(y, m) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function periodRange(period, now = new Date()) {
  const { y, m, d } = indiaToday(now);
  if (period === "last_month") {
    const py = m === 1 ? y - 1 : y;
    const pm = m === 1 ? 12 : m - 1;
    return { from: key(py, pm, 1), to: key(py, pm, lastDayOf(py, pm)) };
  }
  if (period === "last_3_months") {
    const start = new Date(Date.UTC(y, m - 3, 1));
    return { from: key(start.getUTCFullYear(), start.getUTCMonth() + 1, 1), to: key(y, m, d) };
  }
  if (period === "this_year") {
    return { from: key(y, 1, 1), to: key(y, m, d) };
  }
  return { from: key(y, m, 1), to: key(y, m, d) };
}

/** "2026-11" → the month as the app writes it (Hindi month names in Hindi). */
export function monthLabel(month) {
  const [y, m] = String(month).split("-").map(Number);
  return m ? formatMonth(new Date(y, m - 1, 1)) : String(month);
}
