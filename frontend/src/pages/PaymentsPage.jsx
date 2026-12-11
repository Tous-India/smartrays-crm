import { Result, Tabs } from "antd";
import { useSearchParams } from "react-router-dom";
import PaymentsListPage from "../modules/payment/components/PaymentsListPage";
import ProjectMoneyView from "../modules/project/components/ProjectMoneyView";
import CustomerMoneyView from "../modules/project/components/CustomerMoneyView";
import MoneyInOutView from "../modules/expense/components/MoneyInOutView";
import PageHeader from "../components/ui/PageHeader";
import { usePermission } from "../hooks/usePermission";

/**
 * `/payments` (owner, Part 3, 2026-12-11): project-wise and customer-wise
 * cards, every payment as before, and Money In vs Out (moved here from the
 * old Expenses tab; it now counts project money only).
 */
function PaymentsPage() {
  const canView = usePermission("payments", "view");
  const canMoney = usePermission("expenses", "view_all") && canView;
  const [searchParams, setSearchParams] = useSearchParams();

  if (!canView) {
    return <Result status="403" title="Not authorized" subTitle="You do not have permission to view payments." />;
  }

  const items = [
    { key: "projects", label: "Project-wise", children: <ProjectMoneyView /> },
    { key: "customers", label: "Customer-wise", children: <CustomerMoneyView /> },
    { key: "all", label: "All payments", children: <PaymentsListPage embedded /> },
    canMoney && { key: "money", label: "Money In vs Out", children: <MoneyInOutView /> },
  ].filter(Boolean);
  const requested = searchParams.get("tab");
  const activeKey = items.some((item) => item.key === requested) ? requested : "projects";

  return (
    <div>
      <PageHeader title="Payments" description="Money for each project and each customer: total, received, pending, expenses and profit." />
      <Tabs
        activeKey={activeKey}
        onChange={(key) => setSearchParams({ tab: key }, { replace: true })}
        items={items}
        destroyOnHidden
      />
    </div>
  );
}

export default PaymentsPage;
