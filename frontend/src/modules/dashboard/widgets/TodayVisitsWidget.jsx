import { Link } from "react-router-dom";
import dayjs from "dayjs";
import { EnvironmentOutlined, RightOutlined } from "@ant-design/icons";
import { usePermission } from "../../../hooks/usePermission";
import { listVisits } from "../../visit/api/visitApi";
import { VISIT_STATUS } from "../../visit/constants/visit.constants";
import { StatusDot, StatusTag } from "../../../components/ui/StatusTag";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { useWidgetData } from "../utils/useWidgetData";
import WidgetCard from "./WidgetCard";

const SHOWN = 6;

// Problems first, then what is happening now, then done, then not started.
const ORDER = ["not_at_site", "left_early", "at_site", "verified", "not_started"];

/**
 * Today's verified site visits (UI redesign 2026-12): how many are Verified,
 * Not at site, Left early, At site now and Not started, and the visits
 * themselves with problems first. From the Site visits page's own
 * `listVisits(date)` for today — the server applies the Services scope (a
 * manager sees their team's). Gated on services.view, the same grant as the
 * Site visits page.
 */
function TodayVisitsWidget() {
  const canView = usePermission("services", "view");
  const { data, isLoading, error, reload } = useWidgetData(canView, async () => (await listVisits(dayjs().format("YYYY-MM-DD"))).data.data || []);

  if (!canView) {
    return null;
  }

  const visits = [...(data || [])].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  const counts = ORDER.map((status) => ({ status, count: visits.filter((visit) => visit.status === status).length })).filter(
    (entry) => entry.count > 0 || entry.status === "verified" || entry.status === "not_at_site"
  );

  return (
    <WidgetCard
      title="Today's site visits"
      subtitle={visits.length > 0 ? `${visits.length} planned for today` : undefined}
      icon={<EnvironmentOutlined />}
      isLoading={isLoading}
      error={error}
      onRetry={reload}
      skeletonRows={5}
      isEmpty={!isLoading && !error && visits.length === 0}
      emptyDescription="No site visits today"
      extra={
        <Link to={ROUTE_PATHS.VISITS} className="inline-flex items-center gap-1 text-sm font-medium">
          All visits <RightOutlined className="text-[10px]" />
        </Link>
      }
    >
      <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 text-sm" aria-label="Visits by status">
        {counts.map(({ status, count }) => (
          <li key={status} data-testid={`visits-count-${status}`} className="inline-flex items-center gap-1.5">
            <StatusDot domain="visit" status={status} label={VISIT_STATUS[status]?.label} className="text-ink-600" />
            <span className="font-semibold tabular-nums text-ink-900">{count}</span>
          </li>
        ))}
      </ul>
      <ul className="m-0 mt-3 list-none divide-y divide-ink-100 p-0">
        {visits.slice(0, SHOWN).map((visit) => (
          <li key={visit._id} className="flex items-center justify-between gap-3 py-2.5" data-testid="dashboard-visit-row">
            <div className="min-w-0">
              <Link to={`${ROUTE_PATHS.VISITS}/${visit._id}`} className="block truncate font-medium">
                {visit.target?.name || visit.customer?.companyName || "Customer"}
              </Link>
              <div className="truncate text-xs text-ink-500">{[visit.assignee?.name, visit.purpose].filter(Boolean).join(" · ")}</div>
            </div>
            <StatusTag domain="visit" status={visit.status} className="!mr-0 shrink-0">
              {VISIT_STATUS[visit.status]?.label || visit.status}
            </StatusTag>
          </li>
        ))}
      </ul>
      {visits.length > SHOWN && <div className="mt-1 text-xs text-ink-500">and {visits.length - SHOWN} more</div>}
    </WidgetCard>
  );
}

export default TodayVisitsWidget;
