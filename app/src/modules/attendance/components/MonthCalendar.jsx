import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing, typography } from "../../../theme";
import { TONES } from "../../../theme/tones";
import { isHindi, markT, t } from "../../../i18n";
import { weekdayShort } from "../../../utils/date.utils";

/**
 * My month at a glance (2026-10-23): one square per day, marked by the
 * status the server gave that day's record — present green, half day orange,
 * absent red, on leave purple, an open shift blue; Sundays and days with
 * nothing recorded stay plain. Tap a day to see only its records, tap it
 * again for the whole month. `weeks` comes from buildMonthDays.
 *
 * Restyled 2026-12-12 (app redesign v2): white day cells with a small status
 * dot (the web's status tones) instead of solid coloured squares; the chosen
 * day is navy, today has a navy outline.
 */
export const DAY_KINDS = {
  present: { label: markT("Present"), tone: "success" },
  half_day: { label: markT("Half day"), tone: "orange" },
  absent: { label: markT("Absent"), tone: "danger" },
  on_leave: { label: markT("On leave"), tone: "accent" },
  on_shift: { label: markT("On shift now"), tone: "info" },
  none: { label: markT("Nothing recorded"), tone: null },
  off: { label: markT("Sunday (weekly off)"), tone: null, text: colors.textSecondary },
  future: { label: "", tone: null, text: colors.disabled },
};

const LEGEND = ["present", "half_day", "absent", "on_leave", "on_shift"];
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
// Monday first; in Hindi the short names (सोम, मंगल…) — single letters mean nothing there.
const weekdayNames = () => (isHindi() ? [1, 2, 3, 4, 5, 6, 0].map(weekdayShort) : WEEKDAYS);

function MonthCalendar({ weeks, selectedDay, onSelectDay }) {
  return (
    <View testID="history-calendar">
      <View style={styles.week}>
        {weekdayNames().map((name, index) => (
          <Text key={`${name}-${index}`} style={styles.weekday}>
            {name}
          </Text>
        ))}
      </View>
      {weeks.map((week, weekIndex) => (
        <View key={weekIndex} style={styles.week}>
          {week.map((slot, index) => {
            if (!slot) return <View key={`blank-${index}`} style={styles.cell} />;
            const kind = DAY_KINDS[slot.kind];
            const selected = selectedDay === slot.day;
            return (
              <Pressable
                key={slot.day}
                onPress={() => onSelectDay(selected ? null : slot.day)}
                disabled={slot.records.length === 0}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${slot.day}${kind.label ? ` — ${t(kind.label)}` : ""}`}
                style={styles.cell}
                testID={`history-day-${slot.day}`}
              >
                <View style={[styles.square, slot.isToday && styles.today, selected && styles.selected]}>
                  <Text style={[styles.dayText, kind.text && { color: kind.text }, selected && styles.dayTextSelected]}>{slot.day}</Text>
                  {kind.tone ? <View style={[styles.dot, { backgroundColor: selected ? colors.textOnBrand : TONES[kind.tone].solid }]} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
      <View style={styles.legend}>
        {LEGEND.map((key) => (
          <View key={key} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: TONES[DAY_KINDS[key].tone].solid }]} />
            <Text style={typography.caption}>{t(DAY_KINDS[key].label)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: "row" },
  weekday: { flex: 1, textAlign: "center", ...typography.caption, fontWeight: "600", marginBottom: spacing.xs },
  cell: { flex: 1, aspectRatio: 1, padding: 2 },
  square: { flex: 1, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  today: { borderWidth: 1, borderColor: colors.brandNavy },
  selected: { backgroundColor: colors.brandNavy },
  dayText: { ...typography.small, fontWeight: "600", color: colors.textPrimary },
  dayTextSelected: { color: colors.textOnBrand },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 2 },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginTop: spacing.sm },
  legendItem: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
});

export default MonthCalendar;
