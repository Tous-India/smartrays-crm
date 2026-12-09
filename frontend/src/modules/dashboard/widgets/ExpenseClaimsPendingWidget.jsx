import { useState } from "react";
import { Link } from "react-router-dom";
import { App, Button, Popconfirm } from "antd";
import { CheckOutlined, RightOutlined, WalletOutlined } from "@ant-design/icons";
import { usePermission } from "../../../hooks/usePermission";
import useSessionStore from "../../../store/sessionStore";
import { approveExpense, listExpenses } from "../../expense/api/expenseApi";
import { money } from "../../../utils/currency.utils";
import { formatDate } from "../../../utils/date.utils";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { useWidgetData } from "../utils/useWidgetData";
import WidgetCard from "./WidgetCard";

const SHOWN = 5;

/**
 * Expense claims waiting for a decision (UI redesign 2026-12), each
 * approvable in one click (behind a confirm) through the expense module's own
 * `approveExpense`. Rejecting needs a reason, so "Review" opens that claim on
 * the Expenses page instead of rebuilding the form.
 *
 * Same list call and scope rule as the Expenses page: `all` with
 * expenses.view_all, else `team` with expenses.view_team; the server scopes a
 * manager to their direct reports. Needs expenses.approve as well. The
 * Approve button follows the claim drawer's rule: never your own claim,
 * except for an admin.
 */
function ExpenseClaimsPendingWidget() {
  const { message } = App.useApp();
  const user = useSessionStore((state) => state.user);
  const canApprove = usePermission("expenses", "approve");
  const canViewAll = usePermission("expenses", "view_all");
  const canViewTeam = usePermission("expenses", "view_team");
  const scope = canViewAll ? "all" : canViewTeam ? "team" : null;
  const canSeeWidget = canApprove && scope !== null;
  const [busyId, setBusyId] = useState(null);
  const { data, isLoading, error, reload } = useWidgetData(
    canSeeWidget,
    async () => {
      const response = await listExpenses({ scope, status: "pending", ...(scope === "all" ? { kind: "claim" } : {}) });
      return (response.data.data.items || []).filter((expense) => expense.kind === "claim" && expense.status === "pending");
    },
    [scope]
  );

  if (!canSeeWidget) {
    return null;
  }

  const claims = data || [];
  const total = claims.reduce((sum, claim) => sum + (Number(claim.amount) || 0), 0);

  async function approve(claim) {
    setBusyId(claim._id);
    try {
      await approveExpense(claim._id);
      message.success("Claim approved");
      reload({ quiet: true });
    } catch (approveError) {
      message.error(approveError.response?.data?.message || "That did not work. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <WidgetCard
      title="Expense claims to approve"
      subtitle={claims.length > 0 ? `${claims.length} waiting · ${money(total)}` : undefined}
      icon={<WalletOutlined />}
      isLoading={isLoading}
      error={error}
      onRetry={reload}
      isEmpty={!isLoading && !error && claims.length === 0}
      emptyDescription="No claims waiting"
      extra={
        <Link to={ROUTE_PATHS.EXPENSES} className="inline-flex items-center gap-1 text-sm font-medium">
          Expenses <RightOutlined className="text-[10px]" />
        </Link>
      }
    >
      <ul className="m-0 list-none divide-y divide-ink-100 p-0">
        {claims.slice(0, SHOWN).map((claim) => {
          const name = claim.employeeId?.name || "Someone";
          const isMine = claim.employeeId && String(claim.employeeId._id) === String(user?._id);
          const canDecide = !isMine || user?.role === "admin";
          return (
            <li key={claim._id} className="flex items-center justify-between gap-3 py-2.5" data-testid="dashboard-claim-row">
              <div className="flex min-w-0 flex-col">
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="truncate font-medium text-ink-900">{name}</span>
                  <span className="shrink-0 font-semibold tabular-nums text-ink-900">{money(claim.amount)}</span>
                </span>
                <span className="truncate text-xs text-ink-500">
                  {[claim.categoryLabel, claim.date && formatDate(claim.date)].filter(Boolean).join(" · ")}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Link to={`${ROUTE_PATHS.EXPENSES}?open=${claim._id}`} className="px-1 text-xs font-medium" aria-label={`Review claim from ${name}`}>
                  Review
                </Link>
                {canDecide && (
                  <Popconfirm
                    title="Approve this claim?"
                    description={`${name}, ${money(claim.amount)}`}
                    okText="Approve"
                    cancelText="Not now"
                    onConfirm={() => approve(claim)}
                  >
                    <Button size="small" icon={<CheckOutlined />} loading={busyId === claim._id} aria-label={`Approve claim from ${name}`}>
                      Approve
                    </Button>
                  </Popconfirm>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {claims.length > SHOWN && <div className="mt-1 text-xs text-ink-500">and {claims.length - SHOWN} more</div>}
    </WidgetCard>
  );
}

export default ExpenseClaimsPendingWidget;
