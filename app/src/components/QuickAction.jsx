import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, radius, spacing, typography } from "../theme";

/**
 * Quick actions (2026-12-12, app redesign v2) — the web dashboard's
 * shortcuts as a neat 4-column grid of small icon buttons: a 24px navy icon
 * in a 44dp light-navy circle, the label (12sp) under it. One colour for every action; the
 * whole cell (at least 80dp tall) is the tap target. `badge` is a count.
 *
 *   <QuickActionGrid actions={[{ key, icon, label, onPress, badge, testID }]} />
 */
export function QuickAction({ icon, label, onPress, badge, disabled = false, testID }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.cell, pressed && styles.pressed, disabled && styles.disabled]}
      testID={testID}
    >
      <View style={styles.icon}>
        <Ionicons name={icon} size={24} color={colors.brandNavy} />
        {badge ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge > 99 ? "99+" : badge}</Text>
          </View>
        ) : null}
      </View>
      {/* A phone set to large text grows these small labels a little, not past the 4-column grid. */}
      {/* One long word ("Complaints") shrinks to its line: Android would break it mid-word. */}
      <Text
        style={styles.label}
        numberOfLines={String(label).trim().includes(" ") ? 2 : 1}
        adjustsFontSizeToFit={!String(label).trim().includes(" ")}
        minimumFontScale={0.75}
        maxFontSizeMultiplier={1.15}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function QuickActionGrid({ actions, testID, style }) {
  const list = (actions || []).filter(Boolean);
  if (list.length === 0) return null;

  return (
    <View style={[styles.grid, style]} testID={testID}>
      {list.map(({ key, ...action }) => (
        <QuickAction key={key} {...action} />
      ))}
      {/* Keep the last row left-aligned: fill it with empty cells. */}
      {Array.from({ length: (4 - (list.length % 4)) % 4 }).map((_, index) => (
        <View key={`gap-${index}`} style={styles.cellGap} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    marginBottom: spacing.xl,
  },
  cell: { width: "25%", minHeight: 84, alignItems: "center", paddingVertical: spacing.sm, paddingHorizontal: 2, gap: 6, borderRadius: radius.md },
  cellGap: { width: "25%" },
  pressed: { backgroundColor: colors.pressed },
  disabled: { opacity: 0.5 },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.navyTint, alignItems: "center", justifyContent: "center" },
  label: { ...typography.caption, color: colors.textPrimary, fontWeight: "500", textAlign: "center" },
  badge: {
    position: "absolute",
    top: -4,
    right: -6,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: colors.danger,
    borderWidth: 2,
    borderColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontFamily: "Inter", fontSize: 12, lineHeight: 14, fontWeight: "700", color: colors.textOnBrand },
});

export default QuickActionGrid;
