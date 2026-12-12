import { Linking, Pressable, Share, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Card from "../../../components/Card";
import { complaintFormUrl, complaintShareText } from "../complaints.utils";
import { colors, radius, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * "Share complaint link" (2026-10-23) — the ONE public complaint form, sent
 * on WhatsApp, by SMS, or through the phone's share sheet (which also has
 * Copy). Free: each opens the phone's own app with the message ready.
 * Hidden when the build has no WEB_APP_URL to link to.
 */
function ShareComplaintLink() {
  const url = complaintFormUrl();
  if (!url) return null;
  const text = complaintShareText(url);

  const options = [
    { key: "whatsapp", label: "WhatsApp", icon: "logo-whatsapp", run: () => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`) },
    { key: "sms", label: "SMS", icon: "chatbubble-outline", run: () => Linking.openURL(`sms:?body=${encodeURIComponent(text)}`) },
    { key: "more", label: t("More / Copy"), icon: "share-social-outline", run: () => Share.share({ message: text }) },
  ];

  return (
    <Card testID="share-complaint-link">
      <Text style={typography.heading}>{t("Share complaint link")}</Text>
      <Text style={[typography.small, styles.line]}>{t("Customers tell us about a problem — or a new requirement — without logging in.")}</Text>
      <View style={styles.row}>
        {options.map((option) => (
          <Pressable
            key={option.key}
            onPress={() => option.run().catch(() => {})}
            accessibilityRole="button"
            accessibilityLabel={t("Share on {app}", { app: option.label })}
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            testID={`share-${option.key}`}
          >
            <Ionicons name={option.icon} size={20} color={colors.brandNavy} />
            <Text style={styles.buttonText}>{option.label}</Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  line: { marginTop: spacing.xs },
  row: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  button: {
    flex: 1,
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingHorizontal: spacing.xs,
  },
  buttonText: { ...typography.caption, fontWeight: "600", color: colors.brandNavy, textAlign: "center" },
  pressed: { opacity: 0.85 },
});

export default ShareComplaintLink;
