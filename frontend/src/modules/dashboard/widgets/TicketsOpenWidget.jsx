import { useState } from "react";
import { Link } from "react-router-dom";
import { App, Button, Statistic } from "antd";
import { RightOutlined, ToolOutlined } from "@ant-design/icons";
import { isVisitOverdue, timeAgo } from "../../complaint/utils/complaintTime";
import { usePermission } from "../../../hooks/usePermission";
import { assignComplaint, listComplaints } from "../../complaint/api/complaintApi";
import AssignComplaintModal from "../../complaint/components/AssignComplaintModal";
import { formatDate } from "../../../utils/date.utils";
import { ink, tones } from "../../../theme/tokens";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { useWidgetData } from "../utils/useWidgetData";
import WidgetCard from "./WidgetCard";

const SHOWN = 5;

function customerOf(complaint) {
  return complaint.customerName || complaint.companyName || complaint.contactName || "Customer";
}

/**
 * Customer complaints (2026-10-23; restyled 2026-12) — for whoever sees them
 * all (admin, or complaints.view_all / complaints.assign): how many are not
 * assigned yet, how many are past their visit date and still not resolved,
 * and those complaints themselves, oldest first, each with a one-click
 * Assign that opens the complaints module's own assign dialog and saves
 * through its own `assignComplaint` call. Derived client-side from the
 * complaints list.
 */
function TicketsOpenWidget() {
  const { message } = App.useApp();
  const canAssign = usePermission("complaints", "assign");
  const canView = usePermission("complaints", "view_all") || canAssign;
  const [assigning, setAssigning] = useState(null);
  const { data, isLoading, error, reload } = useWidgetData(canView, async () => (await listComplaints()).data.data || []);

  if (!canView) {
    return null;
  }

  const complaints = data || [];
  const byAge = (a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
  const notAssigned = complaints.filter((complaint) => complaint.status === "open").sort(byAge);
  const overdue = complaints.filter((complaint) => isVisitOverdue(complaint)).sort(byAge);
  const needsAction = [
    ...notAssigned.map((complaint) => ({ complaint, reason: "unassigned" })),
    ...overdue.map((complaint) => ({ complaint, reason: "overdue" })),
  ].slice(0, SHOWN);

  async function saveAssignment(body) {
    try {
      await assignComplaint(assigning._id, body);
      message.success("Assigned");
      setAssigning(null);
      reload({ quiet: true });
    } catch (assignError) {
      message.error(assignError.response?.data?.message || "Could not assign this complaint. Please try again.");
    }
  }

  const stats = [
    { key: "unassigned", title: "Not assigned", value: notAssigned.length },
    { key: "overdue", title: "Visit date passed", value: overdue.length },
  ];

  return (
    <WidgetCard
      title="Customer complaints"
      subtitle="Waiting on the office"
      icon={<ToolOutlined />}
      isLoading={isLoading}
      error={error}
      onRetry={reload}
      skeletonRows={5}
      isEmpty={false}
      extra={
        <Link to={ROUTE_PATHS.COMPLAINTS} className="inline-flex items-center gap-1 text-sm font-medium">
          View complaints <RightOutlined className="text-[10px]" />
        </Link>
      }
    >
      <div className="grid grid-cols-2 gap-2">
        {stats.map((stat) => (
          <div key={stat.key} className={`rounded-lg px-3 py-2 ${stat.value > 0 ? "bg-danger-bg" : "bg-ink-50"}`}>
            <Statistic
              title={<span className={`text-xs font-medium ${stat.value > 0 ? "text-danger-fg" : "text-ink-600"}`}>{stat.title}</span>}
              value={stat.value}
              valueStyle={{ fontSize: 20, fontWeight: 600, lineHeight: "28px", color: stat.value > 0 ? tones.danger.fg : ink[900] }}
            />
          </div>
        ))}
      </div>

      {needsAction.length === 0 ? (
        <p className="mb-0 mt-4 text-sm text-ink-600">Every complaint is assigned and on time.</p>
      ) : (
        <ul className="m-0 mt-3 list-none divide-y divide-ink-100 p-0" aria-label="Complaints that need action">
          {needsAction.map(({ complaint, reason }) => (
            <li key={`${reason}-${complaint._id}`} className="flex items-center justify-between gap-3 py-2.5" data-testid="dashboard-complaint-row">
              <div className="min-w-0">
                <Link to={`/complaints/${complaint._id}`} className="flex min-w-0 items-baseline gap-2 font-medium">
                  {complaint.number && <span className="shrink-0 text-xs text-ink-500 tabular-nums">{complaint.number}</span>}
                  <span className="truncate">{customerOf(complaint)}</span>
                </Link>
                <div className="truncate text-xs text-ink-500">
                  {reason === "overdue" ? (
                    <span className="font-medium text-danger-fg">
                      Visit was due {formatDate(complaint.visitDate)}
                      {complaint.assigneeName ? ` · ${complaint.assigneeName}` : ""}
                    </span>
                  ) : (
                    <>
                      <span className="font-medium text-danger-fg">Nobody assigned</span>
                      {complaint.createdAt ? ` · ${timeAgo(complaint.createdAt)}` : ""}
                    </>
                  )}
                </div>
              </div>
              {canAssign && (
                <Button
                  size="small"
                  type={reason === "unassigned" ? "primary" : "default"}
                  className="shrink-0"
                  onClick={() => setAssigning(complaint)}
                  aria-label={`${reason === "unassigned" ? "Assign" : "Reassign"} complaint ${complaint.number || customerOf(complaint)}`}
                >
                  {reason === "unassigned" ? "Assign" : "Reassign"}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {assigning && <AssignComplaintModal complaint={assigning} onCancel={() => setAssigning(null)} onAssign={saveAssignment} />}
    </WidgetCard>
  );
}

export default TicketsOpenWidget;
