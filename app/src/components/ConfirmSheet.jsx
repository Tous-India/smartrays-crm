import { Pressable, StyleSheet, Text, View } from "react-native";
import BottomSheet from "./BottomSheet";
import PrimaryButton from "./PrimaryButton";
import { colors, spacing, typography } from "../theme";
import { TONES } from "../theme/tones";
import { t } from "../i18n";

/**
 * "Are you sure?" for money (2026-12-10, app redesign phase D): every action
 * that moves or settles money asks first, showing the amount large and who
 * it is for. `tone` colours the confirm button (danger for Reject).
 */
function ConfirmSheet({ visible, title, amount, lines = [], confirmTitle, confirmIcon = "checkmark-circle", tone, busy, onConfirm, onCancel, children, testID = "confirm" }) {
  const palette = tone ? TONES[tone] : null;

  return (
    <BottomSheet
      visible={visible}
      title={title}
      onClose={onCancel}
      testID={testID}
      footer={
        <View style={styles.footer}>
          <Pressable onPress={onCancel} accessibilityRole="button" style={styles.cancel} testID={`${testID}-cancel`}>
            <Text style={[typography.body, styles.cancelText]}>{t("Cancel")}</Text>
          </Pressable>
          <PrimaryButton
            title={confirmTitle}
            icon={confirmIcon}
            onPress={onConfirm}
            loading={busy}
            style={[styles.confirm, palette && { backgroundColor: palette.solid }]}
            testID={`${testID}-yes`}
          />
        </View>
      }
    >
      {amount ? <Text style={[typography.title, styles.amount]}>{amount}</Text> : null}
      {lines.filter(Boolean).map((line) => (
        <Text key={line} style={[typography.body, styles.line]}>
          {line}
        </Text>
      ))}
      {children}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  amount: { fontFamily: "Inter", fontSize: 24, lineHeight: 40, color: colors.textPrimary, marginBottom: spacing.sm },
  line: { color: colors.textLabel, marginBottom: spacing.xs },
  footer: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  cancel: { minHeight: 52, paddingHorizontal: spacing.lg, justifyContent: "center" },
  cancelText: { color: colors.brandNavy, fontWeight: "700" },
  confirm: { flex: 1 },
});

export default ConfirmSheet;
