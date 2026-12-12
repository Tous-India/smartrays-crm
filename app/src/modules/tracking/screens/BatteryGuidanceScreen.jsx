import { Linking, StyleSheet, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Button from "../../../components/Button";
import Checklist from "../../../components/Checklist";
import Illustration from "../../../components/Illustration";
import LinkText from "../../../components/LinkText";
import { getOemGuidance } from "../oem.utils";
import * as tracking from "../trackingAdapter";
import { TRACKING_FLAGS } from "../../../constants/tracking.constants";
import { openAppSettings } from "../../../utils/permissions.utils";
import { spacing } from "../../../theme";
import { t } from "../../../i18n";

/**
 * "Keep tracking alive on this phone" (app-plan.md §1.4) — shown once, after
 * the first successful check-in on a flagged manufacturer. Each step is the
 * vendor's own menu wording; the buttons open the settings and let the user
 * choose. Deliberately NOT the REQUEST_IGNORE_BATTERY_OPTIMIZATIONS dialog
 * (Play restricts it): the system's own battery-optimisation list is opened
 * instead, where the user picks the app themselves.
 *
 * Restyled 2026-12-12 (app redesign v2): a small illustration, the steps as a
 * numbered checklist, ONE navy button (battery settings), app settings
 * outlined.
 */
function BatteryGuidanceScreen({ navigation }) {
  const guidance = getOemGuidance();

  async function handleDone() {
    await tracking.setFlag(TRACKING_FLAGS.BATTERY_GUIDANCE, `done|${new Date().toISOString()}`);
    navigation.goBack();
  }

  function openBatterySettings() {
    Linking.sendIntent("android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS").catch(() => openAppSettings());
  }

  return (
    <Screen testID="battery-guidance-screen">
      <View style={styles.picture}>
        <Illustration icon="battery-charging-outline" />
      </View>
      <ScreenHeader
        title={t("Keep tracking alive on this phone")}
        subtitle={
          guidance
            ? t("{brand} phones stop background apps to save battery, which would end your shift tracking without telling anyone. Three settings keep it running.", { brand: guidance.label })
            : t("Some phones stop background apps to save battery, which would end your shift tracking without telling anyone. Three settings keep it running.")
        }
      />

      {guidance && guidance.steps.length > 0 ? <Checklist steps={guidance.steps.map((step) => ({ key: step, title: t(step) }))} /> : null}

      <Button title={t("Open battery settings")} icon="battery-charging-outline" size="lg" onPress={openBatterySettings} testID="battery-open-settings" />
      <Button title={t("Open app settings")} icon="settings-outline" variant="secondary" size="lg" onPress={openAppSettings} testID="battery-open-app-settings" style={styles.secondButton} />

      <View style={styles.footer}>
        <LinkText title={t("Done")} onPress={handleDone} testID="battery-done" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  picture: { marginBottom: spacing.lg },
  secondButton: { marginTop: spacing.sm },
  footer: { marginTop: spacing.lg, alignItems: "center" },
});

export default BatteryGuidanceScreen;
