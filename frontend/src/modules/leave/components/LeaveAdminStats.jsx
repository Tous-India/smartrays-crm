import { useMemo } from "react";
import dayjs from "dayjs";
import { Tooltip } from "antd";
import { CalendarOutlined, ClockCircleOutlined, ExclamationCircleOutlined, ScheduleOutlined } from "@ant-design/icons";
import KpiCard from "../../../components/ui/KpiCard";
import { isUnapprovedAbsence } from "../leaveOutcome";

/**
 * Admin-facing leave stats for the Leave Requests tab (§B3, 2026-08-05).
 *
 * Replaces `LeaveBalanceCard`, which showed the VIEWER's own paid-leave
 * balance — a personal metric that told an admin nothing about the queue
 * they were there to work. (The employee's own balance card is untouched
 * and still leads their own Apply Leave / My Leave tabs.)
 *
 * All four are derived from the leave list already fetched for this tab —
 * no extra requests. Each answers a question an approver actually has:
 * - **Pending Requests** — what needs action right now.
 * - **On Leave Today** — who is absent as you read this, named, because
 *   "3 people" is not actionable but "Priya, Sam, Dev" is.
 * - **Upcoming This Week** — staffing visibility before it bites.
 * - **Unapproved Absences (month)** — each one is an unpaid day (the 2x rule ended 2026-12-11),
 *   so it belongs in front of the person who applies it.
 */
function LeaveAdminStats({ leaveRequests, employeeNameById }) {
  const stats = useMemo(() => {
    const today = dayjs();
    const weekEnd = today.add(7, "day").endOf("day");
    const monthStart = today.startOf("month");
    const monthEnd = today.endOf("month");

    // A request covers a day when that day falls inside [startDate, endDate]
    // — an overlap check, not a startDate match, so a multi-day leave counts
    // on every day it spans rather than only the day it began.
    const covers = (leave, day) =>
      !dayjs(leave.startDate).isAfter(day, "day") && !dayjs(leave.endDate).isBefore(day, "day");

    const pending = leaveRequests.filter((leave) => leave.status === "pending");

    const onLeaveToday = leaveRequests.filter(
      (leave) => leave.status === "approved" && covers(leave, today)
    );

    const upcoming = leaveRequests.filter(
      (leave) =>
        leave.status === "approved" &&
        dayjs(leave.startDate).isAfter(today, "day") &&
        !dayjs(leave.startDate).isAfter(weekEnd, "day")
    );

    const unapprovedAbsences = leaveRequests.filter(
      (leave) =>
        isUnapprovedAbsence(leave) &&
        !dayjs(leave.startDate).isBefore(monthStart, "day") &&
        !dayjs(leave.startDate).isAfter(monthEnd, "day")
    );

    return { pending, onLeaveToday, upcoming, unapprovedAbsences };
  }, [leaveRequests]);

  const namesOf = (requests) =>
    requests.map((leave) => employeeNameById.get(String(leave.employeeId)) || "Unknown").join(", ");

  const todayNames = namesOf(stats.onLeaveToday);

  // Calm stat tiles (UI redesign 2026-12). The icon carries the tone (leave
  // "pending" = warning, "on leave" = accent); a count that needs action says
  // so in a line under the number instead of a hard-coded red/orange value.
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <KpiCard
        icon={<ClockCircleOutlined />}
        iconTone="warning"
        label="Pending Requests"
        value={stats.pending.length}
        highlight={stats.pending.length > 0 ? "Waiting for a decision" : null}
        highlightTone="warning"
      />

      <KpiCard
        icon={<CalendarOutlined />}
        iconTone="accent"
        label="On Leave Today"
        value={stats.onLeaveToday.length}
        highlightTone="neutral"
        highlight={
          todayNames ? (
            <Tooltip title={todayNames}>
              <span className="line-clamp-2 font-normal text-ink-500" data-testid="on-leave-today-names">
                {todayNames}
              </span>
            </Tooltip>
          ) : null
        }
      />

      <KpiCard icon={<ScheduleOutlined />} iconTone="info" label="Upcoming This Week" value={stats.upcoming.length} />

      <KpiCard
        icon={<ExclamationCircleOutlined />}
        iconTone="danger"
        label="Unapproved Absences"
        value={stats.unapprovedAbsences.length}
        highlightTone={stats.unapprovedAbsences.length > 0 ? "danger" : "neutral"}
        highlight="this month · unpaid"
      />
    </div>
  );
}

export default LeaveAdminStats;
