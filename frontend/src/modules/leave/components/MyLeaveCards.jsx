import dayjs from "dayjs";
import { Skeleton, Tag } from "antd";
import { EmptyState } from "../../../components/ui/SectionCard";
import { tones } from "../../../theme/tokens";
import { LEAVE_TYPE_LABELS, LEAVE_STATUS_COLORS } from "../constants/leave.constants";
import { isUnapprovedAbsence, leaveExtraNote, leaveOutcomeLabel } from "../leaveOutcome";

function formatRange(leave) {
  const start = dayjs(leave.startDate);
  const end = dayjs(leave.endDate);
  return start.isSame(end, "day") ? start.format("DD MMM YYYY") : `${start.format("DD MMM")} – ${end.format("DD MMM YYYY")}`;
}

/**
 * The viewer's own leave requests as cards on a phone (2026-12-10). The
 * desktop table needs ~1,200px; at 390 it was cut off. Same fields, stacked:
 * dates and status on top, type/half day/unapproved tags, then the reason and any
 * decline reason. No actions — the table shows none on your own requests
 * either (the backend never lets anyone act on their own).
 */
function MyLeaveCards({ requests, isLoading }) {
  if (isLoading && requests.length === 0) {
    return <Skeleton active title={false} paragraph={{ rows: 4 }} />;
  }

  if (requests.length === 0) {
    return <EmptyState compact title="No leave requests here" />;
  }

  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0" data-testid="my-leave-cards">
      {requests.map((leave) => (
        <li
          key={leave._id}
          className="rounded-lg border border-ink-200 bg-white px-4 py-3"
          data-testid={`my-leave-card-${leave._id}`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="font-semibold tabular-nums text-ink-900">{formatRange(leave)}</span>
            <Tag color={LEAVE_STATUS_COLORS[leave.status]} className="!me-0 shrink-0">
              {leaveOutcomeLabel(leave)}
            </Tag>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {/* The type is final only once decided (2026-12-10): before that the
                status alone says "Pending"; after approval the status tag
                already reads "Approved · Paid/Unpaid". Shown only for an
                unapproved absence, which is its own kind of record. */}
            {leave.type === "unapproved_absence" && (
              <Tag className="!me-0" color={tones.neutral.tag}>
                {LEAVE_TYPE_LABELS[leave.type]}
              </Tag>
            )}
            {leave.isHalfDay && (
              <Tag className="!me-0" color={tones.teal.tag}>
                Half Day
              </Tag>
            )}
            {isUnapprovedAbsence(leave) && (
              <Tag className="!me-0" color={tones.danger.tag}>
                {leave.isDoubleDeduction ? "Double deduction (2x, old rule)" : "Unapproved absence"}
              </Tag>
            )}
          </div>

          {leave.reason && <p className="mb-0 mt-2 break-words text-sm text-ink-700">{leave.reason}</p>}
          {leaveExtraNote(leave) && <p className="mb-0 mt-1 break-words text-xs text-ink-600">{leaveExtraNote(leave)}</p>}

          {leave.status === "rejected" && leave.declineReason && (
            <p className="mb-0 mt-1 text-xs text-ink-600">Declined: {leave.declineReason}</p>
          )}
        </li>
      ))}
    </ul>
  );
}

export default MyLeaveCards;
