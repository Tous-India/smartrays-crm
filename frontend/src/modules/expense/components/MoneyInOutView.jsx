import { useCallback, useEffect, useState } from "react";
import { Segmented, Spin, Table } from "antd";
import { ArrowDownOutlined, ArrowUpOutlined, SwapOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import ReportDownloadButton from "../../../components/ReportDownloadButton";
import { useIsPhone } from "../../../hooks/useIsPhone";
import { getMoneySummary } from "../api/expenseApi";
import { PERIODS, formatAmount, periodRange } from "../constants/expense.constants";
import KpiCard from "../../../components/ui/KpiCard";
import SectionCard, { EmptyState, ErrorState } from "../../../components/ui/SectionCard";

/**
 * The owner's Money In vs Out (2026-12-07). Money In = every payment
 * recorded: project receipts plus the older payments with no project, shown
 * as "Other payments" (owner, 2026-12-12). Money Out = approved project
 * expenses (company expenses and approved staff claims).
 * By month, by category, by customer, by project. Waiting or rejected claims
 * are not money out, so they are not here.
 */
// Amounts never wrap: a wrapped "-₹4,30,430" left the minus alone on a line.
function signed(value) {
  return <span className={`whitespace-nowrap ${value < 0 ? "text-danger-fg" : "text-success-fg"}`}>{formatAmount(value)}</span>;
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
        <div className="app-segmented-scroll max-w-full">
          <Segmented value={period} onChange={setPeriod} options={PERIODS} />
        </div>
        <ReportDownloadButton module="moneyInOut" filters={range} filenamePrefix="money-in-vs-out" />
      </div>

      {error && (
        <div className="rounded-lg border border-ink-200">
          <ErrorState compact message="Could not load Money In vs Out" onRetry={load} />
        </div>
      )}

      {/* The three totals as KPI tiles; skeletons on the first load only. */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" data-testid="money-totals">
        <KpiCard
          icon={<ArrowDownOutlined />}
          iconTone="green"
          label="Money In"
          value={<span className="text-success-fg">{formatAmount(totals.moneyIn)}</span>}
          highlight="Project receipts + other payments"
          highlightTone="neutral"
          isLoading={isLoading && !data}
        />
        <KpiCard
          icon={<ArrowUpOutlined />}
          iconTone="danger"
          label="Money Out"
          value={<span className="text-danger-fg">{formatAmount(totals.moneyOut)}</span>}
          highlight="Approved expenses and claims"
          highlightTone="neutral"
          isLoading={isLoading && !data}
        />
        <KpiCard
          icon={<SwapOutlined />}
          label="Net"
          value={signed(totals.net)}
          highlight="In minus Out"
          highlightTone="neutral"
          isLoading={isLoading && !data}
        />
      </div>

      <Spin spinning={isLoading && Boolean(data)}>

        {data && (
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SectionCard title="Money In by source">
              <div data-testid="money-in-source">
                <Table
                  rowKey="key"
                  size="small"
                  pagination={false}
                  dataSource={[
                    { key: "projects", label: "Project receipts", total: data.moneyInBreakdown?.projectReceipts ?? 0 },
                    { key: "other", label: "Other payments", total: data.moneyInBreakdown?.otherPayments ?? 0 },
                  ]}
                  columns={[
                    { title: "Source", dataIndex: "label" },
                    { title: "In", dataIndex: "total", align: "right", render: money },
                  ]}
                />
              </div>
            </SectionCard>

            <SectionCard title="By month">
              <Table
                rowKey="month"
                size="small"
                pagination={false}
                dataSource={data.byMonth}
                locale={{ emptyText: <EmptyState compact title="Nothing in this period" /> }}
                columns={[
                  { title: "Month", dataIndex: "month", render: withNet((value) => dayjs(`${value}-01`).format("MMM YYYY"), isPhone) },
                  { title: "In", dataIndex: "moneyIn", align: "right", render: money },
                  { title: "Out", dataIndex: "moneyOut", align: "right", render: money },
                  ...(isPhone ? [] : [{ title: "Net", dataIndex: "net", align: "right", render: signed }]),
                ]}
              />
            </SectionCard>

            <SectionCard title="Money Out by category">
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
            </SectionCard>

            <SectionCard title="By customer">
              <Table
                rowKey={(row) => row.customerId || row.name}
                size="small"
                pagination={{ pageSize: 10, hideOnSinglePage: true }}
                dataSource={data.byCustomer}
                locale={{ emptyText: <EmptyState compact title="No customer money in this period" /> }}
                columns={[
                  { title: "Customer", dataIndex: "name", render: withNet((value) => value, isPhone) },
                  { title: "In", dataIndex: "moneyIn", align: "right", render: money },
                  { title: "Out", dataIndex: "moneyOut", align: "right", render: money },
                  ...(isPhone ? [] : [{ title: "Net", dataIndex: "net", align: "right", render: signed }]),
                ]}
              />
            </SectionCard>

            <SectionCard title="Money Out by project">
              <Table
                rowKey="projectId"
                size="small"
                pagination={{ pageSize: 10, hideOnSinglePage: true }}
                dataSource={data.byProject}
                locale={{ emptyText: <EmptyState compact title="No expenses linked to a project" /> }}
                columns={[
                  {
                    title: "Project",
                    dataIndex: "name",
                    render: (value, row) => (
                      <span>
                        {value}
                        {row.customerName && <div className="text-xs text-ink-500">{row.customerName}</div>}
                      </span>
                    ),
                  },
                  { title: "Out", dataIndex: "moneyOut", align: "right", render: money },
                ]}
              />
            </SectionCard>
          </div>
        )}
      </Spin>
    </div>
  );
}

export default MoneyInOutView;
