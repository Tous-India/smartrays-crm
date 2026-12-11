import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import TextField from "../../../components/TextField";
import DayBar from "../../../components/DayBar";
import useServerData from "../../../hooks/useServerData";
import useUserDirectory from "../../../hooks/useUserDirectory";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import { getAttendanceMonth } from "../api/officeApi";
import { todayKey } from "../../live/live.utils";
import { formatClockTime } from "../../attendance/attendance.utils";
import { colors, radius, spacing, typography } from "../../../theme";
import { STATUS_TONES, TONES } from "../../../theme/tones";
import { markT, t } from "../../../i18n";

const STATUSES = [
  { value: "present", label: markT("Present") },
  { value: "half_day", label: markT("Half day") },
  { value: "on_leave", label: markT("On leave") },
  { value: "absent", label: markT("Absent") },
];
const LABEL = Object.fromEntries(STATUSES.map((s) => [s.value, s.label]));

/** A record's day on India's calendar, "YYYY-MM-DD". */
export function recordDayKey(record) {
  return todayKey(new Date(record.date));
}

/**
 * Attendance by day for the office (2026-12-10, app redesign phase E):
 * everyone's (attendance.view_all) or the team's records for one day, with
 * counts by status in the web's colours, check-in and check-out times, and a
 * name search. Read only — corrections stay on the web, where each one keeps
 * its reason.
 */
function AttendanceOfficeScreen({ navigation }) {
  const today = todayKey();
  const { permissions } = useMyPermissions();
  const { nameById } = useUserDirectory();
  const [day, setDay] = useState(today);
  const [status, setStatus] = useState(null);
  const [query, setQuery] = useState("");
  const month = day.slice(0, 7);

  const records = useServerData(async () => (await getAttendanceMonth(month)).data.data, { initialData: [], deps: [month], pollMs: 60 * 1000 });
  const nameOf = (record) => record.employeeId?.name || nameById.get(String(record.employeeId?._id || record.employeeId)) || "—";
  const ofDay = (records.data || []).filter((record) => recordDayKey(record) === day);
  const needle = query.trim().toLowerCase();
  const rows = ofDay
    .filter((record) => !status || record.status === status)
    .filter((record) => !needle || nameOf(record).toLowerCase().includes(needle))
    .sort((a, b) => nameOf(a).localeCompare(nameOf(b)));

  return (
    <Screen onRefresh={records.refetch} refreshing={records.isRefreshing} testID="attendance-office-screen">
      <ScreenHeader
        title={t("Attendance")}
        subtitle={can(permissions, "attendance", "view_all") ? t("Everyone") : t("Your team")}
        onBack={() => navigation.goBack()}
      />
      <DayBar
        dayKey={day}
        todayKey={today}
        maxKey={today}
        onChange={(key) => {
          setStatus(null);
          setDay(key);
        }}
        testID="attendance-day"
      />

      <View style={styles.counts}>
        {STATUSES.map((s) => {
          const tone = TONES[STATUS_TONES.attendance[s.value]];
          const count = ofDay.filter((record) => record.status === s.value).length;
          const selected = status === s.value;
          return (
            <Pressable
              key={s.value}
              onPress={() => setStatus(selected ? null : s.value)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${t(s.label)}: ${count}`}
              style={[styles.count, { backgroundColor: tone.bg, borderColor: selected ? tone.fg : tone.border }, selected && styles.selected]}
              testID={`attendance-count-${s.value}`}
            >
              <Text style={[typography.title, { color: tone.fg }]}>{count}</Text>
              <Text style={[typography.small, styles.countLabel, { color: tone.fg }]} numberOfLines={1}>
                {t(s.label)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {ofDay.length > 5 ? <TextField value={query} onChangeText={setQuery} placeholder={t("Search by name")} accessibilityLabel={t("Search by name")} testID="attendance-search" /> : null}

      <ListState
        isLoading={records.isLoading}
        error={records.error}
        onRetry={records.refetch}
        isEmpty={rows.length === 0}
        emptyText={ofDay.length ? t("None match.") : t("Nothing recorded on this day.")}
        skeleton="team"
        testID="attendance-list"
      />

      {rows.map((record) => (
        <Card key={record._id} testID={`attendance-row-${record._id}`}>
          <View style={styles.row}>
            <Text style={[typography.body, styles.name]} numberOfLines={1}>
              {nameOf(record)}
            </Text>
            <StatusPill label={LABEL[record.status] ? t(LABEL[record.status]) : record.status} tone={STATUS_TONES.attendance[record.status] || "neutral"} />
          </View>
          <Text style={[typography.small, styles.sub]}>
            {[
              record.checkIn?.time ? t("In {time}", { time: formatClockTime(record.checkIn.time) }) : null,
              record.checkOut?.time ? t("Out {time}", { time: formatClockTime(record.checkOut.time) }) : record.checkIn?.time ? t("still on shift") : null,
              record.isManuallyAdjusted ? t("corrected") : null,
            ]
              .filter(Boolean)
              .join(" · ") || "—"}
          </Text>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  counts: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md },
  count: { flex: 1, minHeight: 64, borderRadius: radius.lg, borderWidth: 1, padding: spacing.sm, justifyContent: "center" },
  selected: { borderWidth: 2 },
  countLabel: { fontWeight: "600" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  name: { flex: 1, fontWeight: "700" },
  sub: { marginTop: spacing.xs, color: colors.textSecondary },
});

export default AttendanceOfficeScreen;
