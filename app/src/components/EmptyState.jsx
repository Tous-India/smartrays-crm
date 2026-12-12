import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Button from "./Button";
import { colors, spacing, typography } from "../theme";

/**
 * "Nothing here" (2026-12-12, app redesign v2): a small navy icon in a soft
 * circle and one short line — calm, not a big picture. Optionally a title
 * above the line and one button to do something about it. `compact` for a
 * section on a longer screen (Home's "Today"). Every list draws this
 * instead of a blank screen (via ListState).
 */
function EmptyState({ icon = "file-tray-outline", title, text, actionTitle, actionIcon, onAction, compact = false, testID }) {
  return (
    <View style={[styles.block, compact && styles.compact]} testID={testID}>
      <View style={styles.icon}>
        <Ionicons name={icon} size={24} color={colors.brandNavy} />
      </View>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      {text ? <Text style={styles.text}>{text}</Text> : null}
      {actionTitle && onAction ? (
        <Button title={actionTitle} icon={actionIcon} variant="secondary" onPress={onAction} style={styles.action} testID={testID ? `${testID}-action` : undefined} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg, alignItems: "center", gap: spacing.sm },
  compact: { paddingVertical: spacing.lg, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.cardBorder, marginBottom: spacing.xl },
  icon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.navyTint, alignItems: "center", justifyContent: "center" },
  title: { ...typography.heading, textAlign: "center" },
  text: { ...typography.small, textAlign: "center" },
  action: { marginTop: spacing.sm, alignSelf: "stretch" },
});

export default EmptyState;
