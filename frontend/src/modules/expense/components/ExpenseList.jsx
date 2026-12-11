import { useCallback, useEffect, useState } from "react";
import { List, Select, Segmented, Skeleton, Spin, Table, Tag } from "antd";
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
import { EmptyState, ErrorState } from "../../../components/ui/SectionCard";
import { tones } from "../../../theme/tokens";

/**
 * A list of expenses for one scope (own / team / all), with the totals the
 * owner asks about first and the same filters on the export (2026-12-07).
 * `refreshKey` lets the page reload it after a new claim.
 */
/** One-line text capped at `max` px with an ellipsis; the full text is the hover title. */
function Clipped({ text, max }) {
  return (
    <span className="block truncate" style={{ maxWidth: max }} title={text}>
      {text}
    </span>
  );
}

function ExpenseList({ scope, kind = "", defaultStatus = "", refreshKey = 0, openId = null, onOpenHandled }) {
  const isPhone = useIsPhone();
  const [period, setPeriod] = useState("this_month");
  const [status, setStatus] = useState(defaultStatus);
  const [category, setCategory] = useState("");
  const [data, setData] = useState({ items: [], totals: {} });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(null);

  const filters = { scope, ...(kind && { kind }), ...periodRange(period), ...(status && { status }), ...(category && { category }) };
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
  const statusTag = (record) => (
    <Tag color={STATUS_TAGS[record.status].color} className="!mr-0">
      {STATUS_TAGS[record.status].label}
    </Tag>
  );
  const columns = [
    { title: "Date", dataIndex: "date", render: formatDay, width: 120 },
    ...(scope === "own" ? [] : [{ title: "Who", key: "who", render: (_, record) => who(record) }]),
    { title: "Category", dataIndex: "categoryLabel" },
    { title: "Paid to", dataIndex: "paidTo", render: (value) => <Clipped text={value || "—"} max={160} /> },
    {
      title: "Amount",
      dataIndex: "amount",
      align: "right",
      render: (value, record) => (
        <span className="font-semibold tabular-nums text-ink-900">
          {formatAmount(value)} {record.hasReceipt && <PaperClipOutlined className="text-ink-500" aria-label="Has receipt" />}
        </span>
      ),
    },
    { title: "Status", key: "status", render: (_, record) => statusTag(record) },
    {
      title: "Customer / project",
      key: "link",
      // Capped with an ellipsis (full text on hover): the free-text name made the table scroll sideways at 1440.
      render: (_, record) => <Clipped text={[record.customerId?.companyName, record.projectId?.name].filter(Boolean).join(" · ") || "—"} max={170} />,
    },
  ];

  const totals = data.totals || {};

  return (
    <div className="space-y-4">
      {/* One toolbar row: period, then filters, the export on the right. */}
      <div className="flex flex-wrap items-center gap-2" data-testid="expense-toolbar">
        <div className="app-segmented-scroll max-w-full">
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
        <div className="sm:ml-auto">
          <ReportDownloadButton module="expenses" filters={filters} filenamePrefix="expenses" />
        </div>
      </div>

      {/* The totals the owner asks about first, in a light ink-50 panel. */}
      <div
        className="flex flex-wrap gap-x-8 gap-y-2 rounded-lg border border-ink-200 bg-ink-50 px-4 py-3 text-sm text-ink-600"
        data-testid="expense-totals"
      >
        <span>
          Approved: <strong className="tabular-nums text-ink-900">{formatAmount(totals.approved)}</strong>
        </span>
        <span>
          Waiting: <strong className="tabular-nums text-ink-900">{formatAmount(totals.pending)}</strong>
        </span>
        {totals.owedBack > 0 && (
          <span>
            Still to pay back: <strong className="tabular-nums" style={{ color: tones.orange.fg }}>{formatAmount(totals.owedBack)}</strong>
          </span>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-ink-200">
          <ErrorState compact message="Could not load expenses" onRetry={load} />
        </div>
      )}

      {isPhone ? (
        isLoading && data.items.length === 0 ? (
          <Skeleton active title={false} paragraph={{ rows: 5 }} />
        ) : (
        <Spin spinning={isLoading}>
          {data.items.length === 0 && !isLoading ? (
            <EmptyState title="No expenses for these filters" description="Try another period, status or category." />
          ) : (
            <List
              dataSource={data.items}
              renderItem={(record) => (
                <List.Item className="cursor-pointer !px-1" onClick={() => setOpen(record)}>
                  <div className="w-full">
                    <div className="flex items-baseline justify-between gap-2">
                      <strong className="tabular-nums text-ink-900">{formatAmount(record.amount)}</strong>
                      {statusTag(record)}
                    </div>
                    <div className="text-sm text-ink-600">
                      {record.categoryLabel}
                      {record.paidTo ? ` · ${record.paidTo}` : ""}
                    </div>
                    <div className="text-xs text-ink-500">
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
        )
      ) : (
        <Table
          rowKey="_id"
          size="middle"
          columns={columns}
          dataSource={data.items}
          className="app-data-table"
          loading={isLoading && data.items.length > 0}
          pagination={{ pageSize: 20, hideOnSinglePage: true }}
          scroll={{ x: "max-content" }}
          sticky={{ offsetHeader: 64 }}
          locale={{
            emptyText: isLoading ? (
              <Skeleton active title={false} paragraph={{ rows: 6 }} className="px-2 py-3" />
            ) : (
              <EmptyState title="No expenses for these filters" description="Try another period, status or category." />
            ),
          }}
          onRow={(record) => ({ onClick: () => setOpen(record), className: "cursor-pointer" })}
        />
      )}

      {open && <ExpenseDetailDrawer expense={open} onClose={() => setOpen(null)} onChanged={refreshOpen} />}
    </div>
  );
}

export default ExpenseList;
