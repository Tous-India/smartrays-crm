import { Column } from "@ant-design/charts";
import dayjs from "dayjs";
import { navy, tones } from "../../../theme/tokens";
import { money } from "../../../utils/currency.utils";
import { shortRupees } from "../utils/dashboardPeriods";

/**
 * The grouped columns for the dashboard's Money In vs Out card: navy for In,
 * the danger tone for Out, Indian money on the axis and in the tooltip.
 * Lazily loaded by `MoneyInOutChartWidget`, so the chart library is only
 * downloaded for people who can see it.
 */
function MoneyInOutChart({ months, height = 260 }) {
  const data = months.flatMap((row) => {
    const label = dayjs(`${row.month}-01`).format("MMM YY");
    return [
      { month: label, type: "Money In", amount: row.moneyIn },
      { month: label, type: "Money Out", amount: row.moneyOut },
    ];
  });

  return (
    <Column
      data={data}
      xField="month"
      yField="amount"
      colorField="type"
      group
      height={height}
      autoFit
      scale={{ color: { domain: ["Money In", "Money Out"], range: [navy[700], tones.danger.solid] } }}
      style={{ radiusTopLeft: 4, radiusTopRight: 4, maxWidth: 22 }}
      axis={{
        x: { title: false },
        y: { title: false, labelFormatter: (value) => shortRupees(value), gridLineDash: [3, 3] },
      }}
      legend={{ color: { position: "top", layout: { justifyContent: "flex-start" } } }}
      tooltip={{ items: [{ channel: "y", valueFormatter: (value) => money(value) }] }}
    />
  );
}

export default MoneyInOutChart;
