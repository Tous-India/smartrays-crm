/**
 * Payroll gap rule (owner's decision, 2026-12-03): a silent window only
 * counts against working hours where the phone recorded NO locations.
 *
 * `connectivityGaps` are the raw windows in which the server heard nothing
 * (no heartbeat). The phone may still have captured fixes during one —
 * queued offline and uploaded later — and each such fix, judged by its
 * `capturedAt`, proves the employee was being tracked at that moment.
 *
 * So each gap is cut at its captured fixes, and only the stretches longer
 * than `thresholdMs` survive (the same threshold that makes a silence a gap
 * in the first place). A gap with no fixes at all — signed out, phone off —
 * comes back whole, exactly as before.
 *
 * Pure: `gaps` = [{ start, end }], `fixTimes` = Dates or ms, any order.
 * Returns [{ start: Date, end: Date }], oldest first.
 */
export function untrackedWindows(gaps, fixTimes, thresholdMs) {
  const fixes = (fixTimes || []).map((time) => new Date(time).getTime()).sort((a, b) => a - b);
  const windows = [];

  (gaps || []).forEach((gap) => {
    const startMs = new Date(gap.start).getTime();
    const endMs = new Date(gap.end).getTime();
    const edges = [startMs, ...fixes.filter((at) => at > startMs && at < endMs), endMs];

    for (let i = 1; i < edges.length; i += 1) {
      if (edges[i] - edges[i - 1] > thresholdMs) {
        windows.push({ start: new Date(edges[i - 1]), end: new Date(edges[i]) });
      }
    }
  });

  return windows.sort((a, b) => a.start - b.start);
}
