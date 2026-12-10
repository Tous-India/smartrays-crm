import { useCallback, useEffect, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import PrimaryButton from "../../../components/PrimaryButton";
import FieldHeader from "../../field/components/FieldHeader";
import {
  allowCamera,
  allowLocation,
  allowNotifications,
  confirmBrandSetting,
  openBatterySettings,
  openLocationSwitch,
  readPhoneSetup,
} from "../phoneSetup";
import { SETUP_LOOK, TRACKING_ONLY_ITEMS, isUntrackedRole } from "../setupItems";
import useSessionStore from "../../../store/sessionStore";
import { openAppSettings } from "../../../utils/permissions.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { t } from "../../../i18n";
import { colors, spacing } from "../../../theme";

/**
 * Setup check (2026-12-08): every setting the shift needs, as a light —
 * green when right, red when not — each with its own fix button, so an
 * office person can check a phone in seconds. Read from the phone each time
 * the screen opens or the app comes back from a settings page.
 */
function SetupCheckScreen({ navigation }) {
  const [state, setState] = useState(null);
  const [busyKey, setBusyKey] = useState(null);
  const untracked = isUntrackedRole(useSessionStore((session) => session.user?.role));

  const refresh = useCallback(async () => setState(await readPhoneSetup()), []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => next === "active" && refresh());
    return () => subscription.remove();
  }, [refresh]);

  async function run(key, action) {
    setBusyKey(key);
    try {
      await action();
    } finally {
      await refresh();
      setBusyKey(null);
    }
  }

  const allRows = state
    ? [
        { key: "camera", look: SETUP_LOOK.camera, label: t("Camera"), ok: state.camera, fix: allowCamera },
        { key: "location", look: SETUP_LOOK.location, label: t("Location allowed"), ok: state.location, fix: allowLocationOrDisclose },
        { key: "locationAlways", look: SETUP_LOOK.location, label: t("Location all the time"), ok: state.locationAlways, fix: allowLocationOrDisclose },
        { key: "locationOn", look: SETUP_LOOK.location, label: t("Location switched on"), ok: state.locationOn, fix: openLocationSwitch },
        { key: "notifications", look: SETUP_LOOK.notifications, label: t("Notifications"), ok: state.notifications, fix: allowNotifications },
        { key: "battery", look: SETUP_LOOK.battery, label: t("Battery"), ok: state.battery, fix: openBatterySettings },
        ...(state.oem
          ? [{ key: "brand", look: SETUP_LOOK.brand, label: `${state.oem.label}: ${t("auto-start")}`, ok: state.oemConfirmed, fix: openAppSettings, confirm: true }]
          : []),
      ]
    : [];
  const rows = untracked ? allRows.filter((row) => !TRACKING_ONLY_ITEMS.includes(row.key)) : allRows;

  async function allowLocationOrDisclose() {
    if ((await allowLocation()) === "disclosure") {
      navigation.navigate(SCREENS.TRACKING_DISCLOSURE, { afterwards: "back" });
    }
  }

  const problems = rows.filter((row) => !row.ok).length;

  return (
    <Screen onRefresh={refresh} refreshing={false} testID="setup-check-screen">
      <FieldHeader icon="shield-checkmark" title={t("Setup check")} color="#00897b" onBack={() => navigation.goBack()} />

      {state ? (
        <View style={[styles.summary, { backgroundColor: problems ? colors.danger : "#1d8343" }]} testID={problems ? "setup-check-problems" : "setup-check-all-ok"}>
          <Ionicons name={problems ? "alert-circle" : "checkmark-done-circle"} size={48} color={colors.textOnBrand} />
          <Text style={styles.summaryText}>{problems ? t("{count} to fix", { count: problems }) : t("Phone is ready")}</Text>
        </View>
      ) : null}

      {rows.map((row) => (
        <View key={row.key} style={styles.row} testID={`setup-check-${row.key}`}>
          <View style={[styles.light, { backgroundColor: row.ok ? "#1d8343" : colors.danger }]}>
            <Ionicons name={row.ok ? "checkmark" : "close"} size={30} color={colors.textOnBrand} />
          </View>
          <Ionicons name={row.look.icon} size={30} color={row.look.color} />
          <Text style={styles.label}>{row.label}</Text>
          {!row.ok ? (
            <View style={styles.fixes}>
              <Pressable
                onPress={() => run(row.key, row.fix)}
                disabled={busyKey !== null}
                accessibilityRole="button"
                accessibilityLabel={t("Fix")}
                style={styles.fix}
                testID={`setup-fix-${row.key}`}
              >
                <Ionicons name="build" size={22} color={colors.textOnBrand} />
                <Text style={styles.fixText}>{t("Fix")}</Text>
              </Pressable>
              {row.confirm ? (
                <Pressable
                  onPress={() => run(row.key, confirmBrandSetting)}
                  accessibilityRole="button"
                  accessibilityLabel={t("I did it")}
                  style={[styles.fix, styles.confirm]}
                  testID={`setup-confirm-${row.key}`}
                >
                  <Ionicons name="checkmark" size={22} color={colors.textOnBrand} />
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
      ))}

      <PrimaryButton
        title={t("Run setup again")}
        icon="refresh"
        onPress={() => navigation.navigate(SCREENS.SETUP_WIZARD, { fromCheck: true })}
        style={styles.again}
        testID="setup-check-run-again"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: "row", alignItems: "center", gap: spacing.md, borderRadius: 18, padding: spacing.lg, marginBottom: spacing.lg },
  summaryText: { flex: 1, fontSize: 24, fontWeight: "800", color: colors.textOnBrand },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
    minHeight: 72,
  },
  light: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  label: { flex: 1, fontSize: 17, fontWeight: "700", color: colors.textPrimary },
  fixes: { flexDirection: "row", gap: spacing.xs },
  fix: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.brandNavy, borderRadius: 12, paddingHorizontal: spacing.md, minHeight: 48 },
  confirm: { backgroundColor: "#1d8343", paddingHorizontal: spacing.sm },
  fixText: { fontSize: 17, fontWeight: "800", color: colors.textOnBrand },
  again: { marginTop: spacing.xl },
});

export default SetupCheckScreen;
