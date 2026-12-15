import { StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing, typography } from "../theme";

/**
 * A group of form fields in one white card (2026-12-12, app redesign v2),
 * like the web's form sections: a short heading, an optional line saying
 * what the group is for, then the fields (labels above, see TextField).
 */
function FormSection({ title, description, children, style, onLayout, testID }) {
  return (
    <View style={[styles.card, style]} onLayout={onLayout} testID={testID}>
      {title ? (
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      {description ? <Text style={styles.description}>{description}</Text> : null}
      <View style={title || description ? styles.fields : null}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: spacing.lg,
    paddingBottom: spacing.xs,
    marginBottom: spacing.lg,
  },
  title: { ...typography.heading },
  description: { ...typography.small, marginTop: 2 },
  fields: { marginTop: spacing.lg },
});

export default FormSection;
