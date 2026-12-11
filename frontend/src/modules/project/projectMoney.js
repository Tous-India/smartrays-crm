/**
 * Live GST preview for the project form — the same arithmetic as
 * backend/src/modules/project/projectMoney.js#gstBreakup (the server's numbers
 * are what is saved and shown afterwards; this only previews while typing).
 */
export const DEFAULT_SPLIT = Object.freeze({ mode: "split", splitLowPercent: 70, lowRate: 5, highRate: 18 });

const round2 = (value) => Math.round(value * 100) / 100;

export function gstBreakup(baseAmount, gst = DEFAULT_SPLIT) {
  const base = Number(baseAmount) || 0;

  if (gst?.mode === "single") {
    const rate = Number(gst.rate) || 0;
    const tax = round2((base * rate) / 100);
    return { lines: [{ label: `GST ${rate}%`, base, tax }], gstTotal: tax, total: round2(base + tax) };
  }

  const lowPercent = Number(gst?.splitLowPercent ?? 70);
  const lowRate = Number(gst?.lowRate ?? 5);
  const highRate = Number(gst?.highRate ?? 18);
  const lowBase = round2((base * lowPercent) / 100);
  const highBase = round2(base - lowBase);
  const lowTax = round2((lowBase * lowRate) / 100);
  const highTax = round2((highBase * highRate) / 100);
  return {
    lines: [
      { label: `${lowPercent}% at ${lowRate}%`, base: lowBase, tax: lowTax },
      { label: `${round2(100 - lowPercent)}% at ${highRate}%`, base: highBase, tax: highTax },
    ],
    gstTotal: round2(lowTax + highTax),
    total: round2(base + lowTax + highTax),
  };
}

export const PROJECT_STATUS_LABELS = { active: "Ongoing", paused: "On hold", completed: "Completed" };
export const PROJECT_STATUS_COLORS = { active: "blue", paused: "orange", completed: "green" };

export function gstSummary(gst) {
  if (!gst) return "—";
  if (gst.mode === "single") return `GST ${gst.rate}%`;
  return `Split: ${gst.splitLowPercent}% at ${gst.lowRate}% + ${100 - gst.splitLowPercent}% at ${gst.highRate}%`;
}
