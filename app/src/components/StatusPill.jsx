import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, radius, spacing, typography } from "../theme";

/**
 * A small status chip — the app's version of the web's AntD Tag. `tone`
 * picks the colour: neutral (grey), success (green), danger (red), warning
 * (amber), info (blue). The words are the caller's.
 *
 * Every chip carries an icon for its tone (2026-12-08): a tick for done, a
 * cross for refused, a clock for waiting, an arrow for in hand — so the
 * status reads without the words. `icon` overrides it.
 */
const TONES = {
  neutral: { backgroundColor: colors.brandPanelAlt, color: colors.textLabel, icon: "ellipse-outline" },
  success: { backgroundColor: colors.brandGreen, color: colors.textOnBrand, icon: "checkmark-circle" },
  danger: { backgroundColor: colors.dangerBg, color: colors.danger, icon: "close-circle" },
  warning: { backgroundColor: "#fff7e6", color: "#ad6800", icon: "time" },
  // Assigned / On the way (2026-10-23) — in hand, nothing wrong.
  info: { backgroundColor: "#e8eef8", color: colors.brandNavy, icon: "arrow-forward-circle" },
};

function StatusPill({ label, tone = "neutral", icon, style, testID }) {
  const palette = TONES[tone] || TONES.neutral;

  return (
    <View style={[styles.pill, { backgroundColor: palette.backgroundColor }, style]}>
      <Ionicons name={icon || palette.icon} size={16} color={palette.color} />
      <Text style={[styles.text, { color: palette.color }]} testID={testID}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
    alignSelf: "flex-start",
  },
  text: { ...typography.small, fontWeight: "600" },
});

export default StatusPill;
