import { Link } from "react-router-dom";
import { RightOutlined, WalletOutlined } from "@ant-design/icons";
import { usePermission } from "../../../hooks/usePermission";
import { listExpenses } from "../../expense/api/expenseApi";
import { STATUS_TAGS } from "../../expense/constants/expense.constants";
import { StatusTag } from "../../../components/ui/StatusTag";
import { money } from "../../../utils/currency.utils";
import { formatDate } from "../../../utils/date.utils";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { useWidgetData } from "../utils/useWidgetData";
import WidgetCard from "./WidgetCard";

const SHOWN = 3;

/**
 * My expense claims (UI redesign 2026-12): what is waiting for approval, what
 * the company owes me back, and my latest claims — GET /expenses?scope=own,
 * the Expenses page's own "My claims" call (needs expenses.view). The totals
 * are the server's own (`totals.pending`, `totals.owedBack`).
 */
function MyClaimsWidget() {
  const canView = usePermission("expenses", "view");
  const { data, isLoading, error, reload } = useWidgetData(canView, async () => (await listExpenses({ scope: "own" })).data.data);

  if (!canView) {
    return null;
  }

  const claims = data?.items || [];
  const totals = data?.totals || {};

  return (
    <WidgetCard
      title="My claims"
      icon={<WalletOutlined />}
      isLoading={isLoading}
      error={error}
      onRetry={reload}
      extra={
        <Link to={ROUTE_PATHS.EXPENSES} className="inline-flex items-center gap-1 text-sm font-medium">
          Claim or view <RightOutlined className="text-[10px]" />
        </Link>
      }
    >
      <div className="grid grid-cols-2 gap-2">
        <div className={`rounded-lg px-3 py-2 ${totals.pending > 0 ? "bg-warning-bg" : "bg-ink-50"}`} data-testid="my-claims-pending">
          <div className={`truncate text-lg font-semibold leading-7 tabular-nums ${totals.pending > 0 ? "text-warning-fg" : "text-ink-900"}`}>{money(totals.pending || 0)}</div>
          <div className="text-xs text-ink-600">Waiting for approval</div>
        </div>
        <div className="rounded-lg bg-ink-50 px-3 py-2" data-testid="my-claims-owed">
          <div className="truncate text-lg font-semibold leading-7 tabular-nums text-ink-900">{money(totals.owedBack || 0)}</div>
          <div className="text-xs text-ink-600">To be paid back to you</div>
        </div>
      </div>
      {claims.length === 0 ? (
        <p className="mb-0 mt-3 text-sm text-ink-600">No claims yet.</p>
      ) : (
        <ul className="m-0 mt-3 list-none divide-y divide-ink-100 p-0">
          {claims.slice(0, SHOWN).map((claim) => (
            <li key={claim._id} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-ink-900">
                  {money(claim.amount)} <span className="font-normal text-ink-600">{claim.categoryLabel}</span>
                </div>
                <div className="truncate text-xs text-ink-500">{formatDate(claim.date)}</div>
              </div>
              <StatusTag domain="expense" status={claim.status} className="!mr-0 shrink-0">
                {STATUS_TAGS[claim.status]?.label || claim.status}
              </StatusTag>
            </li>
          ))}
        </ul>
      )}
    </WidgetCard>
  );
}

export default MyClaimsWidget;
