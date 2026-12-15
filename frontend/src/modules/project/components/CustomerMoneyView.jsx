import { useCallback, useEffect, useState } from "react";
import { Tag } from "antd";
import { EmptyState, ErrorState } from "../../../components/ui/SectionCard";
import { formatAmount } from "../../expense/constants/expense.constants";
import { getCustomerMoney } from "../api/projectApi";
import { setFiltersOnly } from "../useProjectList";
import MoneyTable from "./MoneyTable";
import { ProjectFilters } from "./ProjectParts";

const money = (key, title, isDanger = () => false) => ({
  key,
  title,
  total: true,
  value: (row) => row[key],
  render: (row) => <span className={isDanger(row) ? "font-semibold text-danger-fg" : ""}>{formatAmount(row[key])}</span>,
});

const COLUMNS = [
  {
    key: "name",
    title: "Customer",
    value: (row) => row.name,
    render: (row) => (
      <>
        {row.name} {row.overdue && <Tag color="red">Overdue</Tag>}
      </>
    ),
  },
  { key: "projects", title: "Projects", total: true, count: true, value: (row) => row.projects, render: (row) => row.projects },
  money("total", "Total (with GST)"),
  money("received", "Received"),
  money("pending", "Pending", (row) => row.overdue),
  money("expenses", "Expenses"),
  money("profit", "Profit", (row) => row.profit < 0),
  // Recorded on the customer before projects existed; not in Received.
  money("earlierPayments", "Earlier payments"),
];

/**
 * Payments, customer-wise (owner, Part 3, 2026-12-11): every customer as a
 * row with their projects' money added up, and a totals row. Payments recorded on the customer
 * before projects existed show as "Earlier payments", unchanged.
 */
function CustomerMoneyView({ reloadToken }) {
  const [filters, setFilters] = useState({});
  const [rows, setRows] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const { search = "", overdue, ...serverFilters } = filters;
  const key = JSON.stringify(setFiltersOnly(serverFilters));

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await getCustomerMoney(JSON.parse(key));
      setRows(response.data.data);
    } catch (loadError) {
      setError(loadError);
    } finally {
      setIsLoading(false);
    }
  }, [key]);

  useEffect(() => {
    load();
  }, [load, reloadToken]);

  const visible = rows.filter((row) => row.name?.toLowerCase().includes(search.trim().toLowerCase()) && (!overdue || row.overdue));

  return (
    <div>
      <div className="mb-4">
        <ProjectFilters filters={filters} onChange={setFilters} showStatus={false} searchPlaceholder="Find a customer" />
      </div>
      {error ? (
        <ErrorState message="Couldn't load customers" onRetry={load} />
      ) : isLoading ? (
        <div className="py-10 text-center text-ink-500">Loading…</div>
      ) : visible.length === 0 ? (
        <EmptyState title="No customers here" description="Change the search or the filters." />
      ) : (
        <MoneyTable rows={visible} idOf={(row) => row.customerId} linkTo={(row) => `/customers/${row.customerId}`} columns={COLUMNS} />
      )}
    </div>
  );
}

export default CustomerMoneyView;
