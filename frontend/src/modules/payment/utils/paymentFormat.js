import dayjs from "dayjs";

/**
 * Display formatting shared by the global Payments table and the customer
 * page's Payments section (§7.70) — one payment must look identical in both
 * places, since both list the same record.
 *
 * Date + time, matching the "DD MMM YYYY" token convention
 * `AttendanceTimeline.jsx`/`LeaveListPage.jsx` use, extended with hours:
 * minutes (12-hour, no seconds) — `Payment.date` is a full `Date` captured
 * with a real time by the Record Payment modal's own `showTime` picker.
 */
//
// Money received on a PROJECT is entered as a day only (stored at midnight
// UTC), so its time would read a made-up "5:30 AM" — show the day alone
// (owner walk-through, 11 Dec 2026). AntD passes the row as the 2nd argument.
export function formatPaymentDate(value, payment) {
  return dayjs(value).format(payment?.projectId ? "DD MMM YYYY" : "DD MMM YYYY, h:mm A");
}

// en-IN pinned: a bare toLocaleString() gave "₹100,000" in an English (US)
// browser while every other money figure reads "₹1,00,000".
export function formatPaymentAmount(value) {
  return `₹${value.toLocaleString("en-IN")}`;
}
