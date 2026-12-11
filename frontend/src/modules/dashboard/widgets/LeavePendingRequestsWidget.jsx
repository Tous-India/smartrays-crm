import { useState } from "react";
import { Link } from "react-router-dom";
import { App, Button, Popconfirm } from "antd";
import { CalendarOutlined, CheckOutlined, RightOutlined } from "@ant-design/icons";
import { usePermission } from "../../../hooks/usePermission";
import useUserDirectory from "../../../hooks/useUserDirectory";
import useSessionStore from "../../../store/sessionStore";
import { approveLeave, listLeave } from "../../leave/api/leaveApi";
import LeaveApprovalPreview from "../../leave/components/LeaveApprovalPreview";
import { LEAVE_TYPE_LABELS } from "../../leave/constants/leave.constants";
import { markNotificationsForEntity } from "../../notification/markForEntity";
import { formatDate } from "../../../utils/date.utils";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { useWidgetData } from "../utils/useWidgetData";
import WidgetCard from "./WidgetCard";

const SHOWN = 5;

function dates(leave) {
  if (!leave.startDate) return null;
  const from = formatDate(leave.startDate);
  const to = leave.endDate ? formatDate(leave.endDate) : from;
  return from === to ? from : `${from} – ${to}`;
}

/**
 * Leave requests awaiting approval, each approvable in one click (behind a
 * confirm) through the leave module's own `approveLeave` — the same call and
 * the same notification dismissal as the Leave page. Declining needs a reason,
 * so it is not rebuilt here: "Review" opens the full leave screen.
 *
 * Originally admin-only (§5's matrix: "manager can view but not approve,"
 * §7.5), but manager now also holds `leave.approve` by default, scoped to
 * their own team (§7.5c, 2026-07-31) — this widget shows for a manager too
 * when the role's candidate list includes it.
 *
 * Scope is picked from whichever view-tier grant the caller actually holds
 * (`view_all` → "all", else `view_team` → "team"), the same "check the held
 * grant, don't assume a hierarchy" reasoning `LeaveListPage`'s own scope tabs
 * use — `canApprove` alone doesn't imply `view_all`, and asking for "all"
 * without it would 403. No scope match hides the widget rather than guessing.
 */
function LeavePendingRequestsWidget() {
  const { message } = App.useApp();
  const role = useSessionStore((state) => state.user?.role);
  const canApprove = usePermission("leave", "approve");
  const canViewAll = usePermission("leave", "view_all");
  const canViewTeam = usePermission("leave", "view_team");
  const scope = canViewAll ? "all" : canViewTeam ? "team" : null;
  const canSeeWidget = canApprove && scope !== null;
  const { users } = useUserDirectory();
  const [busyId, setBusyId] = useState(null);
  const { data, isLoading, error, reload } = useWidgetData(
    canSeeWidget,
    async () => ((await listLeave(scope)).data.data || []).filter((leave) => leave.status === "pending"),
    [scope]
  );

  if (!canSeeWidget) {
    return null;
  }

  const pendingLeaves = data || [];
  // Admin's pending cards sit on the Attendance tab (next to the roster they
  // change); a manager's on the Leave tab.
  const reviewPath = role === "admin" ? `${ROUTE_PATHS.ATTENDANCE}?tab=leave-requests` : `${ROUTE_PATHS.ATTENDANCE}?tab=leave`;

  function employeeName(employeeId) {
    return users.find((user) => user._id === employeeId)?.name || "Unknown employee";
  }

  async function approve(leave) {
    setBusyId(leave._id);
    try {
      await approveLeave(leave._id);
      message.success("Leave approved");
      await markNotificationsForEntity("leave", leave._id);
      reload({ quiet: true });
    } catch (approveError) {
      message.error(approveError.response?.data?.message || "Failed to approve leave");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <WidgetCard
      title="Pending leave"
      icon={<CalendarOutlined />}
      isLoading={isLoading}
      error={error}
      onRetry={reload}
      isEmpty={!isLoading && !error && pendingLeaves.length === 0}
      emptyDescription="No pending leave requests"
      extra={
        <span className="rounded-full bg-warning-bg px-2.5 py-0.5 text-xs font-semibold text-warning-fg">
          Pending: <strong>{pendingLeaves.length}</strong>
        </span>
      }
    >
      <ul className="m-0 list-none divide-y divide-ink-100 p-0">
        {pendingLeaves.slice(0, SHOWN).map((leave) => {
          const name = employeeName(leave.employeeId);
          const when = dates(leave);
          const detail = [when, LEAVE_TYPE_LABELS[leave.type], leave.isHalfDay ? "Half day" : null].filter(Boolean).join(" · ");
          return (
            <li key={leave._id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-medium text-ink-900">{name}</span>
                {detail && <span className="truncate text-xs text-ink-600">{detail}</span>}
                {leave.reason && <span className="truncate text-xs text-ink-500">{leave.reason}</span>}
              </div>
              <Popconfirm
                title="Approve this leave?"
                description={
                  <>
                    <span className="block">{`${name}${when ? `, ${when}` : ""}`}</span>
                    <LeaveApprovalPreview leaveId={leave._id} />
                  </>
                }
                okText="Approve"
                cancelText="Not now"
                onConfirm={() => approve(leave)}
              >
                <Button size="small" icon={<CheckOutlined />} loading={busyId === leave._id} aria-label={`Approve leave for ${name}`} className="shrink-0">
                  Approve
                </Button>
              </Popconfirm>
            </li>
          );
        })}
      </ul>
      {/* Decline needs a reason, and there is no per-leave detail route, so
          this opens the leave screen itself rather than fabricating one. */}
      <div className="mt-2 flex items-center justify-between gap-2 text-sm">
        {pendingLeaves.length > SHOWN ? <span className="text-xs text-ink-500">and {pendingLeaves.length - SHOWN} more</span> : <span />}
        <Link to={reviewPath} className="inline-flex items-center gap-1 font-medium">
          Review or decline <RightOutlined className="text-[10px]" />
        </Link>
      </div>
    </WidgetCard>
  );
}

export default LeavePendingRequestsWidget;
