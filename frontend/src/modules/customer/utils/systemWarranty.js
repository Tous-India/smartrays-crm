import dayjs from "dayjs";

/**
 * System warranty end (owner, 2026-12-11) = commissioning date + warranty
 * years. Always computed, never stored — the backend's reminder uses the same
 * rule (amc/amcReminders.service.js#systemWarrantyEnd). Null unless both are
 * filled in and the years are more than 0.
 */
export function systemWarrantyEnd(commissioningDate, years) {
  const count = Number(years);
  if (!commissioningDate || years === null || years === undefined || years === "" || !Number.isFinite(count) || count <= 0) {
    return null;
  }
  const start = dayjs(commissioningDate);
  return start.isValid() ? start.add(count, "year") : null;
}
