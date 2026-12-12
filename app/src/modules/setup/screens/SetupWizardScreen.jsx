import { useCallback, useEffect, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import StickyFooter from "../../../components/StickyFooter";
import Button from "../../../components/Button";
import Chip from "../../../components/Chip";
import Checklist from "../../../components/Checklist";
import Illustration from "../../../components/Illustration";
import {
  allowCamera,
  allowLocation,
  allowNotifications,
  confirmBrandSetting,
  markSetupDone,
  openBatterySettings,
  openLocationSwitch,
  readPhoneSetup,
} from "../phoneSetup";
import { SETUP_LOOK, TRACKING_ONLY_ITEMS, isUntrackedRole } from "../setupItems";
import useSessionStore from "../../../store/sessionStore";
import { LANGUAGES, chooseLanguage, t, useLanguage } from "../../../i18n";
import { confirmDone } from "../../../feedback/feedback";
import { openAppSettings } from "../../../utils/permissions.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { colors, layout, radius, spacing, typography } from "../../../theme";

/**
 * First-time setup (2026-12-08, owner's brief): page by page, ideally
 * done once by an office person with the phone in hand —
 *
 *   language → camera → location "Allow all the time" → notifications →
 *   battery → (the phone brand's own setting, on brands that need it) → done
 *
 * Each page: the picture, one or two words, ONE line saying why, one button
 * that asks or opens the right settings page, and "Done" when it is done
 * (read back from the phone each time the app comes back to the front).
 * "Next" always works — a phone can be finished later from
 * Me → Setup check. Location goes through the Google Play disclosure screen
 * first, as before.
 *
 * Restyled 2026-12-12 (app redesign v2): a clean white card per page with a
 * small navy illustration, the steps as a numbered checklist, ONE navy
 * button; progress dots in navy and grey; Back / Next (or Later, outlined)
 * in the bottom bar.
 */
function SetupWizardScreen({ navigation, route }) {
  const fromCheck = Boolean(route.params?.fromCheck);
  const home = route.params?.home || SCREENS.FIELD_HOME;
  const language = useLanguage();
  const [state, setState] = useState(null);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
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

  const pages = ["language", "camera", "location", "notifications", "battery", ...(state?.oem ? ["brand"] : []), "done"].filter(
    (name) => !(untracked && TRACKING_ONLY_ITEMS.includes(name))
  );
  const page = pages[Math.min(index, pages.length - 1)];

  async function run(action) {
    setBusy(true);
    try {
      await action();
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  async function finish() {
    await markSetupDone();
    confirmDone(t("Phone is ready"), { spoken: t("Your phone is ready"), afterLeaving: true });
    if (fromCheck && navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.reset({ index: 0, routes: [{ name: home }] });
    }
  }

  const okFor = {
    camera: state?.camera,
    location: state ? state.location && state.locationAlways && state.locationOn : undefined,
    notifications: state?.notifications,
    battery: state?.battery,
    brand: state?.oemConfirmed,
  };

  const ready = Boolean(okFor[page]) || page === "language";

  return (
    <Screen
      centered
      testID={`setup-wizard-${page}`}
      footer={
        <StickyFooter>
          <View style={styles.footerRow}>
            {index > 0 ? (
              <Pressable
                onPress={() => setIndex(index - 1)}
                style={({ pressed }) => [styles.back, pressed && styles.backPressed]}
                accessibilityRole="button"
                accessibilityLabel={t("Back")}
                testID="setup-back"
              >
                <Ionicons name="arrow-back" size={24} color={colors.brandNavy} />
              </Pressable>
            ) : null}
            {page === "done" ? (
              <Button title={t("Start")} icon="checkmark-circle-outline" size="lg" onPress={finish} style={styles.next} testID="setup-finish" />
            ) : (
              <Button
                title={ready ? t("Next") : t("Later")}
                icon="arrow-forward"
                size="lg"
                // The page's own button is the one primary; until it is done, Later is outlined.
                variant={ready ? "primary" : "secondary"}
                onPress={() => setIndex(index + 1)}
                style={styles.next}
                testID="setup-next"
              />
            )}
          </View>
        </StickyFooter>
      }
    >
      <View style={styles.dots}>
        {pages.map((name, dotIndex) => (
          <View key={name} style={[styles.dot, dotIndex < index && styles.dotDone, dotIndex === index && styles.dotNow]} />
        ))}
      </View>

      {page === "language" ? (
        <LanguagePage language={language} />
      ) : page === "done" ? (
        <DonePage okFor={okFor} pages={pages} />
      ) : (
        <View style={styles.card}>
          <Illustration icon={SETUP_LOOK[page].icon} />
          <Text style={styles.title}>{page === "brand" && state?.oem ? state.oem.label : SETUP_LOOK[page].title()}</Text>
          <Text style={styles.why}>{SETUP_LOOK[page].why()}</Text>

          {okFor[page] ? (
            <View style={styles.okRow} testID={`setup-ok-${page}`}>
              <Chip label={t("Done")} tone="success" />
            </View>
          ) : (
            <PageAction page={page} state={state} busy={busy} run={run} navigation={navigation} />
          )}
        </View>
      )}
    </Screen>
  );
}

function LanguagePage({ language }) {
  return (
    <View style={styles.card}>
      <Illustration icon="language-outline" />
      <Text style={styles.title}>{t("Language")}</Text>
      <View style={styles.languages} accessibilityRole="radiogroup">
        {[
          { value: LANGUAGES.HI, label: "हिंदी" },
          { value: LANGUAGES.EN, label: "English" },
        ].map((option) => {
          const chosen = language === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => chooseLanguage(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: chosen }}
              style={({ pressed }) => [styles.languageButton, chosen && styles.languageChosen, pressed && styles.backPressed]}
              testID={`setup-language-${option.value}`}
            >
              <Text style={[styles.languageText, chosen && styles.languageTextChosen]}>{option.label}</Text>
              <Ionicons name={chosen ? "radio-button-on" : "radio-button-off"} size={24} color={chosen ? colors.brandNavy : colors.textMuted} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function PageAction({ page, state, busy, run, navigation }) {
  if (page === "camera") {
    return <Button title={t("Allow")} icon="camera-outline" size="lg" loading={busy} onPress={() => run(allowCamera)} style={styles.action} testID="setup-allow-camera" />;
  }

  if (page === "location") {
    if (state && !state.locationOn) {
      return <Button title={t("Turn on location")} icon="location-outline" size="lg" onPress={() => run(openLocationSwitch)} style={styles.action} testID="setup-location-switch" />;
    }
    return (
      <Button
        title={t("Allow all the time")}
        icon="location-outline"
        size="lg"
        loading={busy}
        onPress={() =>
          run(async () => {
            if ((await allowLocation()) === "disclosure") {
              navigation.navigate(SCREENS.TRACKING_DISCLOSURE, { afterwards: "back" });
            }
          })
        }
        style={styles.action}
        testID="setup-allow-location"
      />
    );
  }

  if (page === "notifications") {
    return <Button title={t("Allow")} icon="notifications-outline" size="lg" loading={busy} onPress={() => run(allowNotifications)} style={styles.action} testID="setup-allow-notifications" />;
  }

  if (page === "battery") {
    return (
      <>
        <Button title={t("Allow")} icon="battery-charging-outline" size="lg" onPress={() => run(openBatterySettings)} style={styles.action} testID="setup-open-battery" />
        <Text style={styles.hint}>{t("Then tap \"Allow\". If a list opens: find Smartrays, choose \"Not optimised\".")}</Text>
      </>
    );
  }

  // The brand's own switch: no API reads it, so the person says it is done.
  return (
    <>
      {(state?.oem?.steps || []).length > 0 ? (
        <Checklist steps={state.oem.steps.map((step) => ({ key: step, title: t(step) }))} style={styles.steps} />
      ) : null}
      <Button title={t("Open app settings")} icon="settings-outline" size="lg" onPress={() => run(openAppSettings)} style={styles.action} testID="setup-open-app-settings" />
      <Button title={t("I did it")} icon="checkmark-circle-outline" variant="secondary" size="lg" onPress={() => run(confirmBrandSetting)} style={styles.action} testID="setup-brand-done" />
    </>
  );
}

function DonePage({ okFor, pages }) {
  const items = pages.filter((name) => SETUP_LOOK[name]);
  const allOk = items.every((name) => okFor[name]);

  return (
    <View style={styles.card}>
      <Illustration icon={allOk ? "checkmark-done-outline" : "alert-circle-outline"} />
      <Text style={styles.title}>{allOk ? t("Phone is ready") : t("Some items still to do")}</Text>
      <Checklist
        steps={items.map((name) => ({ key: name, title: SETUP_LOOK[name].title(), done: Boolean(okFor[name]) }))}
        style={styles.steps}
      />
      {!allOk ? <Text style={styles.why}>{t("You can finish these later in Me → Setup check.")}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: "row", justifyContent: "center", gap: spacing.sm, marginBottom: spacing.xl },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.inputBorder },
  dotDone: { backgroundColor: colors.brandNavy },
  dotNow: { width: 24, backgroundColor: colors.brandNavy },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: spacing.xl,
    gap: spacing.lg,
    alignItems: "center",
  },
  // Stretched: a centred, wrapping Text on Android can be measured one line
  // short at large font and lose its last line.
  title: { ...typography.title, alignSelf: "stretch", textAlign: "center" },
  why: { ...typography.body, alignSelf: "stretch", color: colors.textSecondary, textAlign: "center" },
  hint: { ...typography.small, alignSelf: "stretch", textAlign: "center" },
  okRow: { minHeight: layout.minTap, justifyContent: "center" },
  action: { alignSelf: "stretch" },
  steps: { alignSelf: "stretch", marginBottom: 0 },
  languages: { alignSelf: "stretch", gap: spacing.sm },
  languageButton: {
    minHeight: layout.listItem,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.card,
  },
  languageChosen: { backgroundColor: colors.navyTint, borderColor: colors.brandNavy },
  languageText: { ...typography.bodyStrong },
  languageTextChosen: { color: colors.brandNavy, fontWeight: "600" },
  footerRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  back: {
    width: layout.buttonLarge,
    height: layout.buttonLarge,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  backPressed: { backgroundColor: colors.pressed },
  next: { flex: 1 },
});

export default SetupWizardScreen;
