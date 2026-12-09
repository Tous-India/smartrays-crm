import dayjs from "dayjs";

/**
 * Small period helpers for the dashboard (UI redesign 2026-12). The office is
 * in India and the browser runs on India time, so the browser's own calendar
 * is the business calendar here — the same assumption `toLocalDateKey` makes.
 */

/** "YYYY-MM" keys for the last `count` months, oldest first, this month last. */
export function lastMonthKeys(count, now = dayjs()) {
  const keys = [];
  for (let back = count - 1; back >= 0; back -= 1) {
    keys.push(now.subtract(back, "month").format("YYYY-MM"));
  }
  return keys;
}

/** `{ from, to }` (YYYY-MM-DD) covering the last `count` whole months, this month included. */
export function lastMonthsRange(count, now = dayjs()) {
  return {
    from: now.subtract(count - 1, "month").startOf("month").format("YYYY-MM-DD"),
    to: now.endOf("month").format("YYYY-MM-DD"),
  };
}

/**
 * The summary's `byMonth` only lists months that had money in or out. This
 * fills the gaps with zeros so a quiet month shows as zero, not missing.
 */
export function fillMonths(byMonth, keys) {
  const found = new Map((byMonth || []).map((row) => [row.month, row]));
  return keys.map((month) => ({ month, moneyIn: found.get(month)?.moneyIn || 0, moneyOut: found.get(month)?.moneyOut || 0 }));
}

/** Monday 00:00 of the week `now` falls in. */
export function startOfWeekMonday(now = dayjs()) {
  return now.startOf("day").subtract((now.day() + 6) % 7, "day");
}

/**
 * This week so far, and the same stretch of last week (Monday to the same
 * weekday and time), so Tuesday morning is compared with last Tuesday morning,
 * not with a whole finished week.
 */
export function weekWindows(now = dayjs()) {
  const thisStart = startOfWeekMonday(now);
  const lastStart = thisStart.subtract(7, "day");
  return { thisStart, thisEnd: now, lastStart, lastEnd: now.subtract(7, "day") };
}

/** Whole-number % change, or null when there is nothing to compare with. */
export function percentChange(current, previous) {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return null;
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 100);
}

/** "Wednesday, 9 December" — the greeting's date line. */
export function todayLine(now = dayjs()) {
  return now.format("dddd, D MMMM");
}

/** Short Indian money for chart axes: ₹950, ₹12.5K, ₹4.2L, ₹1.3Cr. */
export function shortRupees(value) {
  const amount = Math.abs(Number(value) || 0);
  const sign = Number(value) < 0 ? "-" : "";
  const trim = (number) => String(Number(number.toFixed(1)));
  if (amount >= 1e7) return `${sign}₹${trim(amount / 1e7)}Cr`;
  if (amount >= 1e5) return `${sign}₹${trim(amount / 1e5)}L`;
  if (amount >= 1e3) return `${sign}₹${trim(amount / 1e3)}K`;
  return `${sign}₹${Math.round(amount)}`;
}
