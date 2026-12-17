import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, spacing } from "../../../theme";

/**
 * A big coloured picture button (2026-12-08, tap-only app): one icon you can
 * recognise from across the room and one or two words under it. The colour
 * and the picture are enough on their own; the words help whoever reads.
 * `badge` puts a count in the corner (unread notifications).
 */
export const TILE_COLORS = {
  green: "#1d8343",
  red: "#c62828",
  blue: "#1565c0",
  orange: "#e8710a",
  grey: "#546e7a",
  purple: "#6a1b9a",
  teal: "#00796b",
  navy: colors.brandNavy,
};

function BigTile({ icon, label, color = "navy", onPress, disabled = false, busy = false, badge, style, iconSize = 72, testID }) {
  const background = TILE_COLORS[color] || color;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      style={({ pressed }) => [styles.tile, { backgroundColor: background }, pressed && styles.pressed, (disabled || busy) && styles.disabled, style]}
      testID={testID}
    >
      <Ionicons name={icon} size={iconSize} color={colors.textOnBrand} />
      <Text style={styles.label} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
        {label}
      </Text>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 99 ? "99+" : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.md,
    gap: spacing.sm,
    minHeight: 120,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.5 },
  label: { fontSize: 24, fontWeight: "800", color: colors.textOnBrand, textAlign: "center" },
  badge: {
    position: "absolute",
    top: 10,
    right: 10,
    minWidth: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  badgeText: { fontSize: 18, fontWeight: "800", color: "#c62828" },
});

export default BigTile;
