import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import StatusPill from "../../../components/StatusPill";
import FieldHeader from "../components/FieldHeader";
import PictureChoice from "../components/PictureChoice";
import TickButton from "../components/TickButton";
import useRevealNext from "../useRevealNext";
import useServerData from "../../../hooks/useServerData";
import useIsOnline from "../../../hooks/useIsOnline";
import { getLeaveBalance, listMyLeaves, requestLeave } from "../../leave/api/leaveApi";
import {
  LEAVE_TYPES,
  LONG_REASON_MIN_LENGTH,
  SHORT_LEAVE_HOURS,
  allowsHalfDay,
  buildLeavePayload,
  choosesLeaveType,
  formatLeaveSpan,
  longReasonIsEnough,
  needsLongReason,
  outcomeLabel,
  statusTone,
} from "../../leave/leave.utils";
import TimeField from "../../leave/components/TimeField";
import LongLeaveReason from "../../leave/components/LongLeaveReason";
import LeaveBalanceExtras from "../../leave/components/LeaveBalanceExtras";
import useSessionStore from "../../../store/sessionStore";
import { FIXES, confirmDone, showProblem } from "../../../feedback/feedback";
import { messageFromError } from "../../../utils/apiError.utils";
import { isRetryable, useRequestKeys } from "../../../api/sendOnce";
import { formatDate, formatShortDate, monthName, toDateKey, weekdayShort } from "../../../utils/date.utils";
import { t } from "../../../i18n";
import { colors, spacing } from "../../../theme";

/**
 * Leave without typing (2026-12-08, tap-only app):
 *   tap a day on the big calendar (tap a second day for more than one) →
 *   Full day or Half day → a reason picture (sick, family, personal,
 *   other) → the big green tick.
 * The reason is sent as its English word ("Sick") — the server needs a
 * reason and the office reads it on the web. The leave type is "unpaid"
 * (owner, 2026-12-08): the server refuses a paid request over one day, and
 * approval itself turns a one-day request into the month's free paid day
 * (leave.service.js applyFreeMonthlyPaidDay) — exactly as from the web. The
 * half-day rule and overlaps stay the server's to decide.
 *
 * Owner's leave rules (2026-12-11): field staff choose the type again —
 * Paid / Unpaid / Comp-off / Short leave, as big pictures above the calendar
 * (Unpaid stays the first choice). A comp-off is full days (no Full/Half
 * step); a short leave is one day, a start time and 0.5–2 hours; more than 5
 * days asks for a written reason (the admin must approve). The body is built
 * by the same buildLeavePayload as ApplyLeaveScreen. The new balance lines
 * (comp-offs, short leaves) show at the top when the server sends them.
 *
 * The week starts on Monday, like the hours calendar.
 *
 * The calendar also shows my requests in colour: green approved, amber
 * waiting, red declined — the same pictures as the list under it.
 */
const REASONS = [
  { value: "Sick", icon: "medkit", label: () => t("Sick") },
  { value: "Family", icon: "people", label: () => t("Family") },
  { value: "Personal", icon: "person", label: () => t("Personal") },
  { value: "Other", icon: "ellipsis-horizontal-circle", label: () => t("Other") },
];
const DAY_TYPES = { FULL: "full", HALF: "half" };
const TYPE_ICONS = { paid: "cash", unpaid: "wallet-outline", comp_off: "swap-horizontal", short_leave: "time" };
const MARK = { approved: "#1d8343", pending: "#e8a20a", rejected: "#c62828" };

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const sameDay = (a, b) => a && b && toDateKey(a) === toDateKey(b);

function monthGrid(month) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  // Monday first: Sunday (0) is the last column.
  const cells = Array.from({ length: (first.getDay() + 6) % 7 }, () => null);
  for (let day = 1; day <= days; day += 1) cells.push(new Date(month.getFullYear(), month.getMonth(), day));
  while (cells.length % 7) cells.push(null);
  return cells;
}

function FieldLeaveScreen({ navigation, route }) {
  const isOnline = useIsOnline();
  const leaves = useServerData(async () => (await listMyLeaves()).data.data, { initialData: [] });
  const balance = useServerData(async () => (await getLeaveBalance()).data.data);
  const role = useSessionStore((state) => state.user?.role);
  const showType = choosesLeaveType(role);
  const [type, setType] = useState("unpaid");
  const [shortFrom, setShortFrom] = useState(null);
  const [shortHours, setShortHours] = useState(null);
  const [longReason, setLongReason] = useState("");
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [start, setStart] = useState(null);
  const [end, setEnd] = useState(null);
  const [dayType, setDayType] = useState(null);
  const [reason, setReason] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const { scrollRef, reveal } = useRevealNext();
  const { keyFor, forget } = useRequestKeys();

  const multiDay = Boolean(start && end && !sameDay(start, end));
  const isShort = type === "short_leave";
  const withDayType = allowsHalfDay(type);
  // The day part is settled: Full/Half picked, or the short leave's time and hours, or a comp-off (full days).
  const dayReady = withDayType ? Boolean(dayType) : isShort ? Boolean(shortFrom && shortHours) : true;
  const longNeeded = needsLongReason(type, start, end);
  const longOk = !longNeeded || longReasonIsEnough(longReason);

  function chooseType(next) {
    setType(next);
    setDayType(null);
    // A short leave is one day.
    if (next === "short_leave" && start) setEnd(start);
  }

  // Which of my requests covers each day, for the colours.
  const marks = useMemo(() => {
    const map = new Map();
    for (const leave of leaves.data || []) {
      const from = startOfDay(new Date(leave.startDate));
      const to = startOfDay(new Date(leave.endDate));
      for (let day = new Date(from); day <= to; day.setDate(day.getDate() + 1)) {
        const key = toDateKey(day);
        // An approved or waiting request outranks a declined one on the same day.
        if (!map.has(key) || map.get(key) === "rejected") map.set(key, leave.status);
      }
    }
    return map;
  }, [leaves.data]);

  function pickDay(day) {
    if (!start || multiDay || day < start || isShort) {
      setStart(day);
      setEnd(day);
      return;
    }
    if (sameDay(day, start)) {
      return;
    }
    setEnd(day);
    if (dayType === DAY_TYPES.HALF) setDayType(null);
  }

  async function send() {
    setIsSending(true);
    try {
      const payload = buildLeavePayload({
        startDate: start,
        endDate: end,
        type,
        isHalfDay: dayType === DAY_TYPES.HALF,
        reason,
        shortFrom,
        shortHours,
        longReason,
      });
      await requestLeave(payload, { requestKey: keyFor(payload) });
      forget();
      confirmDone(t("Leave request sent"), { spoken: t("Your leave request has been sent") });
      setStart(null);
      setEnd(null);
      setDayType(null);
      setReason(null);
      setShortFrom(null);
      setShortHours(null);
      setLongReason("");
      await Promise.all([leaves.refetch(), balance.refetch()]);
    } catch (error) {
      showProblem({ message: messageFromError(error), fix: isRetryable(error) ? FIXES.retry(send) : FIXES.ok() });
    } finally {
      setIsSending(false);
    }
  }

  const cells = monthGrid(month);
  const today = startOfDay(new Date());
  const shift = (delta) => setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));

  return (
    <Screen
      onRefresh={() => {
        leaves.refetch();
        balance.refetch();
      }}
      refreshing={leaves.isRefreshing} scrollRef={scrollRef} testID="field-leave-screen">
      <FieldHeader icon="calendar" title={t("Leave")} color="#e8710a" onBack={route?.params?.asTab ? undefined : () => navigation.goBack()} />

      <LeaveBalanceExtras balance={balance.data} large style={styles.balance} />

      {showType ? (
        <View style={styles.types}>
          <PictureChoice
            options={LEAVE_TYPES.map((option) => ({ value: option.value, icon: TYPE_ICONS[option.value], label: t(option.label) }))}
            value={type}
            onChange={chooseType}
            color="#e8710a"
            testID="leave-type"
          />
        </View>
      ) : null}

      <View style={styles.monthRow}>
        <Pressable onPress={() => shift(-1)} style={styles.monthButton} accessibilityRole="button" accessibilityLabel={t("Back")} testID="leave-month-prev">
          <Ionicons name="chevron-back" size={36} color={colors.textPrimary} />
        </Pressable>
        <Text style={styles.monthText}>{`${monthName(month.getMonth())} ${month.getFullYear()}`}</Text>
        <Pressable onPress={() => shift(1)} style={styles.monthButton} accessibilityRole="button" accessibilityLabel={t("Next")} testID="leave-month-next">
          <Ionicons name="chevron-forward" size={36} color={colors.textPrimary} />
        </Pressable>
      </View>

      <View style={styles.week}>
        {[1, 2, 3, 4, 5, 6, 0].map((index) => (
          <Text key={index} style={[styles.weekday, index === 0 && styles.sunday]}>
            {weekdayShort(index)}
          </Text>
        ))}
      </View>
      <View style={styles.days} testID="leave-calendar">
        {cells.map((day, index) => {
          if (!day) return <View key={`blank-${index}`} style={styles.cell} />;
          const key = toDateKey(day);
          const selected = start && end && day >= start && day <= end;
          const mark = marks.get(key);
          return (
            <Pressable
              key={key}
              onPress={() => pickDay(day)}
              accessibilityRole="button"
              accessibilityState={{ selected: Boolean(selected) }}
              accessibilityLabel={key}
              style={[styles.cell, styles.day, mark && { backgroundColor: MARK[mark] }, sameDay(day, today) && styles.today, selected && styles.selected]}
              testID={`leave-day-${key}`}
            >
              <Text style={[styles.dayText, (mark || selected) && styles.dayTextOnColour, day.getDay() === 0 && !mark && !selected && styles.sunday]}>
                {day.getDate()}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {start ? (
        <View style={styles.section} onLayout={reveal}>
          <Text style={styles.picked} testID="leave-picked">
            {multiDay ? `${formatShortDate(start)} → ${formatShortDate(end)}` : formatDate(start)}
          </Text>
          {withDayType ? (
            <PictureChoice
              options={[
                { value: DAY_TYPES.FULL, icon: "sunny", label: t("Full day") },
                { value: DAY_TYPES.HALF, icon: "partly-sunny", label: t("Half day"), disabled: multiDay },
              ]}
              value={dayType}
              onChange={setDayType}
              color="#e8710a"
              testID="leave-day-type"
            />
          ) : isShort ? (
            <>
              <TimeField label={t("Starts at")} value={shortFrom} onChange={setShortFrom} testID="leave-short-from" />
              <Text style={styles.question}>{t("How many hours")}</Text>
              <PictureChoice
                options={SHORT_LEAVE_HOURS.map((hours) => ({ value: hours, icon: "time-outline", label: t("{hours} h", { hours }) }))}
                value={shortHours}
                onChange={setShortHours}
                columns={4}
                color="#e8710a"
                testID="leave-short-hours"
              />
            </>
          ) : (
            <Text style={styles.typeNote} testID="leave-comp-off-note">
              {t("A comp-off is a full day off, earned by working on a Sunday.")}
            </Text>
          )}
        </View>
      ) : (
        <View style={styles.hint}>
          <Ionicons name="hand-left" size={36} color="#e8710a" />
          <Text style={styles.hintText}>{t("Tap a day")}</Text>
        </View>
      )}

      {start && dayReady && longNeeded ? (
        <View style={styles.section} onLayout={reveal}>
          <LongLeaveReason
            value={longReason}
            onChangeText={setLongReason}
            error={longReason.trim() && !longOk ? t("Write at least {count} letters", { count: LONG_REASON_MIN_LENGTH }) : undefined}
            editable={!isSending}
            testID="leave-long"
          />
        </View>
      ) : null}

      {start && dayReady ? (
        <View style={styles.section} onLayout={reveal}>
          <PictureChoice
            options={REASONS.map((option) => ({ value: option.value, icon: option.icon, label: option.label() }))}
            value={reason}
            onChange={setReason}
            color="#e8710a"
            testID="leave-reason"
          />
        </View>
      ) : null}

      {start && dayReady && reason && longOk ? (
        <View onLayout={reveal}>
          <TickButton label={t("Send")} onPress={send} busy={isSending} disabled={!isOnline} testID="leave-send" />
        </View>
      ) : null}

      {(leaves.data || []).length > 0 ? (
        <View style={styles.list}>
          {[...leaves.data]
            // Newest request first, so the one just sent is on top.
            .sort((a, b) => new Date(b.createdAt || b.startDate) - new Date(a.createdAt || a.startDate))
            .slice(0, 6)
            .map((leave) => (
              <View key={leave._id} style={styles.listRow}>
                <Ionicons name="calendar-outline" size={26} color={colors.textSecondary} />
                <Text style={styles.listText}>{formatLeaveSpan(leave)}</Text>
                <StatusPill label={outcomeLabel(leave)} tone={statusTone(leave.status)} />
              </View>
            ))}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  monthRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.sm },
  monthButton: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: colors.brandPanelAlt },
  monthText: { fontSize: 24, fontWeight: "800", color: colors.textPrimary },
  week: { flexDirection: "row" },
  weekday: { width: `${100 / 7}%`, textAlign: "center", fontSize: 14, fontWeight: "700", color: colors.textSecondary },
  sunday: { color: colors.danger },
  days: { flexDirection: "row", flexWrap: "wrap", marginTop: 4 },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, padding: 2 },
  day: { alignItems: "center", justifyContent: "center", borderRadius: 12 },
  today: { borderWidth: 2, borderColor: colors.brandNavy },
  selected: { backgroundColor: colors.brandNavy },
  dayText: { fontSize: 20, fontWeight: "700", color: colors.textPrimary },
  dayTextOnColour: { color: colors.textOnBrand },
  section: { marginTop: spacing.lg },
  picked: { fontSize: 22, fontWeight: "800", color: colors.textPrimary, marginBottom: spacing.md, textAlign: "center" },
  balance: { backgroundColor: colors.card, borderRadius: 12, padding: spacing.md, marginBottom: spacing.md },
  types: { marginBottom: spacing.lg },
  question: { fontSize: 20, fontWeight: "700", color: colors.textPrimary, marginBottom: spacing.sm },
  typeNote: { fontSize: 18, fontWeight: "600", color: colors.textPrimary, textAlign: "center" },
  hint: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, marginTop: spacing.lg },
  hintText: { fontSize: 22, fontWeight: "700", color: colors.textPrimary },
  list: { marginTop: spacing.xxl, gap: spacing.sm },
  listRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: colors.card, borderRadius: 12, padding: spacing.md },
  listText: { flex: 1, fontSize: 16, color: colors.textPrimary },
});

export default FieldLeaveScreen;
