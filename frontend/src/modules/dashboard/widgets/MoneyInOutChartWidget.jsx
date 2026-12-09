import { Suspense, lazy } from "react";
import { Link } from "react-router-dom";
import { Skeleton } from "antd";
import dayjs from "dayjs";
import { LineChartOutlined, RightOutlined } from "@ant-design/icons";
import { usePermission } from "../../../hooks/usePermission";
import { getMoneySummary } from "../../expense/api/expenseApi";
import { money } from "../../../utils/currency.utils";
import { fillMonths, lastMonthKeys, lastMonthsRange } from "../utils/dashboardPeriods";
import { useWidgetData } from "../utils/useWidgetData";
import WidgetCard from "./WidgetCard";

const MoneyInOutChart = lazy(() => import("./MoneyInOutChart"));

const MONTHS = 6;

/**
 * Money In vs Out for the last six months (this month included), from the
 * same GET /expenses/summary as Expenses → Money In vs Out: Money In =
 * payments recorded, Money Out = approved expenses and claims. A month with
 * neither shows as zero. Needs what the summary needs: expenses.view_all and
 * payments.view.
 */
function MoneyInOutChartWidget() {
  const canViewExpenses = usePermission("expenses", "view_all");
  const canViewPayments = usePermission("payments", "view");
  const canView = canViewExpenses && canViewPayments;
  const { data, isLoading, error, reload } = useWidgetData(canView, async () => {
    const response = await getMoneySummary(lastMonthsRange(MONTHS));
    return fillMonths(response.data.data.byMonth, lastMonthKeys(MONTHS));
  });

  if (!canView) {
    return null;
  }

  const months = data || [];
  const totalIn = months.reduce((sum, row) => sum + row.moneyIn, 0);
  const totalOut = months.reduce((sum, row) => sum + row.moneyOut, 0);
  const net = totalIn - totalOut;
  const nothing = months.length > 0 && totalIn === 0 && totalOut === 0;

  const totals = [
    { key: "in", label: "Money In", value: money(totalIn), dot: "bg-navy-700" },
    { key: "out", label: "Money Out", value: money(totalOut), dot: "bg-danger-solid" },
    { key: "net", label: "Net", value: `${net < 0 ? "-" : ""}${money(Math.abs(net))}`, tone: net < 0 ? "text-danger-fg" : "text-success-fg" },
  ];

  return (
    <WidgetCard
      title="Money In vs Out"
      subtitle="Last 6 months"
      icon={<LineChartOutlined />}
      isLoading={isLoading}
      error={error}
      onRetry={reload}
      skeletonRows={7}
      isEmpty={!isLoading && !error && nothing}
      emptyDescription="No money in or out in the last 6 months"
      extra={
        <Link to="/expenses?tab=money" className="inline-flex items-center gap-1 text-sm font-medium">
          Details <RightOutlined className="text-[10px]" />
        </Link>
      }
    >
      <dl className="m-0 grid grid-cols-3 gap-3" data-testid="money-chart-totals">
        {totals.map((total) => (
          <div key={total.key} className="min-w-0">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-600">
              {total.dot && <span aria-hidden="true" className={`inline-block h-2 w-2 rounded-full ${total.dot}`} />}
              {total.label}
            </dt>
            <dd className={`m-0 truncate text-base font-semibold tabular-nums sm:text-lg ${total.tone || "text-ink-900"}`}>{total.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-3 min-w-0" aria-hidden="true">
        <Suspense fallback={<Skeleton.Node active className="!h-[260px] !w-full" />}>
          <MoneyInOutChart months={months} />
        </Suspense>
      </div>

      {/* The chart is a picture; the same numbers as text for screen readers. */}
      <table className="sr-only">
        <caption>Money In and Money Out by month</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Money In</th>
            <th scope="col">Money Out</th>
          </tr>
        </thead>
        <tbody>
          {months.map((row) => (
            <tr key={row.month}>
              <th scope="row">{dayjs(`${row.month}-01`).format("MMMM YYYY")}</th>
              <td>{money(row.moneyIn)}</td>
              <td>{money(row.moneyOut)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </WidgetCard>
  );
}

export default MoneyInOutChartWidget;
