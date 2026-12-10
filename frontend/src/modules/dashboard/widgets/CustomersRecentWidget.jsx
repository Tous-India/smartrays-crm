import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RightOutlined, UserAddOutlined } from "@ant-design/icons";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { usePermission } from "../../../hooks/usePermission";
import { listCustomers } from "../../customer/api/customerApi";
import WidgetCard from "./WidgetCard";

/**
 * Last few customers created, most-recent first. `listCustomers` already
 * sorts by `createdAt` descending server-side
 * (`backend/src/modules/customer/customer.service.js#listCustomers`), so
 * this just takes the first few — no client-side re-sort needed.
 */
function CustomersRecentWidget() {
  const canView = usePermission("customers", "view");
  const [customers, setCustomers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!canView) {
      return undefined;
    }

    let cancelled = false;
    setIsLoading(true);
    setError(null);

    listCustomers({})
      .then((response) => {
        if (!cancelled) {
          setCustomers(response.data.data.slice(0, 5));
        }
      })
      .catch((fetchError) => {
        if (!cancelled) {
          setError(fetchError);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [canView]);

  if (!canView) {
    return null;
  }

  return (
    <WidgetCard
      title="Recently added customers"
      subtitle="Newest first"
      icon={<UserAddOutlined />}
      isLoading={isLoading}
      error={error}
      isEmpty={!isLoading && !error && customers.length === 0}
      emptyDescription="No customers yet"
      extra={
        <Link to={ROUTE_PATHS.CUSTOMERS} className="inline-flex items-center gap-1 text-sm font-medium">
          Customers <RightOutlined className="text-[10px]" />
        </Link>
      }
    >
      <ul className="m-0 list-none divide-y divide-ink-100 p-0">
        {customers.map((customer) => (
          <li key={customer._id} className="py-2.5">
            <Link to={`/customers/${customer._id}`} className="block truncate font-medium">
              {customer.companyName}
            </Link>
          </li>
        ))}
      </ul>
    </WidgetCard>
  );
}

export default CustomersRecentWidget;
