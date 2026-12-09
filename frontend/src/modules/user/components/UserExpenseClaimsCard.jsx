import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { List, Tag } from "antd";
import { listExpenses } from "../../expense/api/expenseApi";
import { STATUS_TAGS, formatAmount, formatDay } from "../../expense/constants/expense.constants";
import WidgetCard from "../../dashboard/widgets/WidgetCard";

/**
 * This person's expense claims (2026-12-07): approved ones first-class, with
 * what is still to be paid back. Payroll is untouched — this is the record the
 * office pays from. `scope` is the viewer's: "all" for the admin, "team" for
 * the person's manager (the server returns nothing outside their team).
 */
function UserExpenseClaimsCard({ userId, scope }) {
  const [data, setData] = useState({ items: [], totals: {} });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    listExpenses({ scope, employeeId: userId })
      .then((response) => !cancelled && setData(response.data.data))
      .catch((fetchError) => !cancelled && setError(fetchError))
      .finally(() => !cancelled && setIsLoading(false));
    return () => {
      cancelled = true;
    };
  }, [userId, scope]);

  const { approved = 0, owedBack = 0, pending = 0 } = data.totals || {};

  return (
    <WidgetCard title="Expense claims" isLoading={isLoading} error={error} isEmpty={data.items.length === 0} emptyDescription="No expense claims">
      <div className="mb-2 flex flex-wrap gap-x-4 text-sm">
        <span>
          Approved <strong>{formatAmount(approved)}</strong>
        </span>
        {owedBack > 0 && (
          <span>
            To pay back <strong className="text-warning-fg">{formatAmount(owedBack)}</strong>
          </span>
        )}
        {pending > 0 && (
          <span>
            Waiting <strong>{formatAmount(pending)}</strong>
          </span>
        )}
      </div>
      <List
        size="small"
        dataSource={data.items.slice(0, 6)}
        renderItem={(item) => (
          <List.Item>
            <Link to={`/expenses?open=${item._id}`}>
              {formatDay(item.date)} · {item.categoryLabel}
            </Link>
            <span className="text-sm">
              {formatAmount(item.amount)}{" "}
              <Tag color={STATUS_TAGS[item.status].color} className="!me-0">
                {item.status === "approved" && item.paidBackAt ? "Paid back" : STATUS_TAGS[item.status].label}
              </Tag>
            </span>
          </List.Item>
        )}
      />
    </WidgetCard>
  );
}

export default UserExpenseClaimsCard;
