import { useEffect, useMemo, useState } from "react";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import useSessionStore from "../../../store/sessionStore";
import { ROLES } from "../../../constants/roles.constants";
import SegmentedControl from "../../../components/SegmentedControl";
import ListState from "../../../components/ListState";
import TeamTodaySection from "../components/TeamTodaySection";
import TeamServicesSection from "../components/TeamServicesSection";
import TeamLeaveSection from "../components/TeamLeaveSection";
import TeamClaimsSection from "../components/TeamClaimsSection";
import { listTeamExpenses } from "../../expenses/api/expenseApi";
import TeamLiveSection from "../../live/components/TeamLiveSection";
import HrLinks from "../../hr/components/HrLinks";
import useLiveMeta from "../../live/hooks/useLiveMeta";
import { getTeamLiveStatus } from "../../live/api/liveApi";
import useTeamToday from "../hooks/useTeamToday";
import useServerData from "../../../hooks/useServerData";
import useUserDirectory from "../../../hooks/useUserDirectory";
import useMyPermissions, { can, canAny } from "../../../hooks/useMyPermissions";
import useIsOnline from "../../../hooks/useIsOnline";
import { listTeamLeaves } from "../api/teamApi";
import { listServices } from "../../services/api/serviceApi";
import { SERVICE_STATUS, sortByUrgency } from "../../services/services.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { t } from "../../../i18n";

/**
 * The manager's Team tab (app-plan.md §2): Today · Live · Services · Leave in
 * one screen, segmented. Which segments show is the server's answer
 * (`GET /users/me/permissions`): a segment whose grant the manager lacks is
 * not drawn, and a 403 that arrives anyway is shown as the server's words.
 * Every segment reads the web's own team-scoped endpoints.
 *
 * Live (2026-10-23, replaces the plain map): everyone's live status — counts,
 * status-coloured markers, problems first — refreshed every 45 s while open,
 * like the web Live Map. For an admin the server answers with everyone.
 */
const SEGMENTS = {
  TODAY: "today",
  LIVE: "live",
  SERVICES: "services",
  LEAVE: "leave",
  CLAIMS: "claims",
};

const VIEW_TEAM = ["view_team", "view_all"];
const LIVE_REFRESH_MS = 45000;

export function availableSegments(permissions) {
  const segments = [];

  if (canAny(permissions, "attendance", VIEW_TEAM)) {
    segments.push({ value: SEGMENTS.TODAY, label: t("Today") });
  }

  if (canAny(permissions, "location", VIEW_TEAM)) {
    segments.push({ value: SEGMENTS.LIVE, label: t("Live") });
  }

  if (can(permissions, "services", "view")) {
    segments.push({ value: SEGMENTS.SERVICES, label: t("Services") });
  }

  if (canAny(permissions, "leave", VIEW_TEAM)) {
    segments.push({ value: SEGMENTS.LEAVE, label: t("Leave") });
  }

  // Expenses (2026-12-07): the team's claims with their receipts, to decide.
  if (can(permissions, "expenses", "view_team")) {
    segments.push({ value: SEGMENTS.CLAIMS, label: t("Claims") });
  }

  return segments;
}

function TeamScreen({ navigation, route }) {
  const isOnline = useIsOnline();
  const isAdmin = useSessionStore((state) => state.user?.role) === ROLES.ADMIN;
  const { permissions, error: permissionsError } = useMyPermissions();
  const segments = useMemo(() => availableSegments(permissions), [permissions]);
  // Opened from Home's "today at a glance": { segment: "live", filter }.
  const opened = route?.params;
  const [segment, setSegment] = useState(opened?.segment ?? null);

  useEffect(() => {
    if (opened?.segment) setSegment(opened.segment);
  }, [opened]);
  const current = segment && segments.some((option) => option.value === segment) ? segment : segments[0]?.value;

  const team = useTeamToday();
  const services = useServerData(async () => sortByUrgency((await listServices(SERVICE_STATUS.TODO)).data.data), { initialData: null });
  const leaves = useServerData(async () => (await listTeamLeaves()).data.data, { initialData: null });
  const live = useServerData(async () => (await getTeamLiveStatus()).data.data, { initialData: null });
  const claims = useServerData(async () => (await listTeamExpenses()).data.data, { initialData: null });
  const liveMeta = useLiveMeta();
  // Quiet: the 45 s poll must never swap the list for an error box (2026-12-14).
  const { refetchQuietly: refetchLive } = live;

  useEffect(() => {
    if (current !== SEGMENTS.LIVE) return undefined;
    const timer = setInterval(refetchLive, LIVE_REFRESH_MS);
    return () => clearInterval(timer);
  }, [current, refetchLive]);
  const { nameById } = useUserDirectory();

  function refetchAll() {
    team.refetch();
    services.refetch();
    leaves.refetch();
    live.refetch();
    claims.refetch();
  }

  function openPerson(row) {
    navigation.navigate(SCREENS.TEAM_MEMBER_DAY, { employeeId: row.person._id, name: row.person.name });
  }

  const refreshing = team.isRefreshing || services.isRefreshing || leaves.isRefreshing || live.isRefreshing || claims.isRefreshing;

  return (
    <Screen onRefresh={refetchAll} refreshing={refreshing} testID="team-screen">
      {/* Opened from the Work tab (withBack) it sits above Work and has a back arrow; as a tab it has none. */}
      <ScreenHeader title={t("Team")} subtitle={isAdmin ? t("All staff") : t("Your direct reports")} onBack={route?.params?.withBack ? () => navigation.goBack() : undefined} />
      {/* 2026-12-11 (app parity B5): attendance, people, leave, payroll — by permission. */}
      {permissions ? <HrLinks permissions={permissions} onOpen={(screen) => navigation.navigate(screen)} /> : null}

      {permissions === null ? (
        <ListState isLoading={!permissionsError} error={permissionsError} testID="team-permissions" />
      ) : segments.length === 0 ? (
        <ListState isEmpty emptyText={t("You have no team permissions. Ask an admin.")} testID="team-permissions" />
      ) : (
        <>
          <SegmentedControl options={segments} value={current} onChange={setSegment} testID="team-segment" />

          {current === SEGMENTS.TODAY ? <TeamTodaySection team={team} onOpenPerson={openPerson} emptyText={isAdmin ? t("No staff yet.") : undefined} /> : null}
          {current === SEGMENTS.LIVE ? (
            <TeamLiveSection
              key={opened?.openedAt ?? "live"}
              live={live}
              meta={liveMeta}
              initialFilter={opened?.filter ?? null}
              onOpenPerson={(person) => navigation.navigate(SCREENS.PERSON_DAY, { person })}
            />
          ) : null}
          {current === SEGMENTS.SERVICES ? (
            <TeamServicesSection
              services={services}
              nameById={nameById}
              canCreate={can(permissions, "services", "create")}
              isOnline={isOnline}
              onAssign={() => navigation.navigate(SCREENS.SERVICE_FORM, {})}
              onOpenService={(service) => navigation.navigate(SCREENS.TEAM_SERVICE_DETAIL, { serviceId: service._id })}
            />
          ) : null}
          {current === SEGMENTS.LEAVE ? (
            <TeamLeaveSection
              leaves={leaves}
              nameById={nameById}
              canApprove={can(permissions, "leave", "approve")}
              canDecline={can(permissions, "leave", "decline")}
              isOnline={isOnline}
            />
          ) : null}
          {current === SEGMENTS.CLAIMS ? (
            <TeamClaimsSection claims={claims} canApprove={can(permissions, "expenses", "approve")} isOnline={isOnline} />
          ) : null}
        </>
      )}
    </Screen>
  );
}

export default TeamScreen;
