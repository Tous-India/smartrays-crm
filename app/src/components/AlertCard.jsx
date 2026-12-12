import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, layout, radius, spacing, typography } from "../theme";
import { TONES } from "../theme/tones";

/**
 * A slim alert (2026-12-12, app redesign v2, owner's spec) — not a red
 * block: a white card with a 4dp coloured left border (amber `warning` or
 * red `danger`), a small icon, one line, and an optional text button
 * ("Check out", "Turn on"). Shown only when something needs doing.
 */
function AlertCard({ tone = "warning", icon = "alert-circle-outline", text, actionLabel, onAction, actionTestID, testID }) {
  const color = (TONES[tone] || TONES.warning).solid;

  return (
    <View style={[styles.card, { borderLeftColor: color }]} testID={testID} accessibilityRole="alert">
      <Ionicons name={icon} size={20} color={color} />
      <Text style={styles.text}>{text}</Text>
      {actionLabel ? (
        <Pressable onPress={onAction} accessibilityRole="button" hitSlop={8} style={styles.action} testID={actionTestID}>
          <Text style={styles.actionText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: layout.minTap,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderLeftWidth: 4,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  text: { ...typography.small, color: colors.textPrimary, flex: 1 },
  action: { minHeight: layout.minTap, justifyContent: "center", paddingHorizontal: spacing.md },
  actionText: { ...typography.small, color: colors.brandNavy, fontWeight: "600" },
});

export default AlertCard;
