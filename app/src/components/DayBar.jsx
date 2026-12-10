import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, radius, spacing, typography } from "../theme";
import { INK } from "../theme/tones";
import { formatDate } from "../utils/date.utils";
import { t } from "../i18n";

/** "YYYY-MM-DD" moved by whole days (calendar arithmetic, no time zones). */
export function addDaysToKey(key, days) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function title(key, today) {
  if (key === today) return t("Today");
  if (key === addDaysToKey(today, -1)) return t("Yesterday");
  if (key === addDaysToKey(today, 1)) return t("Tomorrow");
  return formatDate(`${key}T12:00:00`);
}

/**
 * Previous day · the day · next day (2026-12-10, app redesign), with
 * 48-pixel arrows. `maxKey` stops Next (e.g. no future days); omit it to
 * allow looking ahead.
 */
function DayBar({ dayKey, todayKey, onChange, maxKey, testID = "day" }) {
  const atEnd = maxKey ? dayKey >= maxKey : false;

  return (
    <View style={styles.bar}>
      <Pressable
        onPress={() => onChange(addDaysToKey(dayKey, -1))}
        accessibilityRole="button"
        accessibilityLabel={t("Day before")}
        style={styles.arrow}
        testID={`${testID}-prev`}
      >
        <Ionicons name="chevron-back" size={24} color={colors.brandNavy} />
      </Pressable>
      <Pressable onPress={() => onChange(todayKey)} accessibilityRole="button" style={styles.middle} testID={`${testID}-title`}>
        <Text style={[typography.body, styles.title]}>{title(dayKey, todayKey)}</Text>
      </Pressable>
      <Pressable
        onPress={() => onChange(addDaysToKey(dayKey, 1))}
        disabled={atEnd}
        accessibilityRole="button"
        accessibilityLabel={t("Next day")}
        accessibilityState={{ disabled: atEnd }}
        style={[styles.arrow, atEnd && styles.off]}
        testID={`${testID}-next`}
      >
        <Ionicons name="chevron-forward" size={24} color={colors.brandNavy} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.md,
    padding: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: INK[200],
    backgroundColor: "#ffffff",
  },
  arrow: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: INK[100] },
  off: { opacity: 0.35 },
  middle: { flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center" },
  title: { fontWeight: "700", color: colors.textPrimary },
});

export default DayBar;
