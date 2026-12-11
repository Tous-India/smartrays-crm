import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Button from "./Button";
import { colors, spacing, typography } from "../theme";

/**
 * "Nothing here" (2026-12-11, redesign B1): a soft picture, the caller's
 * words, and optionally one button to do something about it. Every list
 * draws this instead of a blank screen (via ListState).
 */
function EmptyState({ icon = "file-tray-outline", title, text, actionTitle, actionIcon, onAction, testID }) {
  return (
    <View style={styles.block} testID={testID}>
      <View style={styles.icon}>
        <Ionicons name={icon} size={32} color={colors.brandNavy} />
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
  block: { paddingVertical: spacing.xxl, alignItems: "center", gap: spacing.sm },
  icon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.navyTint, alignItems: "center", justifyContent: "center" },
  title: { ...typography.heading, textAlign: "center" },
  text: { ...typography.subtitle, textAlign: "center" },
  action: { marginTop: spacing.sm, alignSelf: "stretch" },
});

export default EmptyState;
