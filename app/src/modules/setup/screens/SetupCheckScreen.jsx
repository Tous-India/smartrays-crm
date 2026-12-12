import { useCallback, useEffect, useState } from "react";
import { AppState, Pressable, StyleSheet, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Button from "../../../components/Button";
import AlertCard from "../../../components/AlertCard";
import Card from "../../../components/Card";
import Chip from "../../../components/Chip";
import Illustration from "../../../components/Illustration";
import ListGroup from "../../../components/ListGroup";
import ListRow from "../../../components/ListRow";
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
import { colors, layout, radius, spacing } from "../../../theme";

/**
 * Setup check (2026-12-08): every setting the shift needs, as a light —
 * green when right, red when not — each with its own fix button, so an
 * office person can check a phone in seconds. Read from the phone each time
 * the screen opens or the app comes back from a settings page.
 *
 * Restyled 2026-12-12 (app redesign v2): a white card with a small
 * illustration and the summary (a green "Phone is ready" chip, or an amber
 * alert with the count), the settings as rows (a "Done" chip, or an outlined
 * Fix button), and ONE navy button: Run setup again.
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
      <ScreenHeader title={t("Setup check")} onBack={() => navigation.goBack()} />

      {state ? (
        problems ? (
          <AlertCard tone="warning" text={t("{count} to fix", { count: problems })} testID="setup-check-problems" />
        ) : (
          <Card testID="setup-check-all-ok" style={styles.readyCard}>
            <Illustration icon="shield-checkmark-outline" size={72} />
            <Chip label={t("Phone is ready")} tone="success" style={styles.readyChip} />
          </Card>
        )
      ) : null}

      <ListGroup>
        {rows.map((row) => (
          <ListRow
            key={row.key}
            icon={row.look.icon}
            title={row.label}
            testID={`setup-check-${row.key}`}
            right={
              row.ok ? (
                <Chip label={t("Done")} tone="success" />
              ) : (
                <View style={styles.fixes}>
                  <Button title={t("Fix")} icon="build-outline" variant="secondary" onPress={() => run(row.key, row.fix)} disabled={busyKey !== null} style={styles.fix} testID={`setup-fix-${row.key}`} />
                  {row.confirm ? (
                    <Pressable
                      onPress={() => run(row.key, confirmBrandSetting)}
                      accessibilityRole="button"
                      accessibilityLabel={t("I did it")}
                      style={({ pressed }) => [styles.confirm, pressed && styles.pressed]}
                      testID={`setup-confirm-${row.key}`}
                    >
                      <Ionicons name="checkmark" size={20} color={colors.brandNavy} />
                    </Pressable>
                  ) : null}
                </View>
              )
            }
          />
        ))}
      </ListGroup>

      <Button
        title={t("Run setup again")}
        icon="refresh-outline"
        size="lg"
        onPress={() => navigation.navigate(SCREENS.SETUP_WIZARD, { fromCheck: true })}
        testID="setup-check-run-again"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  readyCard: { alignItems: "center", gap: spacing.md },
  readyChip: { alignSelf: "center" },
  fixes: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  fix: { paddingHorizontal: spacing.md },
  confirm: {
    width: layout.minTap,
    height: layout.minTap,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { backgroundColor: colors.pressed },
});

export default SetupCheckScreen;
