import { TeamOutlined } from "@ant-design/icons";
import KpiCard from "../../../components/ui/KpiCard";
import { usePermission } from "../../../hooks/usePermission";
import { fetchLiveStatus } from "../../location/api/locationApi";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { ATTENTION, ON_SHIFT, countStatuses } from "../utils/liveStatus";
import { useWidgetData } from "../utils/useWidgetData";

/**
 * KPI: staff checked in now, out of everyone the caller can see, from
 * GET /location/live-status (team for a manager, everyone for an admin — the
 * server decides). Same location grant as the Live Map tab it links to.
 */
function StaffCheckedInKpiWidget() {
  const canViewTeam = usePermission("location", "view_team");
  const canViewAll = usePermission("location", "view_all");
  const canView = canViewTeam || canViewAll;
  const { data, isLoading, error } = useWidgetData(canView, async () => (await fetchLiveStatus()).data.data.people || []);

  if (!canView) {
    return null;
  }

  const checkedIn = countStatuses(data, ON_SHIFT);
  const attention = countStatuses(data, ATTENTION);

  return (
    <KpiCard
      testId="kpi-staff-checked-in"
      icon={<TeamOutlined />}
      iconTone="info"
      label="Staff checked in"
      value={
        <span>
          {checkedIn}
          <span className="text-lg font-medium text-ink-500"> / {data?.length ?? 0}</span>
        </span>
      }
      highlight={attention > 0 ? `${attention} need${attention === 1 ? "s" : ""} attention` : checkedIn > 0 ? "No tracking problems" : null}
      highlightTone={attention > 0 ? "danger" : "neutral"}
      to={`${ROUTE_PATHS.ATTENDANCE}?tab=live-map`}
      isLoading={isLoading}
      error={error}
    />
  );
}

export default StaffCheckedInKpiWidget;
