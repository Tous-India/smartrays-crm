import { CalendarOutlined, CheckCircleOutlined, CloseCircleOutlined, FieldTimeOutlined, PercentageOutlined } from "@ant-design/icons";
import KpiCard from "../../../components/ui/KpiCard";
import { computeAttendanceSummary } from "../utils/attendanceSummary";

/**
 * Present/Absent/Half Day/On Leave counts + attendance rate for the
 * currently-selected month — reused by both Personal and Team Attendance
 * views, same "one shared render component" precedent `AttendanceTimeline`
 * already established. Pure client-side computation over the `records`
 * already fetched for the view (see `attendanceSummary.js`); no new
 * endpoint needed.
 *
 * **`app-elevated-card` (BUG 1, 2026-08-04)** — the shared card-shadow
 * class was never actually applied here despite being requested twice:
 * confirmed via `git log` that this file had only ever been touched by its
 * original feature-build commit, never by one adding a shadow className.
 * Not a CSS specificity/override issue and not a reverted commit — the
 * class itself (`frontend/src/styles/index.css`) already exists and
 * already works correctly elsewhere (Dashboard stat cards, Customer
 * Detail's section cards); it was simply never wired onto these five
 * `<Card>` elements' `className`.
 *
 * UI redesign (2026-12): the five cards are now `KpiCard` tiles, which carry
 * the design system's card border + `shadow-card` themselves.
 */
/**
 * `from`/`to` are the period the view shows and `peopleCount` how many
 * people it covers (2026-10-23). A view of one person's month may pass just
 * `month`; it means that whole month, for one person.
 */
function AttendanceSummaryStats({ records, month, from, to, peopleCount = 1 }) {
  const summary = computeAttendanceSummary(records, {
    from: from ?? month.startOf("month"),
    to: to ?? month.endOf("month"),
    peopleCount,
  });
  const people = `${summary.peopleCount} ${summary.peopleCount === 1 ? "person" : "people"}`;
  const days = `${summary.workingDays} working day${summary.workingDays === 1 ? "" : "s"} so far`;

  return (
    // Calm stat tiles (UI redesign 2026-12): the tone comes from the icon,
    // matching theme/status.js "attendance" (On Leave is the accent tone).
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      <KpiCard testId="attendance-stat-tile" icon={<CheckCircleOutlined />} iconTone="green" label="Present" value={summary.present} />
      <KpiCard testId="attendance-stat-tile" icon={<CloseCircleOutlined />} iconTone="danger" label="Absent" value={summary.absent} />
      <KpiCard testId="attendance-stat-tile" icon={<FieldTimeOutlined />} iconTone="warning" label="Half Day" value={summary.half_day} />
      <KpiCard testId="attendance-stat-tile" icon={<CalendarOutlined />} iconTone="accent" label="On Leave" value={summary.on_leave} />
      <div className="col-span-2 sm:col-span-2 lg:col-span-2">
        <KpiCard
          testId="attendance-stat-tile"
          icon={<PercentageOutlined />}
          label="Attendance rate"
          value={summary.attendanceRate === null ? "—" : `${summary.attendanceRate}%`}
          highlightTone="neutral"
          highlight={
            <span className="font-normal text-ink-500" data-testid="attendance-rate-basis">
              {summary.attendanceRate === null
                ? "No working day has passed yet"
                : `${summary.attendedDays} of ${summary.expectedDays} expected days · ${people} × ${days}`}
            </span>
          }
        />
      </div>
    </div>
  );
}

export default AttendanceSummaryStats;
