import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import Button from "../../../components/Button";
import ScreenHeader from "../../../components/ScreenHeader";
import Illustration from "../../../components/Illustration";
import LinkText from "../../../components/LinkText";
import ErrorBanner from "../../../components/ErrorBanner";
import { getLocationConfig } from "../locationApi";
import { recordDisclosureAnswer, requestTrackingPermissions } from "../tracking.service";
import { CAPTURE_MODES, SCREENS } from "../../../constants/screens.constants";
import { DISCLOSURE_ANSWERS } from "../../../constants/tracking.constants";
import { PERMISSION_STATUS } from "../../../utils/permissions.utils";
import { messageFromError } from "../../../utils/apiError.utils";
import { colors, radius, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * The prominent in-app disclosure Google Play requires before background
 * location is requested (app-plan.md §4.1): its own full screen, the app's
 * own words, an explicit accept. Shown once, the first time the employee
 * taps Check in, BEFORE any OS dialog. "Continue" walks the permission
 * sequence; "Not now" leaves check-in available with tracking off, and the
 * shift card says so.
 *
 * The figures are quotes of the server's rules, not rules of their own: the
 * cadence comes from GET /location/config, the retention window is the
 * decided ping TTL (up to 47 days after capture for a late upload).
 *
 * The answer is recorded on the server (`POST /location/consent`, final-
 * plan.md §7.73) with the version of this text, the app version and the
 * install's device id, and cached on the device; a change to this text bumps
 * DISCLOSURE_VERSION and everyone is asked again.
 */
function TrackingDisclosureScreen({ navigation, route }) {
  // `afterwards: "back"` (2026-10-23): opened from an OPEN shift to turn
  // tracking on — return Home, never to the check-in camera.
  const backToShift = route?.params?.afterwards === "back";
  const [intervalMinutes, setIntervalMinutes] = useState(null);
  const [isWorking, setIsWorking] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    getLocationConfig()
      .then((response) => setIntervalMinutes(Number(response.data.data.pingIntervalMinutes)))
      .catch(() => setIntervalMinutes(null));
  }, []);

  function goToCheckIn() {
    if (backToShift) {
      navigation.goBack();
      return;
    }
    navigation.replace(SCREENS.CAPTURE, { mode: CAPTURE_MODES.CHECK_IN });
  }

  async function handleContinue() {
    if (isWorking) {
      return;
    }

    setIsWorking(true);
    setNotice(null);

    try {
      await recordDisclosureAnswer(DISCLOSURE_ANSWERS.GRANTED);
      const granted = await requestTrackingPermissions();

      if (granted.fine !== PERMISSION_STATUS.GRANTED || granted.background !== PERMISSION_STATUS.GRANTED) {
        setNotice(
          t(
            "Location was not allowed for all the time, so your shift will not be tracked. You can still check in; the shift card shows how to turn tracking on."
          )
        );
        setIsWorking(false);
        return;
      }

      goToCheckIn();
    } catch (error) {
      setNotice(messageFromError(error, t("Your answer could not be recorded. Check your connection and try again.")));
      setIsWorking(false);
    }
  }

  async function handleNotNow() {
    if (isWorking) {
      return;
    }

    setIsWorking(true);
    setNotice(null);

    try {
      await recordDisclosureAnswer(DISCLOSURE_ANSWERS.DECLINED);
      goToCheckIn();
    } catch (error) {
      setNotice(messageFromError(error, t("Your answer could not be recorded. Check your connection and try again.")));
      setIsWorking(false);
    }
  }

  const howOften = intervalMinutes
    ? t("One position about every {minutes} minutes.", { minutes: intervalMinutes })
    : t("One position a few times an hour.");

  return (
    <Screen testID="tracking-disclosure-screen">
      <View style={styles.picture}>
        <Illustration icon="location-outline" />
      </View>
      <ScreenHeader title={t("Smartrays tracks your location during your shift")} subtitle={t("Please read this before you check in.")} />

      <View style={styles.card}>
        <Row label={t("What is collected")}>{t("Your phone's location (GPS position and its accuracy).")}</Row>
        <Row label={t("When")}>
          {t(
            "Only while you are checked in — including when the app is closed or your screen is off. Tracking starts when you check in and stops when you check out. It never runs when you are not on a shift."
          )}
        </Row>
        <Row label={t("How often")}>{howOften}</Row>
        <Row label={t("Who can see it")}>{t("Your manager and the company's admins, on the team map.")}</Row>
        <Row label={t("How long it is kept")}>{t("Up to 47 days, then deleted automatically.")}</Row>
      </View>

      <ErrorBanner message={notice} testID="tracking-disclosure-notice" />

      {notice && !notice.includes(t("Your answer could not be recorded. Check your connection and try again.")) ? (
        <Button title={t("Check in without tracking")} icon="finger-print-outline" size="lg" onPress={goToCheckIn} testID="tracking-disclosure-proceed" />
      ) : (
        <Button title={t("Continue")} icon="checkmark-circle-outline" size="lg" onPress={handleContinue} loading={isWorking} testID="tracking-disclosure-continue" />
      )}

      <View style={styles.footer}>
        <LinkText title={t("Not now")} onPress={handleNotNow} testID="tracking-disclosure-not-now" />
      </View>
    </Screen>
  );
}

function Row({ label, children }) {
  return (
    <View style={styles.row}>
      <Text style={typography.label}>{label}</Text>
      <Text style={[typography.body, styles.rowText]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  picture: { marginBottom: spacing.lg },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  row: { marginBottom: spacing.lg },
  rowText: { marginTop: spacing.xs },
  footer: { marginTop: spacing.lg, alignItems: "center" },
});

export default TrackingDisclosureScreen;
