import { Link } from "react-router-dom";
import { FunnelPlotOutlined, RightOutlined } from "@ant-design/icons";
import { usePermission } from "../../../hooks/usePermission";
import { listLeads } from "../../lead/api/leadApi";
import { LEAD_STATUSES, LEAD_STATUS_LABELS } from "../../lead/constants/lead.constants";
import { statusTone } from "../../../theme/status";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { useWidgetData } from "../utils/useWidgetData";
import WidgetCard from "./WidgetCard";

/**
 * Leads Pipeline overview — count of leads per stage (§7.13's Dashboard
 * scope), drawn as one horizontal bar per stage (UI redesign 2026-12) in the
 * stage colours from theme/status.js "lead". Reuses `listLeads()` with no
 * filters, the exact same scoped fetch the Leads list page itself calls
 * (admin org-wide, manager own-team, sales_associate own — enforced
 * server-side in `lead.service.js`, no scoping logic duplicated here).
 *
 * Permission-gated internally via `usePermission`, on top of whatever
 * candidate list `dashboardConfig.js` put this widget in for the user's
 * role — a per-user override away from the role's default grant (§7.12)
 * must still hide this widget, not just the role-level config.
 */
function LeadsPipelineWidget() {
  const canView = usePermission("leads", "view");
  const { data, isLoading, error, reload } = useWidgetData(canView, async () => (await listLeads({})).data.data || []);

  if (!canView) {
    return null;
  }

  const leads = data || [];
  const counts = LEAD_STATUSES.reduce((acc, status) => {
    acc[status] = leads.filter((lead) => lead.status === status).length;
    return acc;
  }, {});
  const largest = Math.max(1, ...Object.values(counts));

  return (
    <WidgetCard
      title="Leads pipeline"
      subtitle={leads.length > 0 ? `${leads.length.toLocaleString("en-IN")} leads by stage` : undefined}
      icon={<FunnelPlotOutlined />}
      isLoading={isLoading}
      error={error}
      onRetry={reload}
      skeletonRows={6}
      isEmpty={!isLoading && !error && leads.length === 0}
      emptyDescription="No leads yet"
      extra={
        <Link to={ROUTE_PATHS.LEADS} className="inline-flex items-center gap-1 text-sm font-medium">
          View all leads <RightOutlined className="text-[10px]" />
        </Link>
      }
    >
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {LEAD_STATUSES.map((status) => {
          const share = counts[status] / largest;
          return (
            <li key={status} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3 text-sm" data-testid={`pipeline-${status}`}>
              {/* The words a screen reader (and the tests) read; the bar is decoration. */}
              <span className="sr-only">{`${LEAD_STATUS_LABELS[status]}: ${counts[status]}`}</span>
              <span aria-hidden="true" className="truncate text-ink-600">
                {LEAD_STATUS_LABELS[status]}
              </span>
              <span aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-ink-100">
                <span
                  className="block h-full rounded-full"
                  style={{ width: counts[status] > 0 ? `${Math.max(4, share * 100)}%` : 0, backgroundColor: statusTone("lead", status).solid }}
                />
              </span>
              <span aria-hidden="true" className="text-right font-semibold tabular-nums text-ink-900">
                {counts[status]}
              </span>
            </li>
          );
        })}
      </ul>
    </WidgetCard>
  );
}

export default LeadsPipelineWidget;
