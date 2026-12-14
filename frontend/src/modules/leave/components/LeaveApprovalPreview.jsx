import { useEffect, useState } from "react";
import { getLeaveApprovalPreview } from "../api/leaveApi";

/**
 * The line inside an "Approve?" confirmation (2026-12-10): whether approving
 * uses the employee's one free paid day this month. Mounted only while the
 * confirmation is open, so it asks the server at that moment.
 */
function LeaveApprovalPreview({ leaveId }) {
  const [preview, setPreview] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;

    getLeaveApprovalPreview(leaveId)
      .then((response) => active && setPreview(response.data.data))
      .catch(() => active && setFailed(true));

    return () => {
      active = false;
    };
  }, [leaveId]);

  if (failed) {
    return <span className="text-xs text-ink-500">The paid/unpaid outcome is decided when you approve.</span>;
  }

  if (!preview) {
    return <span className="text-xs text-ink-500">Checking the free paid day…</span>;
  }

  return (
    <span className="block max-w-64 text-xs text-ink-700" data-testid="leave-approval-preview">
      {/* Short leave and comp-off never touch the free paid day (owner walk-
          through, 11 Dec 2026: a short leave read "Recorded as Unpaid"). */}
      {preview.type === "short_leave"
        ? "Recorded as Short leave: counts toward this month's short leaves, not a paid or unpaid day."
        : preview.type === "comp_off"
        ? "Recorded as Comp-off: uses one of their comp-off days."
        : preview.blockedReason
        ? `This can't be approved as Paid: ${preview.blockedReason} Decline it so they can ask again as Unpaid.`
        : preview.willBePaid
        ? "Recorded as Paid: this uses their one free paid day for the month."
        : "Recorded as Unpaid: their free paid day is already used this month, or the leave is longer than one day."}
    </span>
  );
}

export default LeaveApprovalPreview;
