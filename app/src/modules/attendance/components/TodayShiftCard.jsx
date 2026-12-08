import { useEffect, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import PrimaryButton from "../../../components/PrimaryButton";
import { SkeletonBlock } from "../../../components/Skeleton";
import { formatClockTime, formatElapsed } from "../attendance.utils";
import { colors, radius, spacing, typography } from "../../../theme";
import { isHindi, t } from "../../../i18n";
import { DAY_KINDS } from "./MonthCalendar";

/**
 * The shift card (app-plan.md §1.1) in its three states:
 *
 *   not checked in  — "Check in"
 *   checked in      — "Checked in at 9:42 AM · working 3h 15m" (ticks each
 *                     minute), the tracking status right under it, "Check out"
 *   checked out     — today's times and the server's working hours, and a
 *                     second check-in, which the server allows after a check-out
 *
 * The state is read straight off the records the server returned — the
 * open record if there is one, else today's latest — never computed here.
 * Offline, the action stays visible and disabled with the reason underneath
 * (§3.3): check-in and check-out are server events with a photo and cannot
 * be queued.
 */
function useMinuteTick() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60 * 1000);

    return () => clearInterval(timer);
  }, []);

  return now;
}

/**
 * What the card says about tracking (app-plan.md §1.1): active with the last
 * fix, paused with why and a way to fix it, or off. The queue size shows
 * whenever fixes are waiting — offline is the usual reason.
 */
function TrackingLine({ trackingState, isOnline, onFixTracking, now }) {
  if (!trackingState || trackingState.status === "off") {
    return null;
  }

  const queued =
    trackingState.queuedCount > 0
      ? ` · ${isOnline ? t("{count} queued", { count: trackingState.queuedCount }) : t("{count} queued (offline)", { count: trackingState.queuedCount })}`
      : "";

  if (trackingState.status === "tracking") {
    const last = trackingState.lastCapturedAt
      ? t("last fix {time} ago", { time: formatElapsed(trackingState.lastCapturedAt, now) })
      : t("waiting for the first fix");

    return (
      <Text style={[typography.small, styles.trackingOk]} testID="shift-tracking-active">
        {t("Tracking active · {last}", { last })}
        {queued}
      </Text>
    );
  }

  // The forgotten check-out (§7.74): tracking stopped on its own once the
  // shift ran past the server's limit; the only fix is a check-out, which
  // is the button right underneath.
  if (trackingState.reason === "shift_too_long") {
    return (
      <View style={styles.trackingRow} testID="shift-tracking-stopped">
        <Text style={[typography.small, styles.trackingWarn]}>
          {t("Tracking stopped — this shift has been open more than {hours} hours. Please check out.", { hours: trackingState.hoursLimit })}
          {queued}
        </Text>
      </View>
    );
  }

  // Location switched off in the phone's settings (2026-10-23): "Turn on"
  // opens that setting directly.
  if (trackingState.reason === "location_off") {
    return (
      <View style={styles.trackingRow} testID="shift-tracking-paused">
        <Text style={[typography.small, styles.trackingWarn]}>
          {t("Tracking paused — location is off on this phone")}
          {queued}
        </Text>
        <Text
          style={styles.trackingFix}
          onPress={() => Linking.sendIntent("android.settings.LOCATION_SOURCE_SETTINGS").catch(() => Linking.openSettings())}
          accessibilityRole="button"
          testID="shift-tracking-fix"
        >
          {t("Turn on")}
        </Text>
      </View>
    );
  }

  const why =
    trackingState.reason === "declined"
      ? t("Tracking paused — you chose not to share your location")
      : trackingState.reason === "unanswered"
        ? t("Tracking paused — please review the tracking notice")
        : t("Tracking paused — location permission needed");

  return (
    <View style={styles.trackingRow} testID="shift-tracking-paused">
      <Text style={[typography.small, styles.trackingWarn]}>
        {why}
        {queued}
      </Text>
      <Text style={styles.trackingFix} onPress={onFixTracking} accessibilityRole="button" testID="shift-tracking-fix">
        {t("Turn on")}
      </Text>
    </View>
  );
}

function TodayShiftCard({
  openRecord,
  todayRecord,
  isLoading,
  error,
  isOnline,
  onCheckIn,
  onCheckOut,
  trackingState,
  onFixTracking,
}) {
  const now = useMinuteTick();

  // The card's own skeleton: the header line, the status pill, a line of
  // text and the action button, in their real places — so nothing jumps when
  // the attendance answer lands.
  if (isLoading) {
    return (
      <View style={styles.card} testID="shift-card-loading">
        <View style={styles.headerRow}>
          <SkeletonBlock width={110} height={12} />
          <SkeletonBlock width={96} height={20} radius={radius.sm} />
        </View>
        <SkeletonBlock width="85%" height={12} style={styles.skeletonLine} />
        <SkeletonBlock width="100%" height={48} radius={radius.md} style={styles.skeletonButton} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.card} testID="shift-card-error">
        <Text style={typography.label}>{t("Today's shift")}</Text>
        <Text style={[typography.body, styles.line]}>{t("Could not load your attendance. Pull to refresh or try again later.")}</Text>
      </View>
    );
  }

  if (openRecord) {
    return (
      <View style={styles.card} testID="shift-card-checked-in">
        <View style={styles.headerRow}>
          <Text style={typography.label}>{t("Today's shift")}</Text>
          <Text style={[typography.small, styles.badge, styles.badgeActive]}>{t("Checked in")}</Text>
        </View>
        <Text style={[typography.body, styles.checkedInLine]} testID="shift-checked-in-line">
          {t("Checked in at {time} · working {elapsed}", { time: formatClockTime(openRecord.checkIn.time), elapsed: formatElapsed(openRecord.checkIn.time, now) })}
        </Text>
        <TrackingLine trackingState={trackingState} isOnline={isOnline} onFixTracking={onFixTracking} now={now} />
        <PrimaryButton title={t("Check out")} icon="log-out-outline" onPress={onCheckOut} disabled={!isOnline} size="large" testID="shift-check-out" style={styles.button} />
        {!isOnline && <Text style={styles.offline}>{t("No connection — check-out needs the server.")}</Text>}
      </View>
    );
  }

  if (todayRecord?.checkOut?.time) {
    return (
      <View style={styles.card} testID="shift-card-checked-out">
        <View style={styles.headerRow}>
          <Text style={typography.label}>{t("Today's shift")}</Text>
          <Text style={[typography.small, styles.badge]}>{t("Checked out")}</Text>
        </View>
        <Text style={[typography.body, styles.line]}>
          {formatClockTime(todayRecord.checkIn.time)} – {formatClockTime(todayRecord.checkOut.time)}
        </Text>
        {typeof todayRecord.workingHours === "number" && (
          <Text style={[typography.subtitle, styles.line]}>{t("Working hours: {hours}", { hours: todayRecord.workingHours.toFixed(2) })}</Text>
        )}
        {todayRecord.status && <Text style={[typography.subtitle, styles.line]}>{t("Status: {status}", { status: isHindi() && DAY_KINDS[todayRecord.status] ? t(DAY_KINDS[todayRecord.status].label) : todayRecord.status })}</Text>}
        <PrimaryButton title={t("Check in again")} icon="finger-print" onPress={onCheckIn} disabled={!isOnline} size="large" testID="shift-check-in" style={styles.button} />
        {!isOnline && <Text style={styles.offline}>{t("No connection — check-in needs the server.")}</Text>}
      </View>
    );
  }

  return (
    <View style={styles.card} testID="shift-card-not-checked-in">
      <View style={styles.headerRow}>
        <Text style={typography.label}>{t("Today's shift")}</Text>
        <Text style={[typography.small, styles.badge]}>{t("Not checked in")}</Text>
      </View>
      <Text style={[typography.body, styles.line]}>{t("Check in with a photo and your location to start your shift.")}</Text>
      <PrimaryButton title={t("Check in")} icon="finger-print" onPress={onCheckIn} disabled={!isOnline} size="large" testID="shift-check-in" style={styles.button} />
      {!isOnline && <Text style={styles.offline}>{t("No connection — check-in needs the server.")}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  badge: {
    color: colors.textLabel,
    backgroundColor: colors.brandPanelAlt,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
    overflow: "hidden",
  },
  badgeActive: { color: colors.textOnBrand, backgroundColor: colors.brandGreen },
  checkedInLine: { marginTop: spacing.md, fontSize: 18, fontWeight: "700", color: colors.textPrimary },
  line: { marginTop: spacing.xs },
  button: { marginTop: spacing.lg },
  skeletonLine: { marginTop: spacing.md },
  skeletonButton: { marginTop: spacing.lg },
  offline: { ...typography.small, color: colors.danger, marginTop: spacing.sm },
  trackingOk: { color: colors.brandGreen, marginTop: spacing.sm },
  trackingRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm },
  trackingWarn: { color: colors.danger },
  trackingFix: { ...typography.small, color: colors.brandNavy, fontWeight: "600", textDecorationLine: "underline" },
});

export default TodayShiftCard;
