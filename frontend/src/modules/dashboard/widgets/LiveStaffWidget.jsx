import { Suspense, lazy } from "react";
import { Link } from "react-router-dom";
import { Skeleton } from "antd";
import { AimOutlined, RightOutlined } from "@ant-design/icons";
import { usePermission } from "../../../hooks/usePermission";
import { fetchLiveStatus } from "../../location/api/locationApi";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { StatusDot } from "../../../components/ui/StatusTag";
import { ATTENTION, LIVE_BREAKDOWN, ON_SHIFT, countStatuses } from "../utils/liveStatus";
import { useWidgetData } from "../utils/useWidgetData";
import WidgetCard from "./WidgetCard";

const LiveStaffMapPreview = lazy(() => import("./LiveStaffMapPreview"));

const LIVE_MAP = `${ROUTE_PATHS.ATTENDANCE}?tab=live-map`;

function hasPosition(person) {
  return typeof person.coords?.lat === "number" && typeof person.coords?.lng === "number";
}

/**
 * Live staff (2026-10-23; restyled 2026-12) — on shift, need attention, not
 * checked in, the breakdown by live status, and a small map of where people
 * on a shift are now, from GET /location/live-status (the manager's team,
 * everyone for an admin — the server decides). The Live Map is one click away
 * (the link, or anywhere on the map). Gated on the same location grant as the
 * Live Map tab itself.
 */
function LiveStaffWidget() {
  const canViewTeam = usePermission("location", "view_team");
  const canViewAll = usePermission("location", "view_all");
  const canView = canViewTeam || canViewAll;
  const { data: people, isLoading, error, reload } = useWidgetData(canView, async () => (await fetchLiveStatus()).data.data.people || []);

  if (!canView) {
    return null;
  }

  const onShift = countStatuses(people, ON_SHIFT);
  const attention = countStatuses(people, ATTENTION);
  const tiles = [
    { key: "on_shift", title: "On shift", value: onShift },
    { key: "attention", title: "Need attention", value: attention, danger: attention > 0 },
    { key: "not_checked_in", title: "Not checked in", value: countStatuses(people, ["not_checked_in"]) },
  ];
  const placed = (people || []).filter((person) => ON_SHIFT.includes(person.status) && hasPosition(person));

  return (
    <WidgetCard
      title="Live staff"
      subtitle="Right now"
      icon={<AimOutlined />}
      isLoading={isLoading}
      error={error}
      onRetry={reload}
      skeletonRows={5}
      extra={
        <Link to={LIVE_MAP} aria-label="Open live map" className="inline-flex items-center gap-1 text-sm font-medium">
          Open live map <RightOutlined className="text-[10px]" />
        </Link>
      }
    >
      <div className="grid grid-cols-3 gap-2">
        {tiles.map((tile) => (
          <div
            key={tile.key}
            data-testid={`live-staff-${tile.key}`}
            className={`rounded-lg px-3 py-2 ${tile.danger ? "bg-danger-bg" : "bg-ink-50"}`}
          >
            <div className={`text-xl font-semibold leading-7 tabular-nums ${tile.danger ? "text-danger-fg" : "text-ink-900"}`}>{tile.value}</div>
            <div className="text-xs text-ink-600">{tile.title}</div>
          </div>
        ))}
      </div>

      <ul className="mb-0 mt-3 grid list-none grid-cols-2 gap-x-4 gap-y-1.5 p-0 text-sm" aria-label="Staff by live status">
        {LIVE_BREAKDOWN.map((entry) => (
          <li key={entry.key} className="flex items-center justify-between gap-2" data-testid={`live-staff-status-${entry.key}`}>
            <StatusDot domain="live" status={entry.key} label={entry.label} className="min-w-0 text-ink-700" />
            <span className="font-semibold tabular-nums text-ink-900">{countStatuses(people, [entry.key])}</span>
          </li>
        ))}
      </ul>

      {placed.length > 0 && (
        <div className="relative mt-4 overflow-hidden rounded-lg border border-ink-200" data-testid="live-staff-map">
          <Suspense fallback={<Skeleton.Node active className="!h-[200px] !w-full" />}>
            <LiveStaffMapPreview people={placed} />
          </Suspense>
          {/* The whole preview opens the Live Map; it is not a map to pan on
              the dashboard (and so never steals the page's scroll). Hidden
              from assistive tech: the header link above is the real control. */}
          <Link to={LIVE_MAP} aria-hidden="true" tabIndex={-1} className="absolute inset-0 z-[500]" />
        </div>
      )}
    </WidgetCard>
  );
}

export default LiveStaffWidget;
