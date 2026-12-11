import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, layout, radius, spacing, typography } from "../theme";
import { TONES } from "../theme/tones";

/**
 * One row in a list (2026-12-11, redesign B1): an icon in a soft tone circle,
 * a title, an optional line under it, and on the right either the caller's
 * `right` (a count, a tag) or a chevron when the row opens something. At
 * least 64dp tall — a whole row is one big tap target.
 */
function ListItem({ icon, tone = "info", title, subtitle, right, onPress, testID, style }) {
  const palette = TONES[tone] || TONES.info;
  const body = (
    <>
      {icon ? (
        <View style={[styles.icon, { backgroundColor: palette.bg, borderColor: palette.border }]}>
          <Ionicons name={icon} size={24} color={palette.fg} />
        </View>
      ) : null}
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
      {onPress ? <Ionicons name="chevron-forward" size={22} color={colors.textSecondary} /> : null}
    </>
  );

  if (!onPress) {
    return (
      <View style={[styles.row, style]} testID={testID}>
        {body}
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      style={({ pressed }) => [styles.row, pressed && styles.pressed, style]}
      testID={testID}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: layout.listItem,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
  },
  pressed: { opacity: 0.85 },
  icon: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  text: { flex: 1 },
  title: { ...typography.body, fontWeight: "700" },
  subtitle: { ...typography.small, marginTop: 2 },
});

export default ListItem;
