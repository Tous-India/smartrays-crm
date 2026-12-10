import { StyleSheet, Text, View } from "react-native";
import { colors, spacing, typography } from "../theme";
import { INK } from "../theme/tones";

/**
 * Simple horizontal bars for a phone (2026-12-10, app redesign): a label, a
 * bar scaled to the largest value, and the value written out — readable
 * without a chart library or a legend.
 */
function BarList({ rows, color, max, testID }) {
  const biggest = max || Math.max(1, ...rows.map((row) => Number(row.value) || 0));

  return (
    <View testID={testID}>
      {rows.map((row) => (
        <View key={row.key} style={styles.row} testID={testID ? `${testID}-${row.key}` : undefined}>
          <View style={styles.top}>
            <Text style={[typography.small, styles.label]} numberOfLines={1}>
              {row.label}
            </Text>
            <Text style={[typography.small, styles.value]}>{row.display ?? row.value}</Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.bar, { width: `${Math.min(100, Math.max(row.value > 0 ? 2 : 0, (row.value / biggest) * 100))}%`, backgroundColor: row.color || color }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: spacing.xs },
  top: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm, marginBottom: 2 },
  label: { flex: 1, color: colors.textPrimary, fontWeight: "600" },
  value: { color: colors.textLabel, fontWeight: "700" },
  track: { height: 10, borderRadius: 5, backgroundColor: INK[100], overflow: "hidden" },
  bar: { height: 10, borderRadius: 5 },
});

export default BarList;
