import { useCallback, useEffect, useState } from "react";
import { Linking } from "react-native";
import Config from "react-native-config";
import { useFocusEffect } from "@react-navigation/native";
import Screen from "../../../components/Screen";
import TodayShiftCard from "../../attendance/components/TodayShiftCard";
import MyStatusCard from "../../live/components/MyStatusCard";
import useRefetchOnSync from "../../../hooks/useRefetchOnSync";
import { staffCounts } from "../homeKpis.utils";
import HomeGreeting from "../components/HomeGreeting";
import PushOffBanner from "../../push/PushOffBanner";
import WhoIsOffCard from "../components/WhoIsOffCard";
import TodayList from "../components/TodayList";
import { openShortcut, visibleShortcuts } from "../components/WorkShortcuts";
import StatCard, { StatRow } from "../../../components/StatCard";
import SectionTitle from "../../../components/SectionTitle";
import QuickActionGrid from "../../../components/QuickAction";
import ListGroup from "../../../components/ListGroup";
import ListRow from "../../../components/ListRow";
import useLiveMeta from "../../live/hooks/useLiveMeta";
import { getMyLiveStatus, getTeamLiveStatus } from "../../live/api/liveApi";
import useMyAttendance from "../../attendance/hooks/useMyAttendance";
import useIsOnline from "../../../hooks/useIsOnline";
import useServerData from "../../../hooks/useServerData";
import useSessionStore from "../../../store/sessionStore";
import useMyPermissions, { can, canAny } from "../../../hooks/useMyPermissions";
import { listComplaints } from "../../complaints/api/complaintApi";
import { listServices } from "../../services/api/serviceApi";
import { getLeaveBalance } from "../../leave/api/leaveApi";
import { listNotifications } from "../../notifications/api/notificationApi";
import { SERVICE_STATUS, isOverdue, sortByUrgency } from "../../services/services.utils";
import { isActive, statusLabel } from "../../complaints/complaints.utils";
import { toneFor } from "../../../theme/tones";
import useTrackingLifecycle from "../../tracking/hooks/useTrackingLifecycle";
import { getDisclosureAnswer } from "../../tracking/tracking.service";
import { getOemGuidance } from "../../tracking/oem.utils";
import * as tracking from "../../tracking/trackingAdapter";
import { CAPTURE_MODES, SCREENS } from "../../../constants/screens.constants";
import { TRACKING_FLAGS } from "../../../constants/tracking.constants";
import { formatShortDate } from "../../../utils/date.utils";
import { t } from "../../../i18n";

/**
 * The signed-in landing screen — the shift card first (app-plan.md §1.1),
 * for employee and manager alike (a manager checks in too, §2), then the
 * services due. The card re-reads the server every time this screen regains
 * focus, which is how a check-in made on the capture screen shows up here
 * without the two screens sharing state.
 *
 * An admin (2026-12-10) does not check in and is not tracked: no shift card,
 * no "my status", the tracking engine kept stopped — and in their place a
 * big "Open Live Map" tile. Managers and employees are unchanged.
 *
 * 2026-12-11 (redesign B1): the web dashboard's KPI tiles under the first
 * card (HomeKpis — money, new leads, open complaints, staff checked in, by
 * permission; a tap opens the screen). The bell moved to the logo header
 * every tab shares (TabHeader). The admin also gets "Open in CRM" under the
 * live map tile — the web's live map, for the bigger screen.
 *
 * 2026-12-12 (app redesign v2, owner's spec) — the same Home as every role:
 *   greeting ("Good afternoon, Neha", date · role)
 *   a slim alert when the shift needs something, then the shift card (the
 *     admin, who does not check in, gets the live map rows instead)
 *   three small stat cards — open work, leave balance (staff in, for the
 *     admin), messages; a tap opens the list
 *   quick actions — a white card, 4 columns of small navy icons
 *   today — my services and complaints as rows with a status chip.
 * The data, the check-in flow, tracking and OEM guidance are unchanged.
 */
export function webLiveMapUrl() {
  return Config.WEB_APP_URL ? `${Config.WEB_APP_URL.replace(/\/+$/, "")}/attendance?tab=live-map` : null;
}

/** The quick actions' order on the office Home (the first 7; then "All work"). */
const OFFICE_ACTIONS = ["services", "complaints", "team", "leads", "customers", "payments", "leave", "attendance", "expenses", "amc", "visits", "projects", "money", "payroll", "reports"];
const ACTION_COUNT = 8;

function HomeScreen({ navigation }) {
  const user = useSessionStore((state) => state.user);
  const isOnline = useIsOnline();
  const isAdmin = user?.role === "admin";
  const attendance = useMyAttendance();
  const { refetch, openRecord, hasLoaded } = attendance;
  const { trackingState } = useTrackingLifecycle({ openRecord, isOnline, attendanceLoaded: hasLoaded, enabled: !isAdmin });
  // "My" services: the ones assigned to me (the team's are under Work → Team).
  const servicesDue = useServerData(
    async () => (await listServices(SERVICE_STATUS.TODO)).data.data.filter((service) => String(service.assignedToId) === String(user?._id)),
    { initialData: [], deps: [user?._id] }
  );

  // Customer complaints (2026-10-23): for an assigner, the ones not assigned
  // yet; for anyone else, their own (the server sends only those).
  const { permissions } = useMyPermissions();
  const isComplaintAssigner = can(permissions, "complaints", "assign") || can(permissions, "complaints", "view_all");
  const myComplaints = useServerData(async () => (await listComplaints()).data.data, { initialData: [], deps: [user?._id] });
  const complaintsShown = (myComplaints.data || []).filter((row) => (isComplaintAssigner ? row.status === "open" : isActive(row)));

  // My own live status, with a fix-it button when something is wrong — only while on a shift.
  const myStatus = useServerData(async () => (await getMyLiveStatus()).data.data, { deps: [user?._id, openRecord?._id] });
  const liveMeta = useLiveMeta();
  const { refetch: refetchMyStatus } = myStatus;
  useRefetchOnSync(trackingState.queuedCount, refetchMyStatus);

  // The team today: for whoever may see the team's locations.
  const seesTeam = canAny(permissions, "location", ["view_team", "view_all"]);
  const teamLive = useServerData(async () => (seesTeam ? (await getTeamLiveStatus()).data.data : null), { deps: [user?._id, seesTeam] });
  const staff = teamLive.data ? staffCounts(teamLive.data.people) : null;

  // The small numbers: leave left this month, unread messages.
  const balance = useServerData(async () => (isAdmin ? null : (await getLeaveBalance()).data.data), { deps: [user?._id, isAdmin] });
  const notifications = useServerData(async () => (await listNotifications()).data.data, { initialData: [], deps: [user?._id] });
  const unread = (notifications.data || []).filter((row) => !row.isRead).length;

  // Only the shift: useServerData reloads the others on focus itself.
  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  function openLive(filter) {
    navigation.navigate(SCREENS.SERVICES_TAB, { screen: SCREENS.TEAM, params: { segment: "live", filter, openedAt: Date.now() }, initial: false });
  }

  const [whoIsOffKey, setWhoIsOffKey] = useState(0);

  function refreshAll() {
    setWhoIsOffKey((key) => key + 1);
    refetch();
    servicesDue.refetch();
    myComplaints.refetch();
    myStatus.refetch();
    teamLive.refetch();
    balance.refetch();
    notifications.refetch();
  }

  const liveMapUrl = isAdmin ? webLiveMapUrl() : null;
  const openServices = () => navigation.navigate(SCREENS.SERVICES_TAB, { screen: SCREENS.SERVICES, initial: false });
  const openComplaints = () => navigation.navigate(SCREENS.SERVICES_TAB, { screen: SCREENS.COMPLAINTS, initial: false });
  const openWork = () => navigation.navigate(SCREENS.SERVICES_TAB, { screen: SCREENS.WORK_HUB });
  const openMessages = () => navigation.navigate(SCREENS.MESSAGES_TAB);

  // The prominent disclosure (app-plan.md §4.1) comes before the first
  // check-in, once; after that the check-in goes straight to the camera.
  async function handleCheckIn() {
    const disclosure = await getDisclosureAnswer();

    if (!disclosure) {
      navigation.navigate(SCREENS.TRACKING_DISCLOSURE);
      return;
    }

    navigation.navigate(SCREENS.CAPTURE, { mode: CAPTURE_MODES.CHECK_IN });
  }

  // OEM guidance (app-plan.md §1.4): once, after the first successful check-in
  // on a phone whose battery manager is known to kill background services.
  useEffect(() => {
    if (isAdmin || !openRecord || !getOemGuidance()) {
      return;
    }

    tracking.getFlag(TRACKING_FLAGS.BATTERY_GUIDANCE).then((flag) => {
      if (!flag) {
        navigation.navigate(SCREENS.BATTERY_GUIDANCE);
      }
    });
  }, [isAdmin, openRecord, navigation]);

  // Quick actions: the work screens this person may open, by the web's permissions.
  const allowed = visibleShortcuts(permissions);
  const ordered = OFFICE_ACTIONS.map((key) => allowed.find((shortcut) => shortcut.key === key)).filter(Boolean);
  const fits = ordered.length <= ACTION_COUNT ? ordered : ordered.slice(0, ACTION_COUNT - 1);
  const actions = fits.map((shortcut) => ({
    key: shortcut.key,
    icon: shortcut.icon,
    label: t(shortcut.label),
    onPress: () => openShortcut(navigation.navigate, shortcut),
    testID: `home-shortcut-${shortcut.key}`,
  }));
  if (fits.length < ordered.length) {
    actions.push({ key: "all", icon: "grid-outline", label: t("All work"), onPress: openWork, testID: "home-shortcut-all" });
  }

  // Today: my services (most urgent first), then complaints.
  const todayRows = [
    ...sortByUrgency(servicesDue.data || []).map((service) => ({
      key: `service-${service._id}`,
      icon: "list-outline",
      title: service.title,
      subtitle: service.dueDate ? t("Due {date}", { date: formatShortDate(service.dueDate) }) : t("no date"),
      chip: isOverdue(service) ? { label: t("Overdue"), tone: "danger" } : { label: t("To do"), tone: "info" },
      onPress: () => navigation.navigate(SCREENS.SERVICES_TAB, { screen: SCREENS.SERVICE_DETAIL, params: { serviceId: service._id }, initial: false }),
      testID: `services-due-row-${service._id}`,
    })),
    ...complaintsShown.map((row) => ({
      key: `complaint-${row._id}`,
      icon: "alert-circle-outline",
      title: row.customerName || row.companyName || row.contactName || t("Customer"),
      subtitle: [t("Complaint"), row.number].filter(Boolean).join(" · "),
      chip: { label: statusLabel(row.status), tone: toneFor("complaint", row.status) },
      onPress: () => navigation.navigate(SCREENS.SERVICES_TAB, { screen: SCREENS.COMPLAINT_DETAIL, params: { ticketId: row._id }, initial: false }),
      testID: `complaints-row-${row._id}`,
    })),
  ];

  return (
    <Screen onRefresh={refreshAll} refreshing={servicesDue.isRefreshing} testID="home-screen">
      <HomeGreeting user={user} />
      <PushOffBanner />

      {isAdmin ? (
        <ListGroup testID="home-live-map">
          <ListRow icon="map-outline" title={t("Live map")} subtitle={t("Where your staff are right now")} onPress={() => openLive(null)} testID="home-live-map-tile" />
          {liveMapUrl ? (
            <ListRow icon="open-outline" title={t("Open in CRM")} subtitle={t("The live map on the web")} onPress={() => Linking.openURL(liveMapUrl)} testID="home-live-map-web" />
          ) : null}
        </ListGroup>
      ) : (
        <TodayShiftCard
          openRecord={attendance.openRecord}
          todayRecord={attendance.todayRecord}
          isLoading={attendance.isLoading}
          error={attendance.error}
          isOnline={isOnline}
          onCheckIn={handleCheckIn}
          onCheckOut={() => navigation.navigate(SCREENS.CAPTURE, { mode: CAPTURE_MODES.CHECK_OUT })}
          trackingState={trackingState}
          onFixTracking={() => navigation.navigate(SCREENS.TRACKING_DISCLOSURE, openRecord ? { afterwards: "back" } : undefined)}
        />
      )}

      {openRecord && !isAdmin ? (
        <MyStatusCard status={myStatus.data} meta={liveMeta} onCheckTracking={() => navigation.navigate(SCREENS.TRACKING_DISCLOSURE, { afterwards: "back" })} />
      ) : null}

      <StatRow testID="home-stats">
        <StatCard
          label={t("Open work")}
          value={String((servicesDue.data || []).length + complaintsShown.length)}
          isLoading={servicesDue.isLoading || myComplaints.isLoading}
          error={servicesDue.error}
          onPress={openWork}
          testID="stat-open-work"
        />
        {isAdmin ? (
          <StatCard
            label={t("Staff in")}
            value={staff ? `${staff.checkedIn} / ${staff.total}` : "—"}
            isLoading={seesTeam && teamLive.isLoading}
            error={teamLive.error}
            onPress={() => openLive(null)}
            testID="kpi-staff-checked-in"
          />
        ) : (
          <StatCard
            label={t("Leave balance")}
            value={balance.data ? String(balance.data.paidLeaveRemaining ?? 0) : "—"}
            isLoading={balance.isLoading}
            error={balance.error}
            onPress={() => navigation.navigate(SCREENS.LEAVE_TAB)}
            testID="stat-leave-balance"
          />
        )}
        <StatCard label={t("Messages")} value={String(unread)} isLoading={notifications.isLoading} onPress={openMessages} testID="stat-messages" />
      </StatRow>

      <WhoIsOffCard refreshKey={whoIsOffKey} />

      {actions.length ? (
        <>
          <SectionTitle title={t("Quick actions")} />
          <QuickActionGrid actions={actions} testID="home-shortcuts" />
        </>
      ) : null}

      {seesTeam && staff && !isAdmin ? (
        <ListGroup title={t("Team")} testID="home-team">
          <ListRow
            icon="people-outline"
            title={t("{in} of {total} checked in", { in: staff.checkedIn, total: staff.total })}
            subtitle={staff.attention > 0 ? t("{count} need attention", { count: staff.attention }) : t("Tap to see who is where")}
            onPress={() => openLive(null)}
            testID="kpi-staff-checked-in"
          />
        </ListGroup>
      ) : null}

      <TodayList
        rows={todayRows}
        isLoading={servicesDue.isLoading || myComplaints.isLoading}
        emptyText={isComplaintAssigner ? t("Nothing assigned to you, and every complaint is assigned.") : t("Nothing assigned to you right now.")}
        onViewAll={complaintsShown.length && !servicesDue.data?.length ? openComplaints : openServices}
      />
    </Screen>
  );
}

export default HomeScreen;
