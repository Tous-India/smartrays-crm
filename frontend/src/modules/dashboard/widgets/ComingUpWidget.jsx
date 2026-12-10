import { Link } from "react-router-dom";
import dayjs from "dayjs";
import { CalendarOutlined, RightOutlined } from "@ant-design/icons";
import WidgetCard from "./WidgetCard";
import { StatusTag } from "../../../components/ui/StatusTag";
import { usePermission } from "../../../hooks/usePermission";
import { listAmc } from "../../amc/api/amcApi";
import { listPayroll } from "../../payroll/api/payrollApi";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { useWidgetData } from "../utils/useWidgetData";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function Row({ label, detail, tag, to, linkText, testId }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5" data-testid={testId}>
      <div className="min-w-0">
        <div className="font-medium text-ink-900">{label}</div>
        <div className="text-xs text-ink-600">{detail}</div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {tag}
        <Link to={to} className="inline-flex items-center gap-1 text-sm font-medium" aria-label={linkText}>
          View <RightOutlined className="text-[10px]" />
        </Link>
      </div>
    </li>
  );
}

/**
 * "Coming up" (owner's dashboard brief 2026-12-10) — the old "AMC Renewals
 * Due" and "Payroll Status" cards folded into one small card. Each row keeps
 * its own gate and its own fetch, exactly as the two cards had them:
 *   AMC renewals  amc.view; `listAmc()` (server-scoped), renewals within the
 *                 next 30 days counted client-side. Links to Customers, where
 *                 the renewals worklist lives (§7.42; there is no /amc route).
 *   Payroll       payroll.run; `listPayroll({ scope: "all", month })` for this
 *                 month — any record means it has been run.
 * With neither permission the card renders nothing.
 */
function ComingUpWidget() {
  const canAmc = usePermission("amc", "view");
  const canPayroll = usePermission("payroll", "run");
  const month = dayjs().format("YYYY-MM");

  const amc = useWidgetData(canAmc, async () => {
    const now = Date.now();
    const cutoff = now + THIRTY_DAYS_MS;
    return ((await listAmc()).data.data || []).filter((record) => {
      const renewal = new Date(record.renewalDate).getTime();
      return renewal >= now && renewal <= cutoff;
    }).length;
  });
  const payroll = useWidgetData(canPayroll, async () => ((await listPayroll({ scope: "all", month })).data.data || []).length, [month]);

  if (!canAmc && !canPayroll) {
    return null;
  }

  const parts = [canAmc && amc, canPayroll && payroll].filter(Boolean);
  const isLoading = parts.some((part) => part.isLoading);
  const error = parts.find((part) => part.error)?.error || null;
  const retry = () => parts.forEach((part) => part.reload());

  const dueCount = amc.data || 0;
  const processed = payroll.data || 0;

  return (
    <WidgetCard
      title="Coming up"
      subtitle="Renewals and payroll"
      icon={<CalendarOutlined />}
      isLoading={isLoading}
      error={error}
      onRetry={retry}
      skeletonRows={2}
      isEmpty={false}
      data-testid="coming-up-widget"
    >
      <ul className="m-0 list-none divide-y divide-ink-100 p-0">
        {canAmc && (
          <Row
            testId="coming-up-amc"
            label="AMC renewals"
            detail={`${dueCount} due in the next 30 days`}
            tag={dueCount > 0 ? <StatusTag domain="amc" status="expiring" className="!m-0">{dueCount} due</StatusTag> : null}
            to={ROUTE_PATHS.CUSTOMERS}
            linkText="View AMC renewals"
          />
        )}
        {canPayroll && (
          <Row
            testId="coming-up-payroll"
            label={`Payroll · ${dayjs().format("MMMM")}`}
            detail={processed > 0 ? `${processed} employees processed` : "Not run yet this month"}
            tag={
              <StatusTag domain="payroll" status={processed > 0 ? "paid" : "draft"} className="!m-0">
                {processed > 0 ? "Run" : "Not yet"}
              </StatusTag>
            }
            to={ROUTE_PATHS.PAYROLL}
            linkText="View payroll"
          />
        )}
      </ul>
    </WidgetCard>
  );
}

export default ComingUpWidget;
