import { useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import ListState from "../../../components/ListState";
import Tag from "../../../components/Tag";
import Button from "../../../components/Button";
import StatCard, { StatRow } from "../../../components/StatCard";
import useServerData from "../../../hooks/useServerData";
import useDepartmentLabels from "../../../hooks/useDepartmentLabels";
import { getMonthSheet } from "../api/hrApi";
import { STATE_TONES, addMonths, crmUrl, departmentLine, stateLabel } from "../hr.utils";
import { formatClockTime } from "../../attendance/attendance.utils";
import { formatMonth, weekdayShort } from "../../../utils/date.utils";
import { todayKey } from "../../live/live.utils";
import { colors, layout, radius, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

const SUMMARY_STATES = ["present", "late", "orange", "half_day", "absent", "on_leave", "not_checked_in"];

/**
 * One person's month (2026-12-11, app parity B5) — the web's monthly sheet
 * as a list a phone can read: a total per state, the confirmed lates and the
 * days they deduct (the server's numbers), then one line per day with its
 * state, in / out, the late reason and any admin mark. Read only; the
 * download stays on the web ("Open in CRM").
 */
function MonthSheetScreen({ navigation, route }) {
  useDepartmentLabels();
  const { employeeId, name } = route.params;
  const thisMonth = todayKey().slice(0, 7);
  const [month, setMonth] = useState(route.params.month || thisMonth);
  const sheet = useServerData(async () => (await getMonthSheet(employeeId, month)).data.data, { deps: [employeeId, month] });
  const data = sheet.data;
  const days = (data?.days || []).filter((day) => day.state !== "future");
  const [year, monthNumber] = month.split("-").map(Number);
  const webUrl = crmUrl("/attendance");

  return (
    <Screen onRefresh={sheet.refetch} refreshing={sheet.isRefreshing} testID="month-sheet-screen">
      <ScreenHeader title={name || data?.employee?.name || t("Attendance")} subtitle={data?.employee ? departmentLine(data.employee) : null} onBack={() => navigation.goBack()} />

      <View style={styles.monthBar}>
        <Pressable onPress={() => setMonth(addMonths(month, -1))} accessibilityRole="button" accessibilityLabel={t("Previous month")} style={styles.arrow} testID="month-sheet-prev">
          <Ionicons name="chevron-back" size={24} color={colors.brandNavy} />
        </Pressable>
        <Text style={styles.monthTitle} testID="month-sheet-title">
          {formatMonth(new Date(year, monthNumber - 1, 1))}
        </Text>
        <Pressable
          onPress={() => setMonth(addMonths(month, 1))}
          disabled={month >= thisMonth}
          accessibilityRole="button"
          accessibilityLabel={t("Next month")}
          accessibilityState={{ disabled: month >= thisMonth }}
          style={[styles.arrow, month >= thisMonth && styles.off]}
          testID="month-sheet-next"
        >
          <Ionicons name="chevron-forward" size={24} color={colors.brandNavy} />
        </Pressable>
      </View>

      <ListState isLoading={sheet.isLoading} error={sheet.error} onRetry={sheet.refetch} isEmpty={Boolean(data) && days.length === 0} emptyText={t("Nothing recorded this month.")} testID="month-sheet" />

      {data && !sheet.error ? (
        <>
          <StatRow testID="month-sheet-summary">
            {SUMMARY_STATES.filter((state) => data.summary?.[state]).map((state) => (
              <StatCard key={state} label={stateLabel(state)} value={data.summary[state]} testID={`month-sheet-count-${state}`} />
            ))}
          </StatRow>
          <Text style={styles.lates} testID="month-sheet-lates">
            {t("Confirmed lates: {count} · deduction {days} day(s)", { count: data.confirmedLates ?? 0, days: data.lateDeductionDays ?? 0 })}
          </Text>

          {days.map((day) => (
            <View key={day.day} style={styles.day} testID={`month-sheet-day-${day.day}`}>
              <View style={styles.date}>
                <Text style={styles.dayNumber}>{day.day}</Text>
                <Text style={[typography.small, day.weekday === 0 && styles.sunday]}>{weekdayShort(day.weekday)}</Text>
              </View>
              <View style={styles.dayBody}>
                <View style={styles.dayHead}>
                  <Tag label={stateLabel(day.state) || "—"} tone={STATE_TONES[day.state] || "neutral"} />
                  {day.flagCount ? <Tag label={t("{count} warning(s)", { count: day.flagCount })} tone="danger" /> : null}
                </View>
                {day.checkIn ? (
                  <Text style={[typography.small, styles.line]}>
                    {t("In {time}", { time: formatClockTime(day.checkIn) })} · {day.checkOut ? t("Out {time}", { time: formatClockTime(day.checkOut) }) : t("Out {time}", { time: "—" })}
                  </Text>
                ) : null}
                {day.lateReason ? <Text style={[typography.small, styles.line]}>{t("Late reason: {reason}", { reason: day.lateReason })}</Text> : null}
                {day.markedByAdmin ? (
                  <Text style={[typography.small, styles.line]}>
                    {t("Marked by admin")}
                    {day.note ? `: ${day.note}` : ""}
                  </Text>
                ) : null}
              </View>
            </View>
          ))}
        </>
      ) : null}

      {webUrl ? <Button title={t("Open in CRM")} icon="open-outline" variant="ghost" onPress={() => Linking.openURL(webUrl)} style={styles.crm} testID="month-sheet-open-crm" /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  monthBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.cardBorder, backgroundColor: colors.card },
  arrow: { width: layout.minTap, height: layout.minTap, alignItems: "center", justifyContent: "center" },
  off: { opacity: 0.3 },
  monthTitle: { ...typography.heading, flex: 1, textAlign: "center" },
  lates: { ...typography.small, color: colors.textLabel, marginTop: -spacing.md, marginBottom: spacing.md },
  day: {
    flexDirection: "row",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  date: { width: 44, alignItems: "center" },
  dayNumber: { ...typography.heading },
  sunday: { color: colors.textPrimary, fontWeight: "600" },
  dayBody: { flex: 1 },
  dayHead: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  line: { marginTop: 2, color: colors.textPrimary },
  crm: { marginTop: spacing.md },
});

export default MonthSheetScreen;
