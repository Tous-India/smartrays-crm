import { Link } from "react-router-dom";
import { CalendarOutlined, RightOutlined } from "@ant-design/icons";
import { usePermission } from "../../../hooks/usePermission";
import { getLeaveBalance, listLeave } from "../../leave/api/leaveApi";
import { LEAVE_STATUS_LABELS, LEAVE_TYPE_LABELS } from "../../leave/constants/leave.constants";
import { StatusTag } from "../../../components/ui/StatusTag";
import { formatDate } from "../../../utils/date.utils";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { useWidgetData } from "../utils/useWidgetData";
import WidgetCard from "./WidgetCard";

const SHOWN = 3;

function dates(leave) {
  if (!leave.startDate) return "";
  const from = formatDate(leave.startDate);
  const to = leave.endDate ? formatDate(leave.endDate) : from;
  return from === to ? from : `${from} – ${to}`;
}

/**
 * My leave (UI redesign 2026-12): paid leave left, and my latest requests with
 * their status — GET /leave?scope=own (needs leave.view, like the Leave page)
 * and GET /leave/balance for my own balance. The balance is a nice-to-have:
 * if it alone fails, the list still shows.
 */
function MyLeaveWidget() {
  const canView = usePermission("leave", "view");
  const { data, isLoading, error, reload } = useWidgetData(canView, async () => {
    const [listResponse, balance] = await Promise.all([
      listLeave("own"),
      getLeaveBalance()
        .then((response) => response.data.data)
        .catch(() => null),
    ]);
    const leaves = [...(listResponse.data.data || [])].sort((a, b) => String(b.startDate || "").localeCompare(String(a.startDate || "")));
    return { leaves, balance };
  });

  if (!canView) {
    return null;
  }

  const leaves = data?.leaves || [];
  const balance = data?.balance;
  const pending = leaves.filter((leave) => leave.status === "pending").length;

  return (
    <WidgetCard
      title="My leave"
      icon={<CalendarOutlined />}
      isLoading={isLoading}
      error={error}
      onRetry={reload}
      extra={
        <Link to={ROUTE_PATHS.LEAVE} className="inline-flex items-center gap-1 text-sm font-medium">
          Apply or view <RightOutlined className="text-[10px]" />
        </Link>
      }
    >
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-ink-50 px-3 py-2" data-testid="my-leave-remaining">
          <div className="text-xl font-semibold leading-7 tabular-nums text-ink-900">{balance ? balance.paidLeaveRemaining : "—"}</div>
          <div className="text-xs text-ink-600">Paid leave left{balance ? ` of ${balance.paidLeaveLimit}` : ""}</div>
        </div>
        <div className={`rounded-lg px-3 py-2 ${pending > 0 ? "bg-warning-bg" : "bg-ink-50"}`} data-testid="my-leave-pending">
          <div className={`text-xl font-semibold leading-7 tabular-nums ${pending > 0 ? "text-warning-fg" : "text-ink-900"}`}>{pending}</div>
          <div className="text-xs text-ink-600">Waiting for approval</div>
        </div>
      </div>
      {leaves.length === 0 ? (
        <p className="mb-0 mt-3 text-sm text-ink-600">No leave requests yet.</p>
      ) : (
        <ul className="m-0 mt-3 list-none divide-y divide-ink-100 p-0">
          {leaves.slice(0, SHOWN).map((leave) => (
            <li key={leave._id} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-ink-900">{dates(leave) || "Leave"}</div>
                <div className="truncate text-xs text-ink-500">{[LEAVE_TYPE_LABELS[leave.type], leave.isHalfDay ? "Half day" : null].filter(Boolean).join(" · ")}</div>
              </div>
              <StatusTag domain="leave" status={leave.status} className="!mr-0 shrink-0">
                {LEAVE_STATUS_LABELS[leave.status] || leave.status}
              </StatusTag>
            </li>
          ))}
        </ul>
      )}
    </WidgetCard>
  );
}

export default MyLeaveWidget;
