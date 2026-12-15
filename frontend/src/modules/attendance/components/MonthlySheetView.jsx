import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { App, Button, DatePicker, Dropdown, Select, Tag, Tooltip } from "antd";
import { DownloadOutlined } from "@ant-design/icons";
import FilterBar from "../../../components/ui/FilterBar";
import { downloadAttendance, getAttendanceMonthSheet } from "../api/attendanceApi";
import { triggerBlobDownload } from "../../../services/reportApi";
import { useUserDirectory } from "../../../hooks/useUserDirectory";
import { EmptyState, ErrorState } from "../../../components/ui/SectionCard";
import { statusTone } from "../../../theme/status";
import { formatTime } from "../../../utils/date.utils";
import { DAY_STATE_LABELS, DEPARTMENT_LABELS, WORK_TYPE_LABELS } from "../attendanceRules.constants";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const LEGEND = ["present", "orange", "late", "half_day", "absent", "on_leave", "not_checked_in", "weekly_off"];

/**
 * One employee's month as a calendar (owner, 2026-12-11): each day in its
 * colour — present, orange, late, half day, absent, leave, not checked in —
 * with the times and reasons on hover/tap, and the month's confirmed lates
 * and late deduction. Downloads: this employee's month in Excel or PDF.
 * `initial` ({ employeeId, month }): opened from "View month" on the Today view.
 */
function MonthlySheetView({ initial }) {
  const { message } = App.useApp();
  const { users } = useUserDirectory();
  const staff = useMemo(() => users.filter((user) => !["admin", "customer"].includes(user.role)), [users]);
  const [employeeId, setEmployeeId] = useState(initial?.employeeId || null);
  const [month, setMonth] = useState(() => initial?.month || dayjs());
  const [sheet, setSheet] = useState(null);
  const [error, setError] = useState(null);
  const monthKey = month.format("YYYY-MM");

  useEffect(() => {
    if (!employeeId && staff.length) setEmployeeId(staff[0]._id);
  }, [staff, employeeId]);

  useEffect(() => {
    if (!employeeId) return;
    let cancelled = false;
    setSheet(null);
    setError(null);
    getAttendanceMonthSheet(employeeId, monthKey)
      .then((response) => !cancelled && setSheet(response.data.data))
      .catch((loadError) => !cancelled && setError(loadError));
    return () => {
      cancelled = true;
    };
  }, [employeeId, monthKey]);

  async function download(format) {
    try {
      const response = await downloadAttendance({ scope: "employee", employeeId, month: monthKey, format });
      triggerBlobDownload(response.data, `attendance-${sheet?.employee?.name || "employee"}-${monthKey}.${format}`);
    } catch {
      message.error("Could not make the download — please try again.");
    }
  }

  const leading = sheet ? sheet.days[0].weekday : 0;

  return (
    <div className="flex flex-col gap-4" data-testid="monthly-sheet">
      <FilterBar
        actions={
          <Dropdown
            menu={{ items: [{ key: "xlsx", label: "Excel" }, { key: "pdf", label: "PDF" }], onClick: ({ key }) => download(key) }}
            trigger={["click"]}
            disabled={!employeeId}
          >
            <Button icon={<DownloadOutlined />}>Download</Button>
          </Dropdown>
        }
      >
        <Select
          showSearch
          optionFilterProp="label"
          value={employeeId}
          onChange={setEmployeeId}
          options={staff.map((user) => ({ value: user._id, label: user.name }))}
          style={{ minWidth: 220 }}
          placeholder="Employee"
          aria-label="Employee"
        />
        <DatePicker picker="month" value={month} onChange={(value) => value && setMonth(value)} allowClear={false} format="MMM YYYY" aria-label="Month" />
      </FilterBar>

      {error ? (
        <ErrorState message="Couldn't load this month" />
      ) : !employeeId ? (
        <EmptyState title="No staff yet" />
      ) : !sheet ? (
        <div className="py-10 text-center text-ink-500">Loading…</div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium text-ink-900">{sheet.employee.name}</span>
            <span className="text-ink-500">
              {[DEPARTMENT_LABELS[sheet.employee.department], WORK_TYPE_LABELS[sheet.employee.workType]].filter(Boolean).join(" · ")}
            </span>
            <Tag>{sheet.confirmedLates} confirmed lates</Tag>
            <Tag color={sheet.lateDeductionDays ? "red" : "default"}>Late deduction: {sheet.lateDeductionDays || 0} day(s)</Tag>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs text-ink-500">
            {WEEKDAYS.map((weekday) => (
              <div key={weekday}>{weekday}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: leading }, (_, index) => (
              <div key={`blank-${index}`} />
            ))}
            {sheet.days.map((day) => {
              const tone = day.state === "future" ? null : statusTone("attendance", day.state);
              const tip = [
                DAY_STATE_LABELS[day.state],
                day.checkIn && `In ${formatTime(day.checkIn)}`,
                day.checkOut && `Out ${formatTime(day.checkOut)}`,
                day.lateReason && `Reason: ${day.lateReason}`,
                day.markedByAdmin && `Marked by admin: ${day.note}`,
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <Tooltip key={day.day} title={tip || null}>
                  <div
                    className="flex aspect-square flex-col items-center justify-center rounded-md border text-sm sm:aspect-auto sm:h-16"
                    style={tone ? { backgroundColor: tone.bg, borderColor: tone.border, color: tone.fg } : { borderColor: "#eef0f3", color: "#9aa3af" }}
                    data-testid={`sheet-day-${day.day}`}
                    data-state={day.state}
                  >
                    <span className="font-semibold">{day.day}</span>
                    <span className="hidden text-[10px] leading-tight sm:block">{day.checkIn ? formatTime(day.checkIn) : DAY_STATE_LABELS[day.state]}</span>
                    {(day.flagCount > 0 || day.markedByAdmin) && <span className="text-[10px]">{day.markedByAdmin ? "✎" : "⚠"}</span>}
                  </div>
                </Tooltip>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-3 text-xs text-ink-600">
            {LEGEND.map((state) => {
              const tone = statusTone("attendance", state);
              return (
                <span key={state} className="inline-flex items-center gap-1">
                  <span className="inline-block h-3 w-3 rounded-sm border" style={{ backgroundColor: tone.bg, borderColor: tone.border }} />
                  {DAY_STATE_LABELS[state]}
                </span>
              );
            })}
            <span>✎ marked by admin · ⚠ flagged</span>
          </div>
        </>
      )}
    </div>
  );
}

export default MonthlySheetView;
