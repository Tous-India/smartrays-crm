import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Empty, List, Select, Segmented, Spin, Table, Tag } from "antd";
import { PaperClipOutlined } from "@ant-design/icons";
import { useIsPhone } from "../../../hooks/useIsPhone";
import ReportDownloadButton from "../../../components/ReportDownloadButton";
import { getExpense, listExpenses } from "../api/expenseApi";
import {
  EXPENSE_CATEGORIES,
  PERIODS,
  STATUS_FILTERS,
  STATUS_TAGS,
  formatAmount,
  formatDay,
  periodRange,
} from "../constants/expense.constants";
import ExpenseDetailDrawer from "./ExpenseDetailDrawer";

/**
 * A list of expenses for one scope (own / team / all), with the totals the
 * owner asks about first and the same filters on the export (2026-12-07).
 * `refreshKey` lets the page reload it after a new claim.
 */
function ExpenseList({ scope, defaultStatus = "", refreshKey = 0, openId = null, onOpenHandled }) {
  const isPhone = useIsPhone();
  const [period, setPeriod] = useState("this_month");
  const [status, setStatus] = useState(defaultStatus);
  const [category, setCategory] = useState("");
  const [data, setData] = useState({ items: [], totals: {} });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(null);

  const filters = { scope, ...periodRange(period), ...(status && { status }), ...(category && { category }) };
  const filtersKey = JSON.stringify(filters);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await listExpenses(JSON.parse(filtersKey));
      setData(response.data.data);
    } catch (loadError) {
      setError(loadError);
    } finally {
      setIsLoading(false);
    }
  }, [filtersKey]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  // A notification link opens one expense directly.
  useEffect(() => {
    if (!openId) return;
    getExpense(openId)
      .then((response) => setOpen(response.data.data))
      .catch(() => {})
      .finally(() => onOpenHandled?.());
  }, [openId, onOpenHandled]);

  async function refreshOpen() {
    await load();
    if (open) {
      try {
        setOpen((await getExpense(open._id)).data.data);
      } catch {
        setOpen(null);
      }
    }
  }

  const who = (record) => (record.kind === "claim" ? record.employeeId?.name || "—" : "Company");
  const statusTag = (record) => <Tag color={STATUS_TAGS[record.status].color}>{STATUS_TAGS[record.status].label}</Tag>;
  const columns = [
    { title: "Date", dataIndex: "date", render: formatDay, width: 120 },
    ...(scope === "own" ? [] : [{ title: "Who", key: "who", render: (_, record) => who(record) }]),
    { title: "Category", dataIndex: "categoryLabel" },
    { title: "Paid to", dataIndex: "paidTo", render: (value) => value || "—" },
    {
      title: "Amount",
      dataIndex: "amount",
      align: "right",
      render: (value, record) => (
        <span>
          {formatAmount(value)} {record.hasReceipt && <PaperClipOutlined className="text-gray-400" aria-label="Has receipt" />}
        </span>
      ),
    },
    { title: "Status", key: "status", render: (_, record) => statusTag(record) },
    {
      title: "Customer / project",
      key: "link",
      render: (_, record) => [record.customerId?.companyName, record.projectId?.name].filter(Boolean).join(" · ") || "—",
    },
  ];

  const totals = data.totals || {};

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="app-segmented-scroll">
          <Segmented value={period} onChange={setPeriod} options={PERIODS} />
        </div>
        <Select value={status} onChange={setStatus} options={STATUS_FILTERS} style={{ width: 190 }} aria-label="Status" />
        <Select
          value={category}
          onChange={setCategory}
          options={[{ value: "", label: "Any category" }, ...EXPENSE_CATEGORIES]}
          style={{ width: 160 }}
          aria-label="Category"
        />
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm" data-testid="expense-totals">
        <span>
          Approved: <strong>{formatAmount(totals.approved)}</strong>
        </span>
        <span>
          Waiting: <strong>{formatAmount(totals.pending)}</strong>
        </span>
        {totals.owedBack > 0 && (
          <span>
            Still to pay back: <strong className="text-orange-600">{formatAmount(totals.owedBack)}</strong>
          </span>
        )}
      </div>

      {error && <Alert type="error" showIcon message="Could not load expenses" action={<Button onClick={load}>Try again</Button>} />}

      {isPhone ? (
        <Spin spinning={isLoading}>
          {data.items.length === 0 && !isLoading ? (
            <Empty description="No expenses for these filters" />
          ) : (
            <List
              dataSource={data.items}
              renderItem={(record) => (
                <List.Item className="cursor-pointer !px-1" onClick={() => setOpen(record)}>
                  <div className="w-full">
                    <div className="flex items-baseline justify-between gap-2">
                      <strong>{formatAmount(record.amount)}</strong>
                      {statusTag(record)}
                    </div>
                    <div className="text-sm text-gray-600">
                      {record.categoryLabel}
                      {record.paidTo ? ` · ${record.paidTo}` : ""}
                    </div>
                    <div className="text-xs text-gray-500">
                      {formatDay(record.date)}
                      {scope !== "own" ? ` · ${who(record)}` : ""}
                      {record.hasReceipt ? " · receipt" : ""}
                    </div>
                  </div>
                </List.Item>
              )}
            />
          )}
        </Spin>
      ) : (
        <Table
          rowKey="_id"
          size="middle"
          columns={columns}
          dataSource={data.items}
          loading={isLoading}
          pagination={{ pageSize: 20, hideOnSinglePage: true }}
          locale={{ emptyText: <Empty description="No expenses for these filters" /> }}
          onRow={(record) => ({ onClick: () => setOpen(record), className: "cursor-pointer" })}
        />
      )}

      <ReportDownloadButton module="expenses" filters={filters} filenamePrefix="expenses" />

      {open && <ExpenseDetailDrawer expense={open} onClose={() => setOpen(null)} onChanged={refreshOpen} />}
    </div>
  );
}

export default ExpenseList;
