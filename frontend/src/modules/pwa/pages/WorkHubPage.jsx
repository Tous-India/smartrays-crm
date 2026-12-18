import { CheckSquareOutlined, CustomerServiceOutlined, EnvironmentOutlined, ProjectOutlined, RiseOutlined, SafetyCertificateOutlined } from "@ant-design/icons";
import { Skeleton } from "antd";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { useAssignedWork } from "../../../hooks/useAssignedWork";
import { useNavItems } from "../../../layouts/NavItemsContext";
import { HubRow, HubSection, HubTitle } from "../HubList";

/** Work assigned to me, per kind — the rows shown only when the count is above 0. */
const ASSIGNED = [
  { kind: "complaints", label: "My complaints", to: ROUTE_PATHS.COMPLAINTS, icon: <CustomerServiceOutlined /> },
  { kind: "services", label: "My services", to: ROUTE_PATHS.SERVICES, icon: <CheckSquareOutlined /> },
  { kind: "visits", label: "My site visits", to: ROUTE_PATHS.VISITS, icon: <EnvironmentOutlined /> },
  { kind: "projects", label: "My projects", to: ROUTE_PATHS.PROJECTS, icon: <ProjectOutlined /> },
  { kind: "amc", label: "My AMC", to: ROUTE_PATHS.AMC, icon: <SafetyCertificateOutlined /> },
  { kind: "leads", label: "My leads", to: ROUTE_PATHS.LEADS, icon: <RiseOutlined /> },
];

// These have their own tab (Home, Leave, Me) on a phone.
const ELSEWHERE = new Set([ROUTE_PATHS.DASHBOARD, ROUTE_PATHS.LEAVE, ROUTE_PATHS.PROFILE, ROUTE_PATHS.APP_DOWNLOAD, ROUTE_PATHS.SETTINGS]);

/**
 * The Work tab (iPhone PWA, Step 2) — the Android app's Work hub: first what
 * is assigned to me, then every screen I may open, grouped like the sidebar
 * and decided by the same permission checks (MainLayout's nav items).
 */
export default function WorkHubPage() {
  const { flatItems } = useNavItems();
  const { counts, isLoading } = useAssignedWork();
  const mine = ASSIGNED.filter((row) => counts[row.kind] > 0);

  const groups = [];
  for (const item of flatItems.filter((i) => !ELSEWHERE.has(i.key))) {
    const name = item.group || "General";
    let group = groups.find((g) => g.name === name);
    if (!group) groups.push((group = { name, items: [] }));
    group.items.push(item);
  }

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4" data-testid="work-hub">
      <HubTitle sub="Your jobs and every screen you can open">Work</HubTitle>
      <HubSection title="Assigned to you" testId="work-assigned">
        {isLoading ? (
          <li className="px-4 py-3"><Skeleton active paragraph={{ rows: 1 }} title={false} /></li>
        ) : mine.length ? (
          mine.map((row) => <HubRow key={row.kind} icon={row.icon} label={row.label} to={row.to} count={counts[row.kind]} testId={`work-mine-${row.kind}`} />)
        ) : (
          <li className="px-4 py-3 text-sm text-ink-600" data-testid="work-nothing">Nothing assigned to you right now.</li>
        )}
      </HubSection>
      {groups.map((group) => (
        <HubSection key={group.name} title={group.name} testId={`work-group-${group.name.toLowerCase()}`}>
          {group.items.map((item) => (
            <HubRow key={item.key} icon={item.icon} label={item.label} to={item.to || item.key} badge={item.badgeCount} testId={`work-item-${item.key.replace(/\W+/g, "")}`} />
          ))}
        </HubSection>
      ))}
    </div>
  );
}
