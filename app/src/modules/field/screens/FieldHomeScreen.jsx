import { useCallback, useState } from "react";
import { Linking } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Screen from "../../../components/Screen";
import HomeGreeting from "../../home/components/HomeGreeting";
import PushOffBanner from "../../push/PushOffBanner";
import WhoIsOffCard from "../../home/components/WhoIsOffCard";
import TodayList from "../../home/components/TodayList";
import TodayShiftCard from "../../attendance/components/TodayShiftCard";
import StatCard, { StatRow } from "../../../components/StatCard";
import QuickActionGrid from "../../../components/QuickAction";
import SectionTitle from "../../../components/SectionTitle";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import useMyAttendance from "../../attendance/hooks/useMyAttendance";
import useIsOnline from "../../../hooks/useIsOnline";
import useServerData from "../../../hooks/useServerData";
import useSessionStore from "../../../store/sessionStore";
import useTrackingLifecycle from "../../tracking/hooks/useTrackingLifecycle";
import { PAUSE_REASONS, getDisclosureAnswer } from "../../tracking/tracking.service";
import { listNotifications } from "../../notifications/api/notificationApi";
import { getLeaveBalance } from "../../leave/api/leaveApi";
import { canAddComplaint } from "../../complaints/complaints.utils";
import { fieldWorkExtras } from "../../../navigation/tabs.config";
import { JOB_KINDS, loadMyJobs } from "../field.utils";
import { jobChip } from "../components/JobCard";
import { ROLES } from "../../../constants/roles.constants";
import { CAPTURE_MODES, SCREENS } from "../../../constants/screens.constants";
import { openShortcut } from "../../home/components/WorkShortcuts";
import { t } from "../../../i18n";

/**
 * Home for field staff, sales associates and the accountant (2026-12-12,
 * app redesign v2, owner's spec — the big coloured tiles are gone). The same
 * Home as the office app:
 *
 *   greeting ("Good afternoon, Deepak", date · role)
 *   a slim alert when the shift needs something, then the shift card — the
 *     only big button (Check in / Check out)
 *   three small stat cards — open work, leave balance, messages
 *   quick actions — a white card, 4 columns of small navy icons, per role
 *   today — my jobs as rows with a status chip, "View all"
 *
 * Nothing about the shift changed: the same check-in (the tracking notice
 * first, once), check-out, and tracking lifecycle; the same server reads.
 */
const JOB_ICONS = { [JOB_KINDS.COMPLAINT]: "construct-outline", [JOB_KINDS.VISIT]: "home-outline", [JOB_KINDS.SERVICE]: "list-outline" };

/**
 * The quick actions for this person, at most eight: the role's own work
 * first (a sales associate's leads, an accountant's money), then the
 * personal ones. Each only when the server's permissions allow it.
 */
export function fieldQuickActions({ role, permissions, user, go, unread }) {
  const known = permissions !== null;
  const roleActions = fieldWorkExtras(role, permissions).map((shortcut) => ({
    key: shortcut.key,
    icon: shortcut.icon,
    label: t(shortcut.label),
    onPress: () => openShortcut(go, shortcut),
    testID: `home-shortcut-${shortcut.key}`,
  }));

  const list = [
    { key: "work", icon: "briefcase-outline", label: t("My work"), onPress: () => go(SCREENS.FIELD_WORK_TAB), testID: "tile-my-work" },
    ...(role === ROLES.SALES_ASSOCIATE && can(permissions, "leads", "create") ? [{ key: "add-lead", icon: "person-add-outline", label: t("Add lead"), onPress: () => go(SCREENS.ADD_LEAD), testID: "home-action-add-lead" }] : []),
    ...roleActions,
    { key: "leave", icon: "calendar-outline", label: t("Leave"), onPress: () => go(SCREENS.FIELD_LEAVE_TAB), testID: "tile-leave" },
    known && can(permissions, "expenses", "create") && { key: "claim", icon: "receipt-outline", label: t("New claim"), onPress: () => go(SCREENS.QUICK_CLAIM), testID: "home-action-claim" },
    (!known || can(permissions, "payroll", "view")) && { key: "payslips", icon: "document-text-outline", label: t("Payslips"), onPress: () => go(SCREENS.PAYSLIPS), testID: "home-action-payslips" },
    known && { key: "complaints", icon: "alert-circle-outline", label: t("Complaints"), onPress: () => go(SCREENS.COMPLAINTS), testID: "home-action-complaints" },
    can(permissions, "services", "view") && { key: "services", icon: "list-outline", label: t("Services"), onPress: () => go(SCREENS.SERVICES), testID: "home-action-services" },
    canAddComplaint(user) && { key: "complaint", icon: "add-circle-outline", label: t("New complaint"), onPress: () => go(SCREENS.NEW_COMPLAINT), testID: "home-action-complaint" },
    { key: "hours", icon: "time-outline", label: t("My hours"), onPress: () => go(SCREENS.ATTENDANCE_HISTORY), testID: "home-action-hours" },
    { key: "team", icon: "people-outline", label: t("Team"), onPress: () => go(SCREENS.MY_TEAM), testID: "home-action-team" },
    { key: "messages", icon: "chatbubbles-outline", label: t("Messages"), badge: unread, onPress: () => go(SCREENS.FIELD_MESSAGES_TAB), testID: "home-action-messages" },
  ].filter(Boolean);

  return list.slice(0, 8);
}

function FieldHomeScreen({ navigation }) {
  const user = useSessionStore((state) => state.user);
  const isOnline = useIsOnline();
  const attendance = useMyAttendance();
  const { refetch, openRecord, todayRecord, isLoading, hasLoaded } = attendance;
  const { trackingState } = useTrackingLifecycle({ openRecord, isOnline, attendanceLoaded: hasLoaded });
  const { permissions } = useMyPermissions();
  const jobs = useServerData(() => loadMyJobs(user?._id, permissions), { initialData: [], deps: [user?._id] });
  const notifications = useServerData(async () => (await listNotifications()).data.data, { initialData: [], deps: [user?._id] });
  const balance = useServerData(async () => (await getLeaveBalance()).data.data, { deps: [user?._id] });
  const unread = notifications.data.filter((notification) => !notification.isRead).length;
  const { refetch: refetchJobs } = jobs;
  const { refetch: refetchNotifications } = notifications;
  const { refetch: refetchBalance } = balance;

  // Only the shift: useServerData reloads the other three on focus itself.
  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  async function handleCheckIn() {
    // Google Play's disclosure comes before the first check-in, once (first-time
    // setup normally answers it already).
    if (!(await getDisclosureAnswer())) {
      navigation.navigate(SCREENS.TRACKING_DISCLOSURE);
      return;
    }
    navigation.navigate(SCREENS.CAPTURE, { mode: CAPTURE_MODES.CHECK_IN });
  }

  function fixTracking() {
    if (trackingState.reason === PAUSE_REASONS.LOCATION_OFF) {
      Linking.sendIntent("android.settings.LOCATION_SOURCE_SETTINGS").catch(() => Linking.openSettings());
    } else {
      navigation.navigate(SCREENS.TRACKING_DISCLOSURE, { afterwards: "back" });
    }
  }

  const [whoIsOffKey, setWhoIsOffKey] = useState(0);

  function refreshAll() {
    setWhoIsOffKey((key) => key + 1);
    refetch();
    refetchJobs();
    refetchNotifications();
    refetchBalance();
  }

  const go = (screen, params) => navigation.navigate(screen, params);
  const openWork = () => go(SCREENS.FIELD_WORK_TAB);
  const actions = fieldQuickActions({ role: user?.role, permissions, user, go, unread });
  const todayRows = jobs.data.map((job) => ({
    key: job.key,
    icon: JOB_ICONS[job.kind] || "list-outline",
    title: job.title,
    subtitle: job.detail,
    chip: jobChip(job),
    onPress: () => go(SCREENS.FIELD_JOB, { jobKey: job.key }),
    testID: `home-job-${job.key}`,
  }));

  return (
    <Screen onRefresh={refreshAll} refreshing={jobs.isRefreshing} testID="field-home-screen">
      <HomeGreeting user={user} />
      <PushOffBanner />

      <TodayShiftCard
        openRecord={openRecord}
        todayRecord={todayRecord}
        isLoading={isLoading}
        error={attendance.error}
        isOnline={isOnline}
        onCheckIn={handleCheckIn}
        onCheckOut={() => navigation.navigate(SCREENS.CAPTURE, { mode: CAPTURE_MODES.CHECK_OUT })}
        trackingState={trackingState}
        onFixTracking={fixTracking}
      />

      <WhoIsOffCard refreshKey={whoIsOffKey} />

      <StatRow testID="field-home-stats">
        <StatCard label={t("Open work")} value={String(jobs.data.length)} isLoading={jobs.isLoading} error={jobs.error} onPress={openWork} testID="stat-open-work" />
        <StatCard
          label={t("Leave balance")}
          value={balance.data ? String(balance.data.paidLeaveRemaining ?? 0) : "—"}
          isLoading={balance.isLoading}
          error={balance.error}
          onPress={() => go(SCREENS.FIELD_LEAVE_TAB)}
          testID="stat-leave-balance"
        />
        <StatCard label={t("Messages")} value={String(unread)} isLoading={notifications.isLoading} onPress={() => go(SCREENS.FIELD_MESSAGES_TAB)} testID="stat-messages" />
      </StatRow>

      <SectionTitle title={t("Quick actions")} />
      <QuickActionGrid actions={actions} testID="field-home-actions" />

      <TodayList rows={todayRows} isLoading={jobs.isLoading} emptyText={t("No work right now")} onViewAll={openWork} testID="field-home-today" />
    </Screen>
  );
}

export default FieldHomeScreen;
