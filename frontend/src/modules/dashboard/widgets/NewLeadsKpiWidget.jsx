import dayjs from "dayjs";
import { UserAddOutlined } from "@ant-design/icons";
import KpiCard from "../../../components/ui/KpiCard";
import { usePermission } from "../../../hooks/usePermission";
import { listLeads } from "../../lead/api/leadApi";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { percentChange, weekWindows } from "../utils/dashboardPeriods";
import { useWidgetData } from "../utils/useWidgetData";

/**
 * KPI: leads created this week (from Monday) against the same stretch of last
 * week. Reuses the Leads page's own `listLeads({})` — the server scopes it
 * (everyone for admin, the team for a manager, own for a sales associate) —
 * and counts by `createdAt`.
 */
function NewLeadsKpiWidget() {
  const canView = usePermission("leads", "view");
  const { data, isLoading, error } = useWidgetData(canView, async () => {
    const response = await listLeads({});
    const { thisStart, thisEnd, lastStart, lastEnd } = weekWindows(dayjs());
    const within = (lead, from, to) => {
      const created = dayjs(lead.createdAt);
      return created.isValid() && !created.isBefore(from) && !created.isAfter(to);
    };
    const leads = response.data.data || [];
    return {
      thisWeek: leads.filter((lead) => within(lead, thisStart, thisEnd)).length,
      lastWeek: leads.filter((lead) => within(lead, lastStart, lastEnd)).length,
    };
  });

  if (!canView) {
    return null;
  }

  return (
    <KpiCard
      testId="kpi-new-leads"
      icon={<UserAddOutlined />}
      iconTone="accent"
      label="New leads this week"
      value={data?.thisWeek ?? 0}
      delta={data ? percentChange(data.thisWeek, data.lastWeek) : null}
      deltaSuffix="vs last week"
      goodWhen="up"
      to={ROUTE_PATHS.LEADS}
      isLoading={isLoading}
      error={error}
    />
  );
}

export default NewLeadsKpiWidget;
