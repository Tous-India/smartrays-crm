import { Link } from "react-router-dom";
import { RightOutlined, UserDeleteOutlined } from "@ant-design/icons";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { rangeLabel, todayLabel, useWhoIsOff } from "../../leave/whoIsOff.utils";
import { WhoIsOffRow } from "../../leave/components/WhoIsOffList";
import WidgetCard from "./WidgetCard";

/**
 * "On leave today" (client request, 21 Dec 2026): everyone sees who is off,
 * with "This week" under it. Approved leave only; no reasons (the endpoint
 * never sends them). Hidden when nobody is off today or this week — and on
 * an error, since it is a convenience card.
 */
function WhoIsOffWidget() {
  const { isLoading, error, today, later, todayKey } = useWhoIsOff(7);
  if (isLoading || error || (!today.length && !later.length)) return null;

  return (
    <WidgetCard
      title="On leave today"
      icon={<UserDeleteOutlined />}
      data-testid="who-is-off-card"
      extra={
        <Link to={ROUTE_PATHS.WHO_IS_OFF} className="inline-flex items-center gap-1 text-sm font-medium" data-testid="who-is-off-see-all">
          See all <RightOutlined className="text-[10px]" />
        </Link>
      }
    >
      {today.length ? (
        <ul className="m-0 list-none divide-y divide-ink-100 p-0" data-testid="who-is-off-today">
          {today.map((p) => (
            <WhoIsOffRow key={`${p.userId}-${p.from}`} person={p} label={todayLabel(p, todayKey)} />
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-ink-600" data-testid="who-is-off-nobody-today">Everyone is in today.</p>
      )}
      {later.length > 0 && (
        <div className="mt-3 border-t border-ink-100 pt-3" data-testid="who-is-off-week">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">This week</div>
          <ul className="m-0 list-none divide-y divide-ink-100 p-0">
            {later.map((p) => (
              <WhoIsOffRow key={`${p.userId}-${p.from}`} person={p} label={rangeLabel(p)} testId="who-is-off-week-row" />
            ))}
          </ul>
        </div>
      )}
    </WidgetCard>
  );
}

export default WhoIsOffWidget;
