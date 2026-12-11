import { Card, Statistic } from "antd";
import useLeaveBalance from "../hooks/useLeaveBalance";
import dayjs from "dayjs";

/**
 * Comp-offs and short leaves (owner, Part 2, 2026-12-11) under any balance:
 * comp-offs left and when they lapse, short leaves used this month.
 */
export function LeaveExtras({ balance }) {
  if (!balance || balance.compOffAvailable === undefined) {
    return null;
  }

  return (
    <div className="mt-2 space-y-0.5 border-t border-ink-100 pt-2 text-sm text-ink-600" data-testid="leave-extras">
      <div>
        Comp-off: <span className="font-semibold text-ink-900">{balance.compOffAvailable}</span>
        {balance.compOffPending ? ` (+${balance.compOffPending} requested)` : ""} · lapses on{" "}
        {dayjs(balance.compOffLapsesOn).format("D MMM YYYY")}
      </div>
      <div>
        Short leave: <span className="font-semibold text-ink-900">{balance.shortLeavesUsed}</span> / {balance.shortLeaveLimit} this month
      </div>
    </div>
  );
}

/**
 * Prominent "own balance always" card at the top of the Leave page — reuses
 * `GET /leave/balance` (no client-side re-derivation of the quota math,
 * which stays entirely server-side in `leave.service.js#getLeaveBalance`).
 * `employeeId` omitted (the default) fetches the current user's own balance;
 * passed, shows a specific employee's — used for the "admin/manager can see
 * an employee's balance when viewing their requests" requirement.
 *
 * **`app-elevated-card` (BUG 1, 2026-08-04)** — see `AttendanceSummaryStats`'s
 * own docblock for the full diagnosis (same missing-className cause, same
 * fix, different component): the shared shadow class was never actually
 * applied here despite being requested twice — confirmed via `git log` that
 * this file was only ever touched by its original feature-build commit.
 */
function LeaveBalanceCard({ employeeId, title = "Your Paid Leave Balance This Month" }) {
  const { balance, isLoading } = useLeaveBalance(employeeId);

  return (
    <Card size="small" title={title} loading={isLoading} className="app-elevated-card max-w-xs">
      <Statistic
        value={balance?.paidLeaveUsed ?? 0}
        suffix={`/ ${balance?.paidLeaveLimit ?? 1} used`}
      />
      <div className="mt-1 text-sm text-ink-500">
        {balance?.paidLeaveRemaining ?? 1} remaining this month
      </div>
      <LeaveExtras balance={balance} />
    </Card>
  );
}

export default LeaveBalanceCard;
