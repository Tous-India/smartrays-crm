import { StyleSheet, Text, View } from "react-native";
import { radius, spacing, typography } from "../theme";
import { TONES } from "../theme/tones";

/**
 * A status chip (2026-12-12, app redesign v2) — the web's status Tag: soft
 * tone background, strong tone text, thin outline, and a small dot so the
 * colour still reads at a glance. Colours are ONLY for status (green done,
 * amber waiting, red problem, blue in hand, grey not started), from
 * theme/tones.js = the web's tokens. `icon` is accepted for old callers and
 * ignored: the dot is the one marker.
 */
function Chip({ label, tone = "neutral", palette: custom, style, testID }) {
  // `palette` ({ bg, border, fg, solid }) overrides the tone: the pastel lead chips (15 Dec 2026).
  const palette = custom || TONES[tone] || TONES.neutral;

  return (
    <View style={[styles.chip, { backgroundColor: palette.bg, borderColor: palette.border }, style]}>
      <View style={[styles.dot, { backgroundColor: palette.solid }]} />
      <Text style={[styles.text, { color: palette.fg }]} numberOfLines={1} testID={testID}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
    alignSelf: "flex-start",
    maxWidth: "100%",
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  text: { ...typography.caption, fontWeight: "600", flexShrink: 1 },
});

export default Chip;
