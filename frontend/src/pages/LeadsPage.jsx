import { Result } from "antd";
import LeadsListPage from "../modules/lead/components/LeadsListPage";
import { usePermission } from "../hooks/usePermission";

/**
 * Checks leads.view BEFORE the list mounts (2026-12-07): someone without it
 * (an employee typing the address) got an empty table and a refused API
 * call. Now they get the same "Not authorized" page as Customers, Payments
 * and Services. Shared with the board view (LeadsBoardPage).
 */
export function LeadsView({ view }) {
  const canView = usePermission("leads", "view");

  if (!canView) {
    return <Result status="403" title="Not authorized" subTitle="You do not have permission to view leads." />;
  }

  return <LeadsListPage view={view} />;
}

function LeadsPage() {
  return <LeadsView view="table" />;
}

export default LeadsPage;
