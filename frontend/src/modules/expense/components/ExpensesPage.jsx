import { useCallback, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button, Radio, Result, Tabs } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import useSessionStore from "../../../store/sessionStore";
import { can } from "../../../utils/permission.utils";
import { useIsPhone } from "../../../hooks/useIsPhone";
import ExpenseList from "./ExpenseList";
import ExpenseFormModal from "./ExpenseFormModal";
import MoneyInOutView from "./MoneyInOutView";
import PageHeader from "../../../components/ui/PageHeader";

/**
 * `/expenses` (2026-12-07). What each person sees comes from their grants:
 * - My claims (expenses.view / create): what I spent and asked back;
 * - Team claims (view_team): my direct reports' claims, waiting ones first;
 * - All expenses (view_all): everything, company expenses included;
 * - Money In vs Out (view_all + payments.view): the owner's view.
 * `?tab=` picks the section; `?open=<id>` (from a notification) opens one.
 */
function ExpensesPage() {
  const user = useSessionStore((state) => state.user);
  const isPhone = useIsPhone();
  const [searchParams, setSearchParams] = useSearchParams();
  const [formMode, setFormMode] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const canAll = can(user, "expenses", "view_all");
  // "All expenses" already holds every claim, so someone who sees everything
  // (the admin) gets no separate Team / My tabs. The admin is never a
  // claimant either: the office records company expenses instead.
  const isAdmin = user?.role === "admin";
  const canOwn = !isAdmin && (can(user, "expenses", "view") || can(user, "expenses", "create"));
  const canClaim = !isAdmin && can(user, "expenses", "create");
  const canTeam = !canAll && can(user, "expenses", "view_team");
  const canRecord = can(user, "expenses", "record");
  const canMoney = canAll && can(user, "payments", "view");

  const openId = searchParams.get("open");
  const clearOpen = useCallback(() => {
    setSearchParams(
      (params) => {
        params.delete("open");
        return params;
      },
      { replace: true }
    );
  }, [setSearchParams]);

  const items = [
    canAll && { key: "all", label: "All expenses", children: <ExpenseList scope="all" refreshKey={refreshKey} openId={openId} onOpenHandled={clearOpen} /> },
    canTeam && {
      key: "team",
      label: "Team claims",
      children: <ExpenseList scope="team" defaultStatus="pending" refreshKey={refreshKey} openId={canAll ? null : openId} onOpenHandled={clearOpen} />,
    },
    canOwn && {
      key: "own",
      label: "My claims",
      children: <ExpenseList scope="own" refreshKey={refreshKey} openId={canAll || canTeam ? null : openId} onOpenHandled={clearOpen} />,
    },
    canMoney && { key: "money", label: "Money In vs Out", children: <MoneyInOutView key={refreshKey} /> },
  ].filter(Boolean);

  const requested = searchParams.get("tab");
  const activeKey = items.some((item) => item.key === requested) ? requested : items[0]?.key;
  const setActiveKey = (key) =>
    setSearchParams(
      (params) => {
        params.set("tab", key);
        return params;
      },
      { replace: true }
    );

  if (items.length === 0) {
    return <Result status="403" title="Not authorized" subTitle="You do not have permission to see expenses." />;
  }

  const renderTabBar =
    isPhone && items.length > 1
      ? () => (
          <Radio.Group
            value={activeKey}
            onChange={(event) => setActiveKey(event.target.value)}
            optionType="button"
            buttonStyle="solid"
            className="mb-4 flex flex-wrap gap-2 [&_.ant-radio-button-wrapper]:rounded-md [&_.ant-radio-button-wrapper]:border-s"
            options={items.map((item) => ({ value: item.key, label: item.label }))}
            aria-label="Expense sections"
          />
        )
      : undefined;

  return (
    <div>
      <PageHeader
        title="Expenses"
        description="Money paid out, and staff claims to approve."
        extra={
          (canClaim || canRecord) && (
            <>
              {canClaim && (
                <Button type={canRecord ? "default" : "primary"} size={isPhone ? "large" : "middle"} icon={<PlusOutlined />} onClick={() => setFormMode("claim")}>
                  Claim an expense
                </Button>
              )}
              {canRecord && (
                <Button type="primary" size={isPhone ? "large" : "middle"} icon={<PlusOutlined />} onClick={() => setFormMode("company")}>
                  Record company expense
                </Button>
              )}
            </>
          )
        }
      />

      <Tabs activeKey={activeKey} onChange={setActiveKey} items={items} destroyOnHidden renderTabBar={renderTabBar} />

      <ExpenseFormModal
        open={Boolean(formMode)}
        mode={formMode || "claim"}
        onClose={() => setFormMode(null)}
        onSaved={() => {
          setFormMode(null);
          setRefreshKey((key) => key + 1);
        }}
      />
    </div>
  );
}

export default ExpensesPage;
