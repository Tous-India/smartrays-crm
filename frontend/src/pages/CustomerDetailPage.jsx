import { useParams, useNavigate, Link } from "react-router-dom";
import { Skeleton, Result, Button } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";
import useCustomerDetail from "../modules/customer/hooks/useCustomerDetail";
import CustomerDetailContent from "../modules/customer/components/CustomerDetailContent";
import { ROUTE_PATHS } from "../constants/routePaths.constants";

/**
 * `/customers/:id` — a real, linkable full page (per leads-customer-
 * functional-spec.md's "Customer Detail Page"), unlike Lead Detail's
 * slide-over. Rendered directly inside MainLayout's content area, no
 * Drawer wrapper.
 */
function CustomerDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { customer, contacts, contracts, activity, isLoading, error, refetch } = useCustomerDetail(id);

  if (isLoading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton active title={{ width: "35%" }} paragraph={{ rows: 2 }} />
        <Skeleton active title={false} paragraph={{ rows: 5 }} />
        <Skeleton active title={false} paragraph={{ rows: 5 }} />
      </div>
    );
  }

  if (error || !customer) {
    return (
      <Result
        status="404"
        title="Customer not found"
        extra={
          <Link to={ROUTE_PATHS.CUSTOMERS}>
            <Button type="primary">Back to Customers</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div>
      <Link
        to={ROUTE_PATHS.CUSTOMERS}
        className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium !text-ink-600 hover:!text-navy-700"
      >
        <ArrowLeftOutlined /> Back to Customers
      </Link>

      <CustomerDetailContent
        customer={customer}
        contacts={contacts}
        contracts={contracts}
        activity={activity}
        onChanged={refetch}
        onDeleted={() => navigate(ROUTE_PATHS.CUSTOMERS)}
      />
    </div>
  );
}

export default CustomerDetailPage;
