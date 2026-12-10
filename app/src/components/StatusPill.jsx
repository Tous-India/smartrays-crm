import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { radius, spacing, typography } from "../theme";
import { TONES as PALETTE } from "../theme/tones";

/**
 * A small status chip — the app's version of the web's AntD Tag. `tone`
 * picks the colour: neutral (grey), success (green), danger (red), warning
 * (amber), info (blue). The words are the caller's.
 *
 * Every chip carries an icon for its tone (2026-12-08): a tick for done, a
 * cross for refused, a clock for waiting, an arrow for in hand — so the
 * status reads without the words. `icon` overrides it.
 *
 * 2026-12-10 (app redesign): the colours are the CRM's own tones
 * (theme/tones.js = the web's tokens), soft background + strong text +
 * outline, exactly like the web's status tags.
 */
const ICONS = {
  neutral: "ellipse-outline",
  success: "checkmark-circle",
  danger: "close-circle",
  warning: "time",
  info: "arrow-forward-circle",
  progress: "navigate-circle",
  accent: "airplane",
  teal: "chatbubble-ellipses",
  orange: "flag",
};

const TONES = Object.fromEntries(
  Object.entries(PALETTE).map(([name, tone]) => [
    name,
    { backgroundColor: tone.bg, borderColor: tone.border, color: tone.fg, icon: ICONS[name] || "ellipse-outline" },
  ])
);

function StatusPill({ label, tone = "neutral", icon, style, testID }) {
  const palette = TONES[tone] || TONES.neutral;

  return (
    <View style={[styles.pill, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }, style]}>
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
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  text: { ...typography.small, fontWeight: "600" },
});

export default StatusPill;
