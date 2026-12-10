import { useEffect } from "react";
import { AppState, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { checkForUpdate, downloadPageUrl, useUpdateStore } from "../modules/update/updateCheck";
import { colors, radius, spacing, typography } from "../theme";
import { t } from "../i18n";

/**
 * "New version available — Update" (2026-12-10). Checks on launch and when
 * the app returns to the front once a day has passed (see updateCheck.js).
 * Sits at the bottom so it never covers a screen's header or main button;
 * the cross hides it until the next check. Never blocks the app.
 */
function UpdateNotice() {
  const available = useUpdateStore((state) => state.available);
  const dismissed = useUpdateStore((state) => state.dismissed);
  const dismiss = useUpdateStore((state) => state.dismiss);

  useEffect(() => {
    checkForUpdate({ force: true });
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        checkForUpdate();
      }
    });

    return () => subscription.remove();
  }, []);

  if (!available || dismissed) {
    return null;
  }

  const url = downloadPageUrl();

  return (
    <View style={styles.wrap} pointerEvents="box-none" testID="update-notice">
      <View style={styles.banner}>
        <Ionicons name="cloud-download-outline" size={22} color={colors.textOnBrand} />
        <Text style={styles.title} numberOfLines={2}>
          {t("New version available")}
        </Text>
        <Pressable
          onPress={() => {
            dismiss();
            if (url) {
              Linking.openURL(url);
            }
          }}
          accessibilityRole="button"
          style={styles.update}
          testID="update-notice-open"
        >
          <Text style={styles.updateText}>{t("Update")}</Text>
        </Pressable>
        <Pressable onPress={dismiss} accessibilityRole="button" accessibilityLabel={t("Dismiss")} hitSlop={8} style={styles.close} testID="update-notice-dismiss">
          <Ionicons name="close" size={20} color={colors.textOnBrand} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", bottom: 88, left: 0, right: 0, paddingHorizontal: spacing.md, zIndex: 9 },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.brandNavy,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    elevation: 6,
  },
  title: { ...typography.body, flex: 1, color: colors.textOnBrand, fontWeight: "600" },
  update: { backgroundColor: colors.textOnBrand, borderRadius: radius.md, paddingHorizontal: spacing.md, minHeight: 40, justifyContent: "center" },
  updateText: { ...typography.body, color: colors.brandNavy, fontWeight: "700" },
  close: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
});

export default UpdateNotice;
