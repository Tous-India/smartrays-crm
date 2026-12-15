import { Linking, Pressable, StyleSheet, Text } from "react-native";
import { colors, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * The proof of a payment (owner, 15 Dec 2026), a photo or a PDF: opened by the
 * phone. The link is the server's, signed and short-lived. Nothing for a
 * payment without one.
 */
function PaymentProofLink({ payment }) {
  if (!payment?.proofUrl) return null;
  return (
    <Pressable
      onPress={() => Linking.openURL(payment.proofUrl).catch(() => {})}
      accessibilityRole="link"
      hitSlop={12}
      style={styles.link}
      testID={`payment-proof-${payment._id}`}
    >
      <Text style={styles.text}>{t("View proof")}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { alignSelf: "flex-start", paddingVertical: spacing.xs },
  text: { ...typography.small, color: colors.brandNavy, fontWeight: "600" },
});

export default PaymentProofLink;
