import { useMemo } from "react";
import { Link } from "react-router-dom";
import dayjs from "dayjs";
import { CheckSquareOutlined, RightOutlined } from "@ant-design/icons";
import WidgetCard from "./WidgetCard";
import { StatusTag } from "../../../components/ui/StatusTag";
import { usePermission } from "../../../hooks/usePermission";
import useUserDirectory from "../../../hooks/useUserDirectory";
import useSessionStore from "../../../store/sessionStore";
import { listServices } from "../../service/api/serviceApi";
import { sortByUrgency, isOverdue } from "../../service/serviceUrgency";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { useWidgetData } from "../utils/useWidgetData";

const SHOWN = 5;

/**
 * Services (§7.72; owner's dashboard brief 2026-12-10) — the five most urgent
 * open items, each with who has it and when it is due, and a link to the
 * full Services page. Gated on `services.view`.
 *
 * Scope is the SERVER's: `GET /services?status=todo` returns a manager's
 * team and their own items, and everyone's for an admin. The widget adds no
 * scoping — the same component serves both roles unchanged, and only the
 * title says which scope it is showing. The viewer's own items say "You".
 */
function TeamServicesWidget() {
  const canView = usePermission("services", "view");
  const currentUser = useSessionStore((state) => state.user);
  const { users } = useUserDirectory();
  const { data, isLoading, error, reload } = useWidgetData(canView, async () => (await listServices({ status: "todo" })).data.data || []);

  const nameById = useMemo(() => new Map(users.map((user) => [user._id, user.name])), [users]);
  const services = useMemo(() => sortByUrgency(data || []), [data]);

  if (!canView) {
    return null;
  }

  const overdueCount = services.filter((service) => isOverdue(service)).length;
  const title = currentUser?.role === "admin" ? "All services" : "Team services";
  const ready = !isLoading && !error;

  return (
    <WidgetCard
      title={title}
      subtitle={ready ? `${services.length} open${overdueCount > 0 ? ` · ${overdueCount} overdue` : ""}` : undefined}
      icon={<CheckSquareOutlined />}
      isLoading={isLoading}
      error={error}
      onRetry={reload}
      skeletonRows={5}
      isEmpty={ready && services.length === 0}
      emptyDescription="No open services"
      extra={
        <Link to={ROUTE_PATHS.SERVICES} className="inline-flex items-center gap-1 text-sm font-medium">
          All services <RightOutlined className="text-[10px]" />
        </Link>
      }
    >
      <ul className="m-0 list-none divide-y divide-ink-100 p-0" aria-label="Most urgent open services">
        {services.slice(0, SHOWN).map((service) => {
          const overdue = isOverdue(service);
          const assignee = service.assignedToId === currentUser?._id ? "You" : nameById.get(service.assignedToId) || "Not assigned";

          return (
            <li key={service._id} className="flex items-center justify-between gap-3 py-2.5" data-testid="dashboard-service-row">
              <div className="min-w-0">
                <div className="truncate font-medium text-ink-900">{service.title}</div>
                <div className="truncate text-xs text-ink-600">
                  {assignee}
                  {service.dueDate && !overdue ? ` · due ${dayjs(service.dueDate).format("DD MMM")}` : ""}
                </div>
              </div>
              {overdue && (
                <StatusTag domain="followUp" status="overdue" className="!m-0 shrink-0">
                  Overdue {dayjs(service.dueDate).format("DD MMM")}
                </StatusTag>
              )}
            </li>
          );
        })}
      </ul>
      {services.length > SHOWN && <div className="mt-1 text-xs text-ink-600">and {services.length - SHOWN} more</div>}
    </WidgetCard>
  );
}

export default TeamServicesWidget;
