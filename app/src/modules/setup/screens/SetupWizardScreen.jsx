import { useCallback, useEffect, useState } from "react";
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@react-native-vector-icons/ionicons";
import SetupPicture from "../components/SetupPicture";
import PrimaryButton from "../../../components/PrimaryButton";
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
import { colors, spacing } from "../../../theme";

/**
 * First-time setup (2026-12-08, owner's brief): picture by picture, ideally
 * done once by an office person with the phone in hand —
 *
 *   language → camera → location "Allow all the time" → notifications →
 *   battery → (the phone brand's own setting, on brands that need it) → done
 *
 * Each page: the picture, one or two words, ONE line saying why, one button
 * that asks or opens the right settings page, and a big green tick when it
 * is done (read back from the phone each time the app comes back to the
 * front). "Next" always works — a phone can be finished later from
 * Me → Setup check. Location goes through the Google Play disclosure screen
 * first, as before.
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

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]} testID={`setup-wizard-${page}`}>
      <View style={styles.dots}>
        {pages.map((name, dotIndex) => (
          <View key={name} style={[styles.dot, dotIndex === index && styles.dotNow, dotIndex < index && styles.dotDone]} />
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {page === "language" ? (
          <LanguagePage language={language} />
        ) : page === "done" ? (
          <DonePage okFor={okFor} pages={pages} />
        ) : (
          <View style={styles.page}>
            <SetupPicture icon={SETUP_LOOK[page].icon} color={SETUP_LOOK[page].color} ok={okFor[page]} size={160} />
            <Text style={styles.title}>{page === "brand" && state?.oem ? state.oem.label : SETUP_LOOK[page].title()}</Text>
            <Text style={styles.why}>{SETUP_LOOK[page].why()}</Text>

            {okFor[page] ? (
              <View style={styles.okRow} testID={`setup-ok-${page}`}>
                <Ionicons name="checkmark-circle" size={44} color="#1d8343" />
                <Text style={styles.okText}>{t("Done")}</Text>
              </View>
            ) : (
              <PageAction page={page} state={state} busy={busy} run={run} navigation={navigation} />
            )}
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {index > 0 ? (
          <Pressable onPress={() => setIndex(index - 1)} style={styles.back} accessibilityRole="button" accessibilityLabel={t("Back")} testID="setup-back">
            <Ionicons name="arrow-back" size={34} color={colors.textPrimary} />
          </Pressable>
        ) : null}
        {page === "done" ? (
          <PrimaryButton title={t("Start")} icon="checkmark-circle" size="large" onPress={finish} style={styles.next} testID="setup-finish" />
        ) : (
          <PrimaryButton
            title={okFor[page] || page === "language" ? t("Next") : t("Later")}
            icon="arrow-forward"
            size="large"
            onPress={() => setIndex(index + 1)}
            style={[styles.next, (okFor[page] || page === "language") && styles.nextReady]}
            testID="setup-next"
          />
        )}
      </View>
    </SafeAreaView>
  );
}

function LanguagePage({ language }) {
  return (
    <View style={styles.page}>
      <SetupPicture icon="language" color="#1565c0" size={160} />
      <View style={styles.languages}>
        {[
          { value: LANGUAGES.HI, label: "हिंदी" },
          { value: LANGUAGES.EN, label: "English" },
        ].map((option) => (
          <Pressable
            key={option.value}
            onPress={() => chooseLanguage(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: language === option.value }}
            style={[styles.languageButton, language === option.value && styles.languageChosen]}
            testID={`setup-language-${option.value}`}
          >
            <Text style={[styles.languageText, language === option.value && styles.languageTextChosen]}>{option.label}</Text>
            {language === option.value ? <Ionicons name="checkmark-circle" size={36} color={colors.textOnBrand} /> : null}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function PageAction({ page, state, busy, run, navigation }) {
  if (page === "camera") {
    return <PrimaryButton title={t("Allow")} icon="camera" size="large" loading={busy} onPress={() => run(allowCamera)} style={styles.action} testID="setup-allow-camera" />;
  }

  if (page === "location") {
    if (state && !state.locationOn) {
      return <PrimaryButton title={t("Turn on location")} icon="location" size="large" onPress={() => run(openLocationSwitch)} style={styles.action} testID="setup-location-switch" />;
    }
    return (
      <PrimaryButton
        title={t("Allow all the time")}
        icon="location"
        size="large"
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
    return <PrimaryButton title={t("Allow")} icon="notifications" size="large" loading={busy} onPress={() => run(allowNotifications)} style={styles.action} testID="setup-allow-notifications" />;
  }

  if (page === "battery") {
    return (
      <>
        <PrimaryButton title={t("Allow")} icon="battery-charging" size="large" onPress={() => run(openBatterySettings)} style={styles.action} testID="setup-open-battery" />
        <Text style={styles.hint}>{t("Then tap \"Allow\". If a list opens: find Smartrays, choose \"Not optimised\".")}</Text>
      </>
    );
  }

  // The brand's own switch: no API reads it, so the person says it is done.
  return (
    <>
      {(state?.oem?.steps || []).map((step, stepIndex) => (
        <Text key={step} style={styles.brandStep}>
          {`${stepIndex + 1}. ${t(step)}`}
        </Text>
      ))}
      <PrimaryButton title={t("Open app settings")} icon="settings" size="large" onPress={() => run(openAppSettings)} style={styles.action} testID="setup-open-app-settings" />
      <PrimaryButton title={t("I did it")} icon="checkmark-circle" size="large" onPress={() => run(confirmBrandSetting)} style={[styles.action, styles.nextReady]} testID="setup-brand-done" />
    </>
  );
}

function DonePage({ okFor, pages }) {
  const items = pages.filter((name) => SETUP_LOOK[name]);
  const allOk = items.every((name) => okFor[name]);

  return (
    <View style={styles.page}>
      <SetupPicture icon={allOk ? "checkmark-done" : "alert"} color={allOk ? "#1d8343" : "#e8710a"} size={160} />
      <Text style={styles.title}>{allOk ? t("Phone is ready") : t("Some items still to do")}</Text>
      <View style={styles.summary}>
        {items.map((name) => (
          <View key={name} style={styles.summaryRow}>
            <SetupPicture icon={SETUP_LOOK[name].icon} color={SETUP_LOOK[name].color} ok={Boolean(okFor[name])} size={56} />
            <Text style={styles.summaryText}>{SETUP_LOOK[name].title()}</Text>
          </View>
        ))}
      </View>
      {!allOk ? <Text style={styles.why}>{t("You can finish these later in Me → Setup check.")}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  dots: { flexDirection: "row", justifyContent: "center", gap: 8, paddingTop: spacing.lg },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.inputBorder },
  dotNow: { width: 32, backgroundColor: colors.brandNavy },
  dotDone: { backgroundColor: "#1d8343" },
  body: { flexGrow: 1, padding: spacing.xl, justifyContent: "center" },
  page: { alignItems: "center", gap: spacing.lg },
  // Stretched: a centred, wrapping Text on Android can be measured one line
  // short at large font and lose its last line.
  title: { alignSelf: "stretch", fontSize: 30, fontWeight: "800", color: colors.textPrimary, textAlign: "center" },
  why: { alignSelf: "stretch", fontSize: 20, color: colors.textLabel, textAlign: "center", lineHeight: 28 },
  hint: { alignSelf: "stretch", fontSize: 17, color: colors.textSecondary, textAlign: "center" },
  okRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  okText: { fontSize: 26, fontWeight: "800", color: "#1d8343" },
  action: { alignSelf: "stretch" },
  brandStep: { alignSelf: "stretch", fontSize: 17, color: colors.textPrimary, lineHeight: 24 },
  languages: { alignSelf: "stretch", gap: spacing.lg },
  languageButton: {
    minHeight: 96,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: colors.brandNavy,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    backgroundColor: colors.card,
  },
  languageChosen: { backgroundColor: colors.brandNavy },
  languageText: { fontSize: 34, fontWeight: "800", color: colors.brandNavy },
  languageTextChosen: { color: colors.textOnBrand },
  summary: { alignSelf: "stretch", gap: spacing.md },
  summaryRow: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  summaryText: { fontSize: 22, fontWeight: "700", color: colors.textPrimary },
  footer: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg },
  back: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: colors.brandPanelAlt },
  next: { flex: 1, backgroundColor: colors.textSecondary },
  nextReady: { backgroundColor: "#1d8343" },
});

export default SetupWizardScreen;
