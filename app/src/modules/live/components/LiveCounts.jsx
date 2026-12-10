import { Pressable, StyleSheet, Text, View } from "react-native";
import { COUNTED, liveLabel } from "../live.utils";
import { TONES } from "../../../theme/tones";
import { colors, radius, spacing } from "../../../theme";

/**
 * The counts at the top (2026-10-23; restyled 2026-12-10 as the CRM's status
 * tiles): Moving · Stationary · At site · Offline · Location off ·
 * Disconnected, three to a row, each in its status's colour — tap to show
 * only those people, tap again to show everyone.
 */
function LiveCounts({ counts, meta, filter, onFilter }) {
  return (
    <View style={styles.grid} testID="live-counts">
      {COUNTED.map((key) => {
        const active = filter === key;
        const tone = TONES[meta[key]?.tone] || TONES.neutral;
        const count = counts?.[key] ?? 0;
        return (
          <Pressable
            key={key}
            onPress={() => onFilter(active ? null : key)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${meta[key]?.label ? liveLabel(meta[key].label) : key}: ${count}`}
            style={[styles.tile, { backgroundColor: tone.bg, borderColor: active ? tone.fg : tone.border }, active && styles.tileActive]}
            testID={`live-count-${key}`}
          >
            <View style={styles.top}>
              <View style={[styles.dot, { backgroundColor: tone.solid }]} />
              <Text style={[styles.count, { color: tone.fg }]}>{count}</Text>
            </View>
            <Text style={[styles.label, { color: tone.fg }]} numberOfLines={2}>
              {meta[key]?.label ? liveLabel(meta[key].label) : key}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tile: {
    flexGrow: 1,
    flexBasis: "30%",
    minHeight: 72,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    justifyContent: "center",
  },
  tileActive: { borderWidth: 2 },
  top: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  dot: { width: 10, height: 10, borderRadius: 5 },
  count: { fontSize: 24, fontWeight: "700", color: colors.textPrimary },
  label: { fontSize: 14, fontWeight: "600" },
});

export default LiveCounts;
