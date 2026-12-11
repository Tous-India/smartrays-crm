import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Input, Tag } from "antd";
import { EmptyState, ErrorState } from "../../../components/ui/SectionCard";
import { formatAmount } from "../../expense/constants/expense.constants";
import { getCustomerMoney } from "../api/projectApi";
import { ProjectFilters } from "./ProjectParts";

/**
 * Payments, customer-wise (owner, Part 3, 2026-12-11): every customer as a
 * card with their projects' money added up. Payments recorded on the customer
 * before projects existed show as "Earlier payments", unchanged.
 */
function CustomerMoneyView() {
  const [filters, setFilters] = useState({});
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const key = JSON.stringify(filters);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = Object.fromEntries(Object.entries(JSON.parse(key)).filter(([, value]) => value));
      const response = await getCustomerMoney(params);
      setRows(response.data.data);
    } catch (loadError) {
      setError(loadError);
    } finally {
      setIsLoading(false);
    }
  }, [key]);

  useEffect(() => {
    load();
  }, [load]);

  const visible = rows.filter((row) => row.name?.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div>
      <div className="flex flex-wrap items-start gap-2">
        <Input.Search allowClear placeholder="Find a customer" className="mb-4 w-56" onChange={(event) => setSearch(event.target.value)} />
        <ProjectFilters filters={filters} onChange={setFilters} showStatus={false} />
      </div>
      {error ? (
        <ErrorState message="Couldn't load customers" onRetry={load} />
      ) : isLoading ? (
        <div className="py-10 text-center text-ink-500">Loading…</div>
      ) : visible.length === 0 ? (
        <EmptyState title="No customers here" description="Change the search or the filters." />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((row) => (
            <Link
              key={row.customerId}
              to={`/customers/${row.customerId}`}
              className="block rounded-lg border border-ink-200 bg-white p-3 text-ink-900 hover:border-brand-400"
              data-testid={`customer-money-${row.customerId}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="truncate font-semibold">{row.name}</div>
                {row.overdue && <Tag color="red">Overdue</Tag>}
              </div>
              <div className="text-xs text-ink-500">
                {row.projects} project{row.projects === 1 ? "" : "s"}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-sm sm:grid-cols-4">
                <Figure label="Total" value={formatAmount(row.total)} />
                <Figure label="Received" value={formatAmount(row.received)} />
                <Figure label="Pending" value={formatAmount(row.pending)} danger={row.overdue} />
                <Figure label="Profit" value={formatAmount(row.profit)} danger={row.profit < 0} />
              </div>
              {row.earlierPaymentCount > 0 && (
                <div className="mt-2 text-xs text-ink-500">
                  Earlier payments (before projects): {formatAmount(row.earlierPayments)} in {row.earlierPaymentCount}
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function Figure({ label, value, danger = false }) {
  return (
    <div>
      <div className="text-[11px] text-ink-500">{label}</div>
      <div className={danger ? "font-semibold text-danger-fg" : "font-semibold"}>{value}</div>
    </div>
  );
}

export default CustomerMoneyView;
