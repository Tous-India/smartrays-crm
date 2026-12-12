import { useEffect, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import Button from "../../../components/Button";
import AlertCard from "../../../components/AlertCard";
import Chip from "../../../components/Chip";
import { SkeletonBlock } from "../../../components/Skeleton";
import { formatClockTime, formatElapsed } from "../attendance.utils";
import { colors, radius, spacing, typography } from "../../../theme";
import { isHindi, t } from "../../../i18n";
import { formatShortDate } from "../../../utils/date.utils";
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
 *
 * 2026-12-12 (app redesign v2, owner's spec): a white card, 12dp corners and
 * a soft shadow — "Today's shift" and a status chip (On shift / Not checked
 * in / Checked out), the line "In 09:58 · 6 h 12 m", and one full-width navy
 * 48dp button: Check out or Check in, the only big button on Home. A
 * problem (the shift ran too long, tracking paused) shows ABOVE the card as
 * a slim alert with a text button — never a red block.
 */
function useMinuteTick() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60 * 1000);

    return () => clearInterval(timer);
  }, []);

  return now;
}

/** "6 h 12 m" — the shift's running time, in the owner's format. */
function shiftLength(fromIso, now) {
  const minutes = Math.floor(Math.max(0, now.getTime() - new Date(fromIso).getTime()) / 60000);

  return t("{h} h {m} m", { h: Math.floor(minutes / 60), m: String(minutes % 60).padStart(2, "0") });
}

function queuedNote(trackingState, isOnline) {
  if (!(trackingState?.queuedCount > 0)) return "";

  return ` · ${isOnline ? t("{count} queued", { count: trackingState.queuedCount }) : t("{count} queued (offline)", { count: trackingState.queuedCount })}`;
}

/**
 * The tracking line inside the card when all is well (grey, small): last fix
 * and any fixes waiting to be sent. Problems are ShiftAlert's, above the card.
 */
function TrackingLine({ trackingState, isOnline, now }) {
  if (!trackingState || trackingState.status !== "tracking") return null;

  const last = trackingState.lastCapturedAt ? t("last fix {time} ago", { time: formatElapsed(trackingState.lastCapturedAt, now) }) : t("waiting for the first fix");

  return (
    <Text style={styles.tracking} testID="shift-tracking-active">
      {t("Tracking active · {last}", { last })}
      {queuedNote(trackingState, isOnline)}
    </Text>
  );
}

/**
 * What needs doing about tracking (app-plan.md §1.1), as a slim alert:
 *   the forgotten check-out (§7.74) — tracking stopped once the shift ran
 *     past the server's limit; the fix is a check-out;
 *   location off in the phone's settings — "Turn on" opens that setting;
 *   permission refused or the notice unanswered — "Turn on" runs the fix.
 */
function ShiftAlert({ trackingState, isOnline, onFixTracking, onCheckOut }) {
  if (!trackingState || trackingState.status === "off" || trackingState.status === "tracking") return null;

  const queued = queuedNote(trackingState, isOnline);

  if (trackingState.reason === "shift_too_long") {
    return (
      <AlertCard
        tone="danger"
        icon="time-outline"
        text={t("Shift over {hours} h — tracking stopped, please check out", { hours: trackingState.hoursLimit }) + queued}
        actionLabel={isOnline ? t("Check out") : undefined}
        onAction={onCheckOut}
        actionTestID="shift-alert-check-out"
        testID="shift-tracking-stopped"
      />
    );
  }

  if (trackingState.reason === "location_off") {
    return (
      <AlertCard
        tone="warning"
        icon="location-outline"
        text={t("Tracking paused — location is off on this phone") + queued}
        actionLabel={t("Turn on")}
        onAction={() => Linking.sendIntent("android.settings.LOCATION_SOURCE_SETTINGS").catch(() => Linking.openSettings())}
        actionTestID="shift-tracking-fix"
        testID="shift-tracking-paused"
      />
    );
  }

  const why =
    trackingState.reason === "declined"
      ? t("Tracking paused — you chose not to share your location")
      : trackingState.reason === "unanswered"
        ? t("Tracking paused — please review the tracking notice")
        : t("Tracking paused — location permission needed");

  return <AlertCard tone="warning" icon="location-outline" text={why + queued} actionLabel={t("Turn on")} onAction={onFixTracking} actionTestID="shift-tracking-fix" testID="shift-tracking-paused" />;
}

function Header({ chip, tone }) {
  return (
    <View style={styles.headerRow}>
      <Text style={styles.heading}>{t("Today's shift")}</Text>
      <Chip label={chip} tone={tone} />
    </View>
  );
}

function TodayShiftCard({ openRecord, todayRecord, isLoading, error, isOnline, onCheckIn, onCheckOut, trackingState, onFixTracking }) {
  const now = useMinuteTick();

  // The card's own skeleton, in the real places — nothing jumps when the answer lands.
  if (isLoading) {
    return (
      <View style={styles.card} testID="shift-card-loading">
        <View style={styles.headerRow}>
          <SkeletonBlock width={110} height={12} />
          <SkeletonBlock width={96} height={20} radius={radius.full} />
        </View>
        <SkeletonBlock width="60%" height={14} style={styles.skeletonLine} />
        <SkeletonBlock width="100%" height={48} radius={radius.md} style={styles.skeletonButton} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.card} testID="shift-card-error">
        <Text style={styles.heading}>{t("Today's shift")}</Text>
        <Text style={styles.line}>{t("Could not load your attendance. Pull to refresh or try again later.")}</Text>
      </View>
    );
  }

  if (openRecord) {
    // Review 12 Dec: a shift left open past the server's tracking limit is a
    // forgotten check-out — say when it began, not "94 h 26 m". Display only:
    // the record and every attendance rule are untouched.
    const forgotten = trackingState?.reason === "shift_too_long";
    const timeLine = forgotten
      ? t("In {date}, {time} · no check-out", { date: formatShortDate(openRecord.checkIn.time), time: formatClockTime(openRecord.checkIn.time) })
      : t("In {time} · {elapsed}", { time: formatClockTime(openRecord.checkIn.time), elapsed: shiftLength(openRecord.checkIn.time, now) });

    return (
      <>
        <ShiftAlert trackingState={trackingState} isOnline={isOnline} onFixTracking={onFixTracking} onCheckOut={onCheckOut} />
        <View style={styles.card} testID="shift-card-checked-in">
          <Header chip={forgotten ? t("No check-out") : t("On shift")} tone={forgotten ? "warning" : "success"} />
          <Text style={styles.time} testID="shift-checked-in-line">
            {timeLine}
          </Text>
          <TrackingLine trackingState={trackingState} isOnline={isOnline} now={now} />
          <Button title={t("Check out")} icon="log-out-outline" onPress={onCheckOut} disabled={!isOnline} testID="shift-check-out" style={styles.button} />
          {!isOnline && <Text style={styles.offline}>{t("No connection — check-out needs the server.")}</Text>}
        </View>
      </>
    );
  }

  if (todayRecord?.checkOut?.time) {
    return (
      <View style={styles.card} testID="shift-card-checked-out">
        <Header chip={t("Checked out")} tone="neutral" />
        <Text style={styles.time}>
          {formatClockTime(todayRecord.checkIn.time)} – {formatClockTime(todayRecord.checkOut.time)}
        </Text>
        {typeof todayRecord.workingHours === "number" && <Text style={styles.line}>{t("Working hours: {hours}", { hours: todayRecord.workingHours.toFixed(2) })}</Text>}
        {todayRecord.status && (
          <Text style={styles.line}>{t("Status: {status}", { status: isHindi() && DAY_KINDS[todayRecord.status] ? t(DAY_KINDS[todayRecord.status].label) : todayRecord.status })}</Text>
        )}
        <Button title={t("Check in again")} icon="finger-print" onPress={onCheckIn} disabled={!isOnline} testID="shift-check-in" style={styles.button} />
        {!isOnline && <Text style={styles.offline}>{t("No connection — check-in needs the server.")}</Text>}
      </View>
    );
  }

  return (
    <View style={styles.card} testID="shift-card-not-checked-in">
      <Header chip={t("Not checked in")} tone="neutral" />
      <Text style={styles.line}>{t("Check in with a photo and your location to start your shift.")}</Text>
      <Button title={t("Check in")} icon="finger-print" onPress={onCheckIn} disabled={!isOnline} testID="shift-check-in" style={styles.button} />
      {!isOnline && <Text style={styles.offline}>{t("No connection — check-in needs the server.")}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    shadowColor: "#101828",
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  heading: { ...typography.label, color: colors.textSecondary },
  time: { ...typography.heading, marginTop: spacing.sm },
  line: { ...typography.small, marginTop: spacing.xs },
  tracking: { ...typography.caption, marginTop: spacing.xs },
  button: { marginTop: spacing.lg, alignSelf: "stretch" },
  skeletonLine: { marginTop: spacing.md },
  skeletonButton: { marginTop: spacing.lg },
  offline: { ...typography.small, color: colors.danger, marginTop: spacing.sm },
});

export default TodayShiftCard;
