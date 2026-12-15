import { useState } from "react";
import { Result, Tabs } from "antd";
import { useSearchParams } from "react-router-dom";
import PaymentsListPage from "../modules/payment/components/PaymentsListPage";
import RecordPaymentButton from "../modules/payment/components/RecordPaymentButton";
import useUserDirectory from "../hooks/useUserDirectory";
import ProjectMoneyView from "../modules/project/components/ProjectMoneyView";
import CustomerMoneyView from "../modules/project/components/CustomerMoneyView";
import MoneyInOutView from "../modules/expense/components/MoneyInOutView";
import PageHeader from "../components/ui/PageHeader";
import { usePermission } from "../hooks/usePermission";

/**
 * `/payments` (owner, Part 3, 2026-12-11): project-wise and customer-wise
 * rows with totals, every payment as before, and Money In vs Out (moved here from the
 * old Expenses tab; it now counts project money only). Record payment is above
 * the tabs (15 Dec 2026), and the open tab reloads after a save.
 */
function PaymentsPage() {
  const canView = usePermission("payments", "view");
  const canMoney = usePermission("expenses", "view_all") && canView;
  const { users } = useUserDirectory();
  const [reloadToken, setReloadToken] = useState(0);
  const [searchParams, setSearchParams] = useSearchParams();

  if (!canView) {
    return <Result status="403" title="Not authorized" subTitle="You do not have permission to view payments." />;
  }

  const items = [
    { key: "projects", label: "Project-wise", children: <ProjectMoneyView reloadToken={reloadToken} /> },
    { key: "customers", label: "Customer-wise", children: <CustomerMoneyView reloadToken={reloadToken} /> },
    { key: "all", label: "All payments", children: <PaymentsListPage embedded reloadToken={reloadToken} /> },
    canMoney && { key: "money", label: "Money In vs Out", children: <MoneyInOutView /> },
  ].filter(Boolean);
  const requested = searchParams.get("tab");
  const activeKey = items.some((item) => item.key === requested) ? requested : "projects";

  return (
    <div>
      <PageHeader
        title="Payments"
        description="Money for each project and each customer: total, received, pending, expenses and profit."
        extra={<RecordPaymentButton users={users} onRecorded={() => setReloadToken((token) => token + 1)} buttonProps={{ type: "primary" }} />}
      />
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
