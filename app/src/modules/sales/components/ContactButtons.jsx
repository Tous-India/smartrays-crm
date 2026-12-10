import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, radius, spacing, typography } from "../../../theme";
import { TONES } from "../../../theme/tones";
import { dialable, whatsappUrl } from "../sales.utils";
import { t } from "../../../i18n";

/**
 * Call and WhatsApp, side by side, big enough for a thumb (2026-12-10).
 * `onCalled` runs after the dialer opens — the lead screen uses it to ask
 * how the call went.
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
        <Ionicons name="call" size={22} color="#ffffff" />
        <Text style={[typography.body, styles.callText]}>{t("Call")}</Text>
      </Pressable>
      {chat ? (
        <Pressable
          onPress={() => Linking.openURL(chat)}
          accessibilityRole="button"
          accessibilityLabel={t("WhatsApp {phone}", { phone })}
          style={({ pressed }) => [styles.button, styles.chat, pressed && styles.pressed]}
          testID={`${testID}-whatsapp`}
        >
          <Ionicons name="logo-whatsapp" size={22} color={TONES.success.fg} />
          <Text style={[typography.body, styles.chatText]}>{t("WhatsApp")}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A round call button for list rows. */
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
      <Ionicons name="call" size={20} color={TONES.success.fg} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.md, marginTop: spacing.md },
  button: {
    flex: 1,
    minHeight: 52,
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  call: { backgroundColor: colors.brandNavy },
  callText: { color: "#ffffff", fontWeight: "700" },
  chat: { backgroundColor: TONES.success.bg, borderWidth: 1, borderColor: TONES.success.border },
  chatText: { color: TONES.success.fg, fontWeight: "700" },
  round: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: TONES.success.bg,
    borderWidth: 1,
    borderColor: TONES.success.border,
  },
  pressed: { opacity: 0.8 },
});

export default ContactButtons;
