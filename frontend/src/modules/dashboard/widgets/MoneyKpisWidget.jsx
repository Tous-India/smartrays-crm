import dayjs from "dayjs";
import { ArrowDownOutlined, ArrowUpOutlined } from "@ant-design/icons";
import KpiCard from "../../../components/ui/KpiCard";
import { usePermission } from "../../../hooks/usePermission";
import { getMoneySummary } from "../../expense/api/expenseApi";
import { money } from "../../../utils/currency.utils";
import { lastMonthKeys, lastMonthsRange, fillMonths, percentChange } from "../utils/dashboardPeriods";
import { useWidgetData } from "../utils/useWidgetData";

// Money In vs Out lives on the Expenses page's own tab.
const MONEY_PAGE = "/expenses?tab=money";

/**
 * Two KPI tiles — Money In and Money Out this month, each against last month —
 * from ONE call to GET /expenses/summary (the same numbers as Expenses → Money
 * In vs Out). Money In = payments recorded; Money Out = approved expenses and
 * claims. The server allows the summary only with expenses.view_all AND
 * payments.view, so the tiles need both.
 *
 * Renders a fragment: the dashboard's KPI row lays each tile out as its own
 * grid cell.
 */
function MoneyKpisWidget() {
  const canViewExpenses = usePermission("expenses", "view_all");
  const canViewPayments = usePermission("payments", "view");
  const canView = canViewExpenses && canViewPayments;
  const { data, isLoading, error } = useWidgetData(canView, async () => {
    const response = await getMoneySummary(lastMonthsRange(2));
    return fillMonths(response.data.data.byMonth, lastMonthKeys(2));
  });

  if (!canView) {
    return null;
  }

  const [lastMonth, thisMonth] = data || [{}, {}];
  const monthName = dayjs().format("MMMM");

  return (
    <>
      <KpiCard
        testId="kpi-money-in"
        icon={<ArrowDownOutlined />}
        iconTone="green"
        label={`Money In · ${monthName}`}
        value={money(thisMonth.moneyIn ?? 0)}
        delta={percentChange(thisMonth.moneyIn, lastMonth.moneyIn)}
        deltaSuffix="vs last month"
        goodWhen="up"
        to={MONEY_PAGE}
        isLoading={isLoading}
        error={error}
      />
      <KpiCard
        testId="kpi-money-out"
        icon={<ArrowUpOutlined />}
        iconTone="danger"
        label={`Money Out · ${monthName}`}
        value={money(thisMonth.moneyOut ?? 0)}
        delta={percentChange(thisMonth.moneyOut, lastMonth.moneyOut)}
        deltaSuffix="vs last month"
        goodWhen="down"
        to={MONEY_PAGE}
        isLoading={isLoading}
        error={error}
      />
    </>
  );
}

export default MoneyKpisWidget;
