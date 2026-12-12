import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import ListState from "../../../components/ListState";
import StatusPill from "../../../components/StatusPill";
import useServerData from "../../../hooks/useServerData";
import useLiveMeta from "../hooks/useLiveMeta";
import { getDayTimeline } from "../api/liveApi";
import { detailLine, liveLabel, todayKey } from "../live.utils";
import { t } from "../../../i18n";
import { formatDate, formatTime } from "../../../utils/date.utils";
import { TONES } from "../../../theme/tones";
import { colors, layout, radius, spacing, typography } from "../../../theme";

/** "2026-12-10" moved by `days`, as a key — whole days, no time zone in play. */
export function shiftDayKey(key, days) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function dayTitle(key, today) {
  if (key === today) return t("Today");
  if (key === shiftDayKey(today, -1)) return t("Yesterday");
  return formatDate(`${key}T12:00:00`);
}

/**
 * One person's day — their location history (2026-10-23; restyled
 * 2026-12-10, app redesign phase A). Their status now, then the day as a
 * timeline — "9:40 checked in → 10:05 moving → 10:50 at Sharma Residence →
 * 12:10 location off" — in the CRM's status colours. ‹ › step back through
 * earlier days (GET /location/timeline?date=); never past today.
 */
function PersonDayScreen({ navigation, route }) {
  const { person } = route.params;
  const meta = useLiveMeta();
  const today = todayKey();
  const [dayKey, setDayKey] = useState(today);
  const day = useServerData(async () => (await getDayTimeline(person.employeeId, dayKey)).data.data, { deps: [person.employeeId, dayKey] });
  const status = meta[person.status] ?? { label: person.status, tone: "neutral" };
  const isToday = dayKey === today;
  const entries = day.data?.entries || [];

  return (
    <Screen onRefresh={day.refetch} refreshing={day.isRefreshing} testID="person-day-screen">
      <ScreenHeader title={person.name} subtitle={t("Location history")} onBack={() => navigation.goBack()} />

      <Card>
        <StatusPill
          label={`${liveLabel(status.label)}${person.since ? ` · ${t("since {time}", { time: formatTime(person.since) })}` : ""}`}
          tone={status.tone}
        />
        {detailLine(person) ? <Text style={styles.line}>{detailLine(person)}</Text> : null}
        <View style={styles.facts}>
          {typeof person.battery === "number" ? (
            <Text style={[typography.small, person.batteryLow && styles.warn]}>
              {t("Battery {battery} %", { battery: person.battery })}
              {person.charging ? ` ${t("(charging)")}` : ""}
            </Text>
          ) : null}
          {person.lastPingAt ? <Text style={typography.small}>{t("Last update {time}", { time: formatTime(person.lastPingAt) })}</Text> : null}
        </View>
      </Card>

      <View style={styles.dayBar}>
        <Pressable
          onPress={() => setDayKey(shiftDayKey(dayKey, -1))}
          accessibilityRole="button"
          accessibilityLabel={t("Day before")}
          style={styles.dayButton}
          testID="person-day-prev"
        >
          <Ionicons name="chevron-back" size={24} color={colors.brandNavy} />
        </Pressable>
        <Text style={styles.dayTitle} testID="person-day-title">
          {dayTitle(dayKey, today)}
        </Text>
        <Pressable
          onPress={() => setDayKey(shiftDayKey(dayKey, 1))}
          disabled={isToday}
          accessibilityRole="button"
          accessibilityLabel={t("Next day")}
          accessibilityState={{ disabled: isToday }}
          style={[styles.dayButton, isToday && styles.dayButtonOff]}
          testID="person-day-next"
        >
          <Ionicons name="chevron-forward" size={24} color={isToday ? colors.textMuted : colors.brandNavy} />
        </Pressable>
      </View>

      <ListState
        isLoading={day.isLoading}
        error={day.error}
        onRetry={day.refetch}
        isEmpty={Boolean(day.data) && entries.length === 0}
        emptyText={isToday ? t("Nothing recorded today.") : t("Nothing recorded on this day.")}
        testID="person-day-timeline"
      />
      {entries.length > 0 ? (
        <Card style={styles.timeline}>
          {entries.map((entry, index) => {
            // The status colour is the small dot only; the words stay ink.
            const tone = TONES[meta[entry.status]?.tone] || TONES.info;
            const last = index === entries.length - 1;
            return (
              <View key={`${entry.at}-${entry.status}-${index}`} style={styles.step} testID={`person-day-step-${index}`}>
                <Text style={styles.time}>{formatTime(entry.at)}</Text>
                <View style={styles.rail}>
                  <View style={[styles.stepDot, { backgroundColor: tone.solid, borderColor: tone.bg }]} />
                  {!last ? <View style={styles.railLine} /> : null}
                </View>
                <Text style={styles.stepLabel}>{liveLabel(entry.label)}</Text>
              </View>
            );
          })}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { ...typography.body, marginTop: spacing.sm },
  facts: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginTop: spacing.sm },
  warn: { color: TONES.warning.fg, fontWeight: "600" },
  dayBar: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  dayButton: { width: layout.minTap, height: layout.minTap, alignItems: "center", justifyContent: "center" },
  dayButtonOff: { opacity: 0.5 },
  dayTitle: { ...typography.heading, flex: 1, textAlign: "center" },
  timeline: { paddingVertical: spacing.md },
  step: { flexDirection: "row", alignItems: "stretch", gap: spacing.md, minHeight: 48 },
  time: { ...typography.small, width: 72, textAlign: "right", paddingTop: 2 },
  rail: { width: 16, alignItems: "center" },
  stepDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, marginTop: 3 },
  railLine: { flex: 1, width: 2, backgroundColor: colors.cardBorder, marginVertical: 2 },
  stepLabel: { ...typography.bodyStrong, flex: 1, paddingTop: 1, paddingBottom: spacing.md },
});

export default PersonDayScreen;
