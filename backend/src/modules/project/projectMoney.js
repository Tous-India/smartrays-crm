/**
 * A project's money (owner, Part 3, 2026-12-11). Pure arithmetic, no database:
 * the service passes in the project, its receipts and its expenses.
 *
 * GST per project, two ways:
 * - single: one rate (5, 18 or any other %) on the whole base amount;
 * - split: part of the base at a low rate, the rest at a high rate. The owner's
 *   default is 70% of the base at 5% and 30% at 18%; every number is editable.
 *
 * Profit is what came in minus what went out: received − expenses (the brief's
 * own definition, so GST is not taken out of it).
 */
export const DEFAULT_GST = Object.freeze({ mode: "split", rate: 18, splitLowPercent: 70, lowRate: 5, highRate: 18 });

const round2 = (value) => Math.round(value * 100) / 100;

export function gstBreakup(baseAmount, gst = {}) {
  const base = Number(baseAmount) || 0;
  const mode = gst.mode === "single" ? "single" : "split";

  if (mode === "single") {
    const rate = Number(gst.rate ?? DEFAULT_GST.rate) || 0;
    const tax = round2((base * rate) / 100);
    return { mode, base, lines: [{ label: `GST ${rate}%`, base, rate, tax }], gstTotal: tax, total: round2(base + tax) };
  }

  const lowPercent = Number(gst.splitLowPercent ?? DEFAULT_GST.splitLowPercent);
  const lowRate = Number(gst.lowRate ?? DEFAULT_GST.lowRate);
  const highRate = Number(gst.highRate ?? DEFAULT_GST.highRate);
  const lowBase = round2((base * lowPercent) / 100);
  const highBase = round2(base - lowBase);
  const lowTax = round2((lowBase * lowRate) / 100);
  const highTax = round2((highBase * highRate) / 100);

  return {
    mode,
    base,
    lines: [
      { label: `${lowPercent}% at ${lowRate}%`, base: lowBase, rate: lowRate, tax: lowTax },
      { label: `${round2(100 - lowPercent)}% at ${highRate}%`, base: highBase, rate: highRate, tax: highTax },
    ],
    gstTotal: round2(lowTax + highTax),
    total: round2(base + lowTax + highTax),
  };
}

/** India calendar day as "YYYY-MM-DD" (UTC+5:30, no daylight saving). */
function indiaDay(date) {
  return new Date(new Date(date).getTime() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

export function projectMoney(project, receipts = [], expenses = [], now = new Date()) {
  const breakup = gstBreakup(project.baseAmount, project.gst || DEFAULT_GST);
  const received = round2(receipts.reduce((sum, item) => sum + (Number(item.amount) || 0), 0));
  const spent = round2(expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0));
  const pending = round2(Math.max(breakup.total - received, 0));
  const due = project.pendingDueDate ? indiaDay(project.pendingDueDate) : null;

  return {
    ...breakup,
    received,
    expenses: spent,
    pending,
    dueDate: project.pendingDueDate || null,
    overdue: Boolean(due && pending > 0 && indiaDay(now) >= due),
    profit: round2(received - spent),
  };
}
