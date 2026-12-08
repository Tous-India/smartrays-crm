import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, Empty, Segmented, Spin, Table } from "antd";
import dayjs from "dayjs";
import ReportDownloadButton from "../../../components/ReportDownloadButton";
import { useIsPhone } from "../../../hooks/useIsPhone";
import { getMoneySummary } from "../api/expenseApi";
import { PERIODS, formatAmount, periodRange } from "../constants/expense.constants";

/**
 * The owner's Money In vs Out (2026-12-07). Money In = payments recorded;
 * Money Out = approved expenses (company expenses and approved staff claims).
 * By month, by category, by customer, by project. Waiting or rejected claims
 * are not money out, so they are not here.
 */
// Amounts never wrap: a wrapped "-₹4,30,430" left the minus alone on a line.
function signed(value) {
  return <span className={`whitespace-nowrap ${value < 0 ? "text-red-600" : "text-green-700"}`}>{formatAmount(value)}</span>;
}

const money = (value) => <span className="whitespace-nowrap">{formatAmount(value)}</span>;

/**
 * Four money columns do not fit a 390 px phone (Net was cut off at the card
 * edge), so there Net moves under the row's name and the table keeps three.
 */
function withNet(label, isPhone) {
  return (value, row) =>
    isPhone ? (
      <span>
        {label(value, row)}
        <div className="text-xs">Net {signed(row.net)}</div>
      </span>
    ) : (
      label(value, row)
    );
}

function MoneyInOutView() {
  const isPhone = useIsPhone();
  const [period, setPeriod] = useState("this_year");
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const range = periodRange(period);
  const rangeKey = JSON.stringify(range);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setData((await getMoneySummary(JSON.parse(rangeKey))).data.data);
    } catch (loadError) {
      setError(loadError);
    } finally {
      setIsLoading(false);
    }
  }, [rangeKey]);

  useEffect(() => {
    load();
  }, [load]);

  const totals = data?.totals || { moneyIn: 0, moneyOut: 0, net: 0 };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="app-segmented-scroll">
          <Segmented value={period} onChange={setPeriod} options={PERIODS} />
        </div>
        <ReportDownloadButton module="moneyInOut" filters={range} filenamePrefix="money-in-vs-out" />
      </div>

      {error && <Alert type="error" showIcon message="Could not load Money In vs Out" action={<Button onClick={load}>Try again</Button>} />}

      <Spin spinning={isLoading}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" data-testid="money-totals">
          <Card size="small">
            <div className="text-gray-500">Money In</div>
            <div className="text-2xl font-semibold text-green-700">{formatAmount(totals.moneyIn)}</div>
            <div className="text-xs text-gray-500">Payments recorded</div>
          </Card>
          <Card size="small">
            <div className="text-gray-500">Money Out</div>
            <div className="text-2xl font-semibold text-red-600">{formatAmount(totals.moneyOut)}</div>
            <div className="text-xs text-gray-500">Approved expenses and claims</div>
          </Card>
          <Card size="small">
            <div className="text-gray-500">Net</div>
            <div className="text-2xl font-semibold">{signed(totals.net)}</div>
            <div className="text-xs text-gray-500">In minus Out</div>
          </Card>
        </div>

        {data && (
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card size="small" title="By month">
              <Table
                rowKey="month"
                size="small"
                pagination={false}
                dataSource={data.byMonth}
                locale={{ emptyText: <Empty description="Nothing in this period" /> }}
                columns={[
                  { title: "Month", dataIndex: "month", render: withNet((value) => dayjs(`${value}-01`).format("MMM YYYY"), isPhone) },
                  { title: "In", dataIndex: "moneyIn", align: "right", render: money },
                  { title: "Out", dataIndex: "moneyOut", align: "right", render: money },
                  ...(isPhone ? [] : [{ title: "Net", dataIndex: "net", align: "right", render: signed }]),
                ]}
              />
            </Card>

            <Card size="small" title="Money Out by category">
              <Table
                rowKey="category"
                size="small"
                pagination={false}
                dataSource={data.byCategory}
                columns={[
                  { title: "Category", dataIndex: "label" },
                  { title: "Count", dataIndex: "count", align: "right" },
                  { title: "Total", dataIndex: "total", align: "right", render: money },
                ]}
              />
            </Card>

            <Card size="small" title="By customer">
              <Table
                rowKey={(row) => row.customerId || row.name}
                size="small"
                pagination={{ pageSize: 10, hideOnSinglePage: true }}
                dataSource={data.byCustomer}
                locale={{ emptyText: <Empty description="No customer money in this period" /> }}
                columns={[
                  { title: "Customer", dataIndex: "name", render: withNet((value) => value, isPhone) },
                  { title: "In", dataIndex: "moneyIn", align: "right", render: money },
                  { title: "Out", dataIndex: "moneyOut", align: "right", render: money },
                  ...(isPhone ? [] : [{ title: "Net", dataIndex: "net", align: "right", render: signed }]),
                ]}
              />
            </Card>

            <Card size="small" title="Money Out by project">
              <Table
                rowKey="projectId"
                size="small"
                pagination={{ pageSize: 10, hideOnSinglePage: true }}
                dataSource={data.byProject}
                locale={{ emptyText: <Empty description="No expenses linked to a project" /> }}
                columns={[
                  {
                    title: "Project",
                    dataIndex: "name",
                    render: (value, row) => (
                      <span>
                        {value}
                        {row.customerName && <div className="text-xs text-gray-500">{row.customerName}</div>}
                      </span>
                    ),
                  },
                  { title: "Out", dataIndex: "moneyOut", align: "right", render: money },
                ]}
              />
            </Card>
          </div>
        )}
      </Spin>
    </div>
  );
}

export default MoneyInOutView;
