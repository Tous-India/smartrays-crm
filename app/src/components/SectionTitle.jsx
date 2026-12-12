import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, layout, spacing, typography } from "../theme";

/**
 * A section heading inside a screen (2026-12-12, app redesign v2): 16
 * semibold, sentence case, with an optional link on the right ("See all").
 * `action` is `{ label, onPress, testID }`.
 */
function SectionTitle({ title, action, style, testID }) {
  return (
    <View style={[styles.row, style]} testID={testID}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {action ? (
        <Pressable onPress={action.onPress} accessibilityRole="button" hitSlop={8} style={styles.action} testID={action.testID}>
          <Text style={styles.actionText}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", marginBottom: spacing.sm, minHeight: 32 },
  title: { ...typography.heading, flex: 1 },
  action: { minHeight: layout.minTap, justifyContent: "center", marginVertical: -spacing.sm, paddingLeft: spacing.md },
  actionText: { ...typography.small, color: colors.brandNavy, fontWeight: "600" },
});

export default SectionTitle;
