import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FireFilled, FireOutlined, RightOutlined } from "@ant-design/icons";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { tones } from "../../../theme/tokens";
import { usePermission } from "../../../hooks/usePermission";
import { listLeads } from "../../lead/api/leadApi";
import WidgetCard from "./WidgetCard";

/**
 * Hot leads — `GET /leads` has no server-side `isHot` filter (only
 * search/followUp/status/owner, see `lead.service.js#listLeads`), so this
 * fetches the same scoped, unfiltered list every other Leads widget does and
 * filters client-side — the same precedent Team Attendance already set for
 * a filter the backend doesn't expose (`TeamAttendanceView`'s employee
 * selector).
 */
function LeadsHotWidget() {
  const canView = usePermission("leads", "view");
  const [hotLeads, setHotLeads] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!canView) {
      return undefined;
    }

    let cancelled = false;
    setIsLoading(true);
    setError(null);

    listLeads({})
      .then((response) => {
        if (!cancelled) {
          setHotLeads(response.data.data.filter((lead) => lead.isHot));
        }
      })
      .catch((fetchError) => {
        if (!cancelled) {
          setError(fetchError);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [canView]);

  if (!canView) {
    return null;
  }

  return (
    <WidgetCard
      title="Hot leads"
      subtitle={!isLoading && !error ? `${hotLeads.length} marked hot` : undefined}
      icon={<FireOutlined />}
      isLoading={isLoading}
      error={error}
      isEmpty={!isLoading && !error && hotLeads.length === 0}
      emptyDescription="No hot leads right now"
      extra={
        <Link to={ROUTE_PATHS.LEADS} className="inline-flex items-center gap-1 text-sm font-medium">
          Leads <RightOutlined className="text-[10px]" />
        </Link>
      }
    >
      <ul className="m-0 list-none divide-y divide-ink-100 p-0">
        {hotLeads.slice(0, 5).map((lead) => (
          <li key={lead._id} className="flex min-w-0 items-center gap-2 py-2.5">
            <FireFilled className="shrink-0" style={{ color: tones.orange.solid }} title="Hot lead" />
            <Link to={`/leads/${lead._id}`} className="truncate font-medium">
              {lead.name}
            </Link>
          </li>
        ))}
      </ul>
    </WidgetCard>
  );
}

export default LeadsHotWidget;
