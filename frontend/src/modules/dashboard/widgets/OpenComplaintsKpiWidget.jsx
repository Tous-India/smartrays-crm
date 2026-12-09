import { ToolOutlined } from "@ant-design/icons";
import KpiCard from "../../../components/ui/KpiCard";
import { usePermission } from "../../../hooks/usePermission";
import { listComplaints } from "../../complaint/api/complaintApi";
import { isVisitOverdue } from "../../complaint/utils/complaintTime";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { useWidgetData } from "../utils/useWidgetData";

const DONE = ["resolved", "closed"];

/**
 * KPI: complaints still open (anything not resolved/closed), with how many
 * are past their visit date called out in red. Same gate and same list call
 * as the "Customer complaints" card (complaints.view_all or .assign).
 */
function OpenComplaintsKpiWidget() {
  const canAssign = usePermission("complaints", "assign");
  const canView = usePermission("complaints", "view_all") || canAssign;
  const { data, isLoading, error } = useWidgetData(canView, async () => {
    const complaints = (await listComplaints()).data.data || [];
    return {
      open: complaints.filter((complaint) => !DONE.includes(complaint.status)).length,
      unassigned: complaints.filter((complaint) => complaint.status === "open").length,
      overdue: complaints.filter((complaint) => isVisitOverdue(complaint)).length,
    };
  });

  if (!canView) {
    return null;
  }

  const parts = [];
  if (data?.overdue) parts.push(`${data.overdue} overdue`);
  if (data?.unassigned) parts.push(`${data.unassigned} not assigned`);

  return (
    <KpiCard
      testId="kpi-open-complaints"
      icon={<ToolOutlined />}
      iconTone={data?.overdue ? "danger" : "warning"}
      label="Open complaints"
      value={data?.open ?? 0}
      highlight={parts.length ? parts.join(" · ") : data ? "Nothing overdue" : null}
      highlightTone={parts.length ? "danger" : "neutral"}
      to={ROUTE_PATHS.COMPLAINTS}
      isLoading={isLoading}
      error={error}
    />
  );
}

export default OpenComplaintsKpiWidget;
