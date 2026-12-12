import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, layout, radius, spacing, typography } from "../../../theme";
import { dialable, whatsappUrl } from "../sales.utils";
import { t } from "../../../i18n";

/**
 * Call and WhatsApp, side by side (2026-12-10). 2026-12-12 (app redesign
 * v2): Call is the navy primary button, WhatsApp a white secondary button
 * with a navy icon — no green block. `onCalled` runs after the dialer opens
 * — the lead screen uses it to ask how the call went.
 */
function ContactButtons({ phone, onCalled, testID = "contact" }) {
  if (!phone) return null;
  const chat = whatsappUrl(phone);

  const call = () => {
    Linking.openURL(`tel:${dialable(phone)}`);
    onCalled?.();
  };

  return (
    <View style={styles.row}>
      <Pressable
        onPress={call}
        accessibilityRole="button"
        accessibilityLabel={t("Call {phone}", { phone })}
        style={({ pressed }) => [styles.button, styles.call, pressed && styles.pressed]}
        testID={`${testID}-call`}
      >
        <Ionicons name="call-outline" size={20} color={colors.textOnBrand} />
        <Text style={[styles.text, styles.callText]}>{t("Call")}</Text>
      </Pressable>
      {chat ? (
        <Pressable
          onPress={() => Linking.openURL(chat)}
          accessibilityRole="button"
          accessibilityLabel={t("WhatsApp {phone}", { phone })}
          style={({ pressed }) => [styles.button, styles.chat, pressed && styles.pressed]}
          testID={`${testID}-whatsapp`}
        >
          <Ionicons name="logo-whatsapp" size={20} color={colors.brandNavy} />
          <Text style={[styles.text, styles.chatText]}>{t("WhatsApp")}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A round call button for list rows: a navy icon on the soft navy tint. */
export function CallIconButton({ phone, testID }) {
  if (!phone) return null;
  return (
    <Pressable
      onPress={() => Linking.openURL(`tel:${dialable(phone)}`)}
      accessibilityRole="button"
      accessibilityLabel={t("Call {phone}", { phone })}
      hitSlop={6}
      style={({ pressed }) => [styles.round, pressed && styles.pressed]}
      testID={testID}
    >
      <Ionicons name="call-outline" size={20} color={colors.brandNavy} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.md, marginTop: spacing.md },
  button: {
    flex: 1,
    minHeight: layout.button,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  text: { ...typography.button },
  call: { backgroundColor: colors.action, borderColor: colors.action },
  callText: { color: colors.textOnBrand },
  chat: { backgroundColor: colors.card, borderColor: colors.inputBorder },
  chatText: { color: colors.brandNavy },
  round: {
    width: layout.minTap,
    height: layout.minTap,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.navyTint,
  },
  pressed: { opacity: 0.85 },
});

export default ContactButtons;
