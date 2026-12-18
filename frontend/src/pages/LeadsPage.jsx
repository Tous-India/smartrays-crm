import { Result } from "antd";
import LeadsListPage from "../modules/lead/components/LeadsListPage";
import { usePermission } from "../hooks/usePermission";
import { useAssignedWork } from "../hooks/useAssignedWork";

/**
 * Checks leads.view BEFORE the list mounts (2026-12-07): someone without it
 * (an employee typing the address) got an empty table and a refused API
 * call. Now they get the same "Not authorized" page as Customers, Payments
 * and Services. Shared with the board view (LeadsBoardPage).
 */
export function LeadsView({ view }) {
  // A lead's owner sees their own leads without leads.view (18 Dec 2026).
  const assigned = useAssignedWork();
  const canView = usePermission("leads", "view") || assigned.counts.leads > 0;

  if (!canView) {
    if (assigned.isLoading) return null;
    return <Result status="403" title="Not authorized" subTitle="You do not have permission to view leads." />;
  }

  return <LeadsListPage view={view} />;
}

function LeadsPage() {
  return <LeadsView view="table" />;
}

export default LeadsPage;
