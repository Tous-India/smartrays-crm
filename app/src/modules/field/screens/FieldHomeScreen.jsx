import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@react-native-vector-icons/ionicons";
import BigTile from "../components/BigTile";
import HomeKpis from "../../home/components/HomeKpis";
import useScreenEdges from "../../../components/useScreenEdges";
import useMyPermissions from "../../../hooks/useMyPermissions";
import useMyAttendance from "../../attendance/hooks/useMyAttendance";
import useIsOnline from "../../../hooks/useIsOnline";
import useServerData from "../../../hooks/useServerData";
import useSessionStore from "../../../store/sessionStore";
import useTrackingLifecycle from "../../tracking/hooks/useTrackingLifecycle";
import { PAUSE_REASONS, TRACKING_STATUS, getDisclosureAnswer } from "../../tracking/tracking.service";
import { listNotifications } from "../../notifications/api/notificationApi";
import { loadMyJobs } from "../field.utils";
import { CAPTURE_MODES, SCREENS } from "../../../constants/screens.constants";
import { t } from "../../../i18n";
import { formatTime } from "../../../utils/date.utils";
import { colors, spacing } from "../../../theme";

/**
 * The field staff's whole app on one screen (2026-12-08, owner's tap-only
 * brief): four big coloured tiles and a status strip — nothing else.
 *
 *   GREEN  hand / fingerprint  Check In  (RED "Check Out" while checked in)
 *   BLUE   clipboard           My Work   (complaints, visits, services)
 *   ORANGE calendar            Leave
 *   GREY   person              Me        (expenses, hours, payslips, setup)
 *
 * The strip says today's state with a picture: a green tick and the hours
 * while checked in, a clock before, a double tick once the day is done — and
 * turns red with "tap to fix" when the phone stops the shift's tracking
 * (location off, permission taken away).
 *
 * Tracking starts and stops here exactly as on the manager's Home
 * (useTrackingLifecycle), so nothing about the shift rules changes.
 *
 * 2026-12-11 (redesign B1): this is the first tab of the field app's tab
 * bar (EmployeeNavigator FieldTabs), under the logo header with the bell.
 * Between the strip and the tiles, the web dashboard's KPI tiles the person
 * may see (a sales associate's new leads, an accountant's money in / out);
 * none for most field staff, whose tiles stay as big as before.
 */
function hoursAndMinutes(fromIso, toIso) {
  const ms = Math.max(0, new Date(toIso || Date.now()).getTime() - new Date(fromIso).getTime());
  const minutes = Math.floor(ms / 60000);

  return t("{h} h {m} min", { h: Math.floor(minutes / 60), m: minutes % 60 });
}

function FieldHomeScreen({ navigation }) {
  const user = useSessionStore((state) => state.user);
  const isOnline = useIsOnline();
  const attendance = useMyAttendance();
  const { refetch, openRecord, todayRecord, isLoading } = attendance;
  const { trackingState } = useTrackingLifecycle({ openRecord, isOnline, attendanceLoaded: !isLoading });
  const jobs = useServerData(() => loadMyJobs(user?._id), { initialData: [], deps: [user?._id] });
  const notifications = useServerData(async () => (await listNotifications()).data.data, { initialData: [], deps: [user?._id] });
  const unread = notifications.data.filter((notification) => !notification.isRead).length;
  const { refetch: refetchJobs } = jobs;
  const { refetch: refetchNotifications } = notifications;
  const [, setTick] = useState(0);
  const edges = useScreenEdges();
  const { permissions } = useMyPermissions();
  const kpiTargets = { leads: () => navigation.navigate(SCREENS.LEADS), money: () => navigation.navigate(SCREENS.MONEY) };

  useFocusEffect(
    useCallback(() => {
      refetch();
      refetchJobs();
      refetchNotifications();
    }, [refetch, refetchJobs, refetchNotifications])
  );

  // The hours on the strip move on by themselves.
  useEffect(() => {
    const timer = setInterval(() => setTick((value) => value + 1), 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  async function handleCheckIn() {
    // Google Play's disclosure comes before the first check-in, once (first-time
    // setup normally answers it already).
    if (!(await getDisclosureAnswer())) {
      navigation.navigate(SCREENS.TRACKING_DISCLOSURE);
      return;
    }
    navigation.navigate(SCREENS.CAPTURE, { mode: CAPTURE_MODES.CHECK_IN });
  }

  const checkedIn = Boolean(openRecord);

  return (
    <SafeAreaView style={styles.screen} edges={edges} testID="field-home-screen">
      <StatusStrip
        isLoading={isLoading}
        isOnline={isOnline}
        openRecord={openRecord}
        todayRecord={todayRecord}
        trackingState={trackingState}
        onFixTracking={() => {
          if (trackingState.reason === PAUSE_REASONS.LOCATION_OFF) {
            Linking.sendIntent("android.settings.LOCATION_SOURCE_SETTINGS").catch(() => Linking.openSettings());
          } else {
            navigation.navigate(SCREENS.TRACKING_DISCLOSURE, { afterwards: "back" });
          }
        }}
      />

      <HomeKpis permissions={permissions} targets={kpiTargets} testID="field-home-kpis" />

      <View style={styles.grid}>
        <View style={styles.row}>
          {checkedIn ? (
            <BigTile
              icon="log-out-outline"
              label={t("Check Out")}
              color="red"
              onPress={() => navigation.navigate(SCREENS.CAPTURE, { mode: CAPTURE_MODES.CHECK_OUT })}
              disabled={isLoading}
              testID="tile-check-out"
            />
          ) : (
            <BigTile icon="finger-print" label={t("Check In")} color="green" onPress={handleCheckIn} disabled={isLoading} testID="tile-check-in" />
          )}
          <BigTile
            icon="clipboard"
            label={t("My Work")}
            color="blue"
            badge={jobs.data.length}
            onPress={() => navigation.navigate(SCREENS.MY_WORK)}
            testID="tile-my-work"
          />
        </View>
        <View style={styles.row}>
          <BigTile icon="calendar" label={t("Leave")} color="orange" onPress={() => navigation.navigate(SCREENS.FIELD_LEAVE)} testID="tile-leave" />
          <BigTile icon="person" label={t("Me")} color="grey" badge={unread} onPress={() => navigation.navigate(SCREENS.FIELD_ME)} testID="tile-me" />
        </View>
      </View>
    </SafeAreaView>
  );
}

function StatusStrip({ isLoading, isOnline, openRecord, todayRecord, trackingState, onFixTracking }) {
  let look;

  if (isLoading) {
    look = { color: colors.textSecondary, icon: "hourglass-outline", text: "…" };
  } else if (openRecord && trackingState?.status === TRACKING_STATUS.PAUSED && trackingState.reason !== PAUSE_REASONS.SHIFT_TOO_LONG) {
    const text = trackingState.reason === PAUSE_REASONS.LOCATION_OFF ? t("Location off — tap to fix") : t("Tracking off — tap to fix");
    look = { color: colors.danger, icon: "alert-circle", text, onPress: onFixTracking, testID: "strip-tracking-problem" };
  } else if (openRecord && trackingState?.reason === PAUSE_REASONS.SHIFT_TOO_LONG) {
    look = { color: colors.danger, icon: "alert-circle", text: t("Shift too long — Check Out"), testID: "strip-too-long" };
  } else if (openRecord) {
    look = {
      color: "#1d8343",
      icon: "checkmark-circle",
      text: t("Checked in {time}", { time: formatTime(openRecord.checkIn.time) }),
      hours: hoursAndMinutes(openRecord.checkIn.time),
      testID: "strip-checked-in",
    };
  } else if (todayRecord?.checkOut?.time) {
    look = {
      color: "#1565c0",
      icon: "checkmark-done-circle",
      text: t("Day done"),
      hours: hoursAndMinutes(todayRecord.checkIn.time, todayRecord.checkOut.time),
      testID: "strip-day-done",
    };
  } else {
    look = { color: "#546e7a", icon: "time", text: t("Not checked in"), testID: "strip-not-checked-in" };
  }

  const Container = look.onPress ? Pressable : View;

  return (
    <View>
      <Container style={[styles.strip, { backgroundColor: look.color }]} onPress={look.onPress} accessibilityRole={look.onPress ? "button" : undefined} testID={look.testID}>
        <Ionicons name={look.icon} size={40} color={colors.textOnBrand} />
        <Text style={styles.stripText} numberOfLines={2}>
          {look.text}
        </Text>
        {look.hours ? (
          <View style={styles.hours}>
            <Ionicons name="timer-outline" size={26} color={colors.textOnBrand} />
            <Text style={styles.hoursText}>{look.hours}</Text>
          </View>
        ) : null}
      </Container>
      {!isOnline ? (
        <View style={styles.offline} testID="strip-offline">
          <Ionicons name="cloud-offline" size={26} color="#7a4f00" />
          <Text style={styles.offlineText}>{t("No internet")}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page, padding: spacing.md, gap: spacing.md },
  strip: { flexDirection: "row", alignItems: "center", gap: spacing.md, borderRadius: 18, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, minHeight: 72 },
  stripText: { flex: 1, fontSize: 20, fontWeight: "800", color: colors.textOnBrand },
  hours: { flexDirection: "row", alignItems: "center", gap: 4 },
  hoursText: { fontSize: 18, fontWeight: "800", color: colors.textOnBrand },
  offline: { flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: "#fff3cd", borderRadius: 12, padding: spacing.sm, marginTop: spacing.sm },
  offlineText: { fontSize: 18, fontWeight: "700", color: "#7a4f00" },
  grid: { flex: 1, gap: spacing.md },
  row: { flex: 1, flexDirection: "row", gap: spacing.md },
});

export default FieldHomeScreen;
