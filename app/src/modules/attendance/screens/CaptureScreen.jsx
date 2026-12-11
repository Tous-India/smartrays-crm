import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { Camera, useCameraDevice } from "react-native-vision-camera";
import Screen from "../../../components/Screen";
import PrimaryButton from "../../../components/PrimaryButton";
import ErrorBanner from "../../../components/ErrorBanner";
import LinkText from "../../../components/LinkText";
import TextField from "../../../components/TextField";
import useIsOnline from "../../../hooks/useIsOnline";
import useLocationFix, { FIX_STATUS } from "../hooks/useLocationFix";
import { checkIn, checkOut } from "../api/attendanceApi";
import { compressPhoto, formatBytes } from "../photo.utils";
import { checkFace, faceCheckOf } from "../faceCheck";
import { formatAccuracy, isLateNow } from "../attendance.utils";
import { CAPTURE_MODES } from "../../../constants/screens.constants";
import { LOCATION_FIX_MAX_WAIT_MS } from "../../../constants/attendance.constants";
import { openLocationAccuracySettings, openLocationSettings } from "../../../utils/location.utils";
import {
  CAMERA_PERMISSION,
  PERMISSION_STATUS,
  openAppSettings,
  requestPermission,
} from "../../../utils/permissions.utils";
import { messageFromError } from "../../../utils/apiError.utils";
import { useRequestKeys } from "../../../api/sendOnce";
import { colors, radius, spacing, typography } from "../../../theme";
import { markT, t } from "../../../i18n";
import { confirmDone } from "../../../feedback/feedback";

/**
 * Check-in / check-out capture (app-plan.md §1.2): a live photo from the
 * in-app camera (front-facing, capture only — no gallery) and one fresh GPS
 * fix with its accuracy, sent together to the web's own endpoint. The
 * confirm button is enabled only when BOTH are present and the device is
 * online — the same both-or-nothing rule the web enforces, plus the "never
 * offline" rule for a state change (§3.3). Every permission outcome and
 * every way a fix can fail ends on this screen with words and a way out;
 * nothing hangs.
 */
const COPY = {
  [CAPTURE_MODES.CHECK_IN]: {
    title: markT("Check in"),
    confirm: markT("Check in"),
    done: markT("Checked in"),
    spoken: markT("Your check-in is done."),
    failed: markT("Could not check in — please try again."),
    icon: "finger-print",
  },
  [CAPTURE_MODES.CHECK_OUT]: {
    title: markT("Check out"),
    confirm: markT("Check out"),
    done: markT("Checked out"),
    spoken: markT("Your check-out is done."),
    failed: markT("Could not check out — please try again."),
    icon: "log-out-outline",
  },
};

const TIMEOUT_SECONDS = Math.round(LOCATION_FIX_MAX_WAIT_MS / 1000);

function CaptureScreen({ navigation, route }) {
  // Safe automatic retry (sendOnce.js): one ID per distinct request.
  const { keyFor } = useRequestKeys();
  const mode = route.params?.mode || CAPTURE_MODES.CHECK_IN;
  const copy = COPY[mode];
  const isFocused = useIsFocused();
  const isOnline = useIsOnline();
  const cameraRef = useRef(null);
  const frontDevice = useCameraDevice("front");
  const backDevice = useCameraDevice("back");
  const device = frontDevice || backDevice;

  const [cameraPermission, setCameraPermission] = useState(null);
  const location = useLocationFix({ auto: false });
  const requestLocation = location.request;
  const [photo, setPhoto] = useState(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [reason, setReason] = useState("");
  // Decided once, when the screen opens: after 10:00 a check-in needs a reason.
  const [needsLateReason] = useState(() => mode !== CAPTURE_MODES.CHECK_OUT && isLateNow());
  const isCheckOut = mode === CAPTURE_MODES.CHECK_OUT;

  const askForCamera = useCallback(async () => {
    setCameraPermission(await requestPermission(CAMERA_PERMISSION));
  }, []);

  // One permission dialog at a time. Two concurrent requests make Android
  // drop the second one unanswered, which React Native then reports as
  // "never ask again" for a permission the user was never shown. Camera
  // first, then the location fix — whatever the camera's answer was.
  useEffect(() => {
    let cancelled = false;

    askForCamera().finally(() => {
      if (!cancelled) {
        requestLocation();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [askForCamera, requestLocation]);

  async function handleTakePhoto() {
    if (!cameraRef.current || isCapturing) {
      return;
    }

    setIsCapturing(true);
    setErrorMessage(null);

    try {
      const file = await cameraRef.current.takePhoto({ flash: "off", enableShutterSound: false });
      const compressed = await compressPhoto(`file://${file.path}`);
      // The face count starts now, while the location is still being found;
      // it is read (at most FACE_CHECK_TIMEOUT_MS later) when sending.
      setPhoto({ ...compressed, faceCheck: checkFace(compressed.uri) });
    } catch (captureError) {
      setErrorMessage(t("Could not take the photo. Please try again."));
    } finally {
      setIsCapturing(false);
    }
  }

  const hasLocation = location.status === FIX_STATUS.FOUND && Boolean(location.coords);
  const hasReason = !needsLateReason || Boolean(reason.trim());
  const canConfirm = Boolean(photo) && hasLocation && isOnline && hasReason && !isSubmitting;

  async function handleConfirm() {
    if (!canConfirm) {
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const typed = reason.trim();
      const faceCheck = await faceCheckOf(photo);
      const payload = {
        coords: location.coords,
        photoUri: photo.uri,
        ...(faceCheck ? { faceCheck } : {}),
        ...(typed ? (isCheckOut ? { earlyReason: typed } : { lateReason: typed }) : {}),
      };

      if (mode === CAPTURE_MODES.CHECK_OUT) {
        await checkOut(payload, { requestKey: keyFor(`${mode}:${photo.uri}`) });
      } else {
        await checkIn(payload, { requestKey: keyFor(`${mode}:${photo.uri}`) });
      }

      navigation.goBack();
      confirmDone(t(copy.done), { spoken: t(copy.spoken), afterLeaving: true });
    } catch (submitError) {
      setErrorMessage(messageFromError(submitError, t(copy.failed)));
      setIsSubmitting(false);
    }
  }

  function blockingReason() {
    if (!isOnline) {
      return t("No connection — this needs the server.");
    }

    if (!photo && !hasLocation) {
      return t("Take a photo and wait for your location.");
    }

    if (!photo) {
      return t("Take a photo to continue.");
    }

    if (!hasLocation) {
      return t("Waiting for your location.");
    }

    if (!hasReason) {
      return t("Write why you are late to continue.");
    }

    return null;
  }

  return (
    <Screen testID={`capture-screen-${mode}`}>
      <Text style={typography.title}>{t(copy.title)}</Text>
      <Text style={[typography.subtitle, styles.subtitle]}>{t("A live photo and your location — both are required.")}</Text>

      <ErrorBanner message={errorMessage} testID="capture-error" />

      {/* --- Photo --- */}
      <Text style={typography.label}>{t("Photo")}</Text>
      <View style={styles.photoBox}>
        {photo ? (
          <Image source={{ uri: photo.uri }} style={styles.preview} resizeMode="cover" testID="capture-photo-preview" />
        ) : (
          <CameraArea
            cameraRef={cameraRef}
            device={device}
            isActive={isFocused && cameraPermission === PERMISSION_STATUS.GRANTED}
            permission={cameraPermission}
            onAskAgain={askForCamera}
          />
        )}
      </View>
      {photo ? (
        <View style={styles.photoRow}>
          <Text style={typography.small} testID="capture-photo-size">
            {t("Photo ready · {size}", { size: formatBytes(photo.sizeBytes) })}
          </Text>
          <LinkText title={t("Retake")} onPress={() => setPhoto(null)} testID="capture-retake" />
        </View>
      ) : (
        cameraPermission === PERMISSION_STATUS.GRANTED &&
        device && (
          <PrimaryButton
            title={t("Take photo")}
            icon="camera"
            onPress={handleTakePhoto}
            loading={isCapturing}
            testID="capture-take-photo"
            style={styles.photoButton}
          />
        )
      )}

      {/* --- Location --- */}
      <Text style={[typography.label, styles.sectionLabel]}>{t("Location")}</Text>
      <LocationStatus location={location} />

      {/* --- Reason (owner, 2026-12-11) --- */}
      {needsLateReason && (
        <TextField
          label={t("Why are you late?")}
          value={reason}
          onChangeText={setReason}
          placeholder={t("Reason for being late")}
          multiline
          maxLength={500}
          autoCapitalize="sentences"
          autoCorrect
          containerStyle={styles.reasonField}
          style={styles.reasonInput}
          testID="capture-late-reason"
        />
      )}
      {isCheckOut && (
        <TextField
          label={t("Leaving early? (optional)")}
          value={reason}
          onChangeText={setReason}
          placeholder={t("If you leave before 8½ hours, say why")}
          multiline
          maxLength={500}
          autoCapitalize="sentences"
          autoCorrect
          containerStyle={styles.reasonField}
          style={styles.reasonInput}
          testID="capture-early-reason"
        />
      )}

      {/* --- Confirm --- */}
      <PrimaryButton
        title={t(copy.confirm)}
        icon={copy.icon}
        onPress={handleConfirm}
        disabled={!canConfirm}
        loading={isSubmitting}
        testID="capture-confirm"
        style={styles.confirm}
      />
      {blockingReason() && (
        <Text style={styles.reason} testID="capture-blocking-reason">
          {blockingReason()}
        </Text>
      )}
      <View style={styles.footer}>
        <LinkText title={t("Cancel")} onPress={() => navigation.goBack()} testID="capture-cancel" />
      </View>
    </Screen>
  );
}

/** The camera preview, or the words for why there is none. */
function CameraArea({ cameraRef, device, isActive, permission, onAskAgain }) {
  if (permission === null) {
    return (
      <View style={styles.placeholder}>
        <ActivityIndicator color={colors.brandNavy} />
      </View>
    );
  }

  if (permission === PERMISSION_STATUS.BLOCKED) {
    return (
      <View style={styles.placeholder} testID="capture-camera-blocked">
        <Text style={[typography.body, styles.placeholderText]}>
          {t("Camera access is turned off for Smartrays. The photo is required, so please allow the camera in the app's settings and come back.")}
        </Text>
        <PrimaryButton title={t("Open settings")} icon="settings" onPress={openAppSettings} testID="capture-camera-settings" />
      </View>
    );
  }

  if (permission === PERMISSION_STATUS.DENIED) {
    return (
      <View style={styles.placeholder} testID="capture-camera-denied">
        <Text style={[typography.body, styles.placeholderText]}>
          {t("The photo proves you were there, so the camera is required to check in or out.")}
        </Text>
        <PrimaryButton title={t("Allow camera")} icon="camera" onPress={onAskAgain} testID="capture-camera-ask" />
      </View>
    );
  }

  if (!device) {
    return (
      <View style={styles.placeholder} testID="capture-camera-none">
        <Text style={[typography.body, styles.placeholderText]}>{t("No camera was found on this device.")}</Text>
      </View>
    );
  }

  return (
    <Camera ref={cameraRef} style={styles.preview} device={device} isActive={isActive} photo testID="capture-camera" />
  );
}

/** One line per fix state, with the action that state needs. */
function LocationStatus({ location }) {
  const { status, coords, elapsedSeconds = 0, accuracyOff } = location;

  if (status === FIX_STATUS.LOCATING || status === FIX_STATUS.IDLE) {
    return (
      <View testID="capture-location-locating">
        <View style={styles.locationRow}>
          <ActivityIndicator size="small" color={colors.brandNavy} />
          <Text style={[typography.body, styles.locationText]} testID="capture-location-progress">
            {coords
              ? t("Finding your location… {seconds} s · now {accuracy}", { seconds: elapsedSeconds, accuracy: formatAccuracy(coords.accuracy) })
              : t("Finding your location… {seconds} s (up to {max} s)", { seconds: elapsedSeconds, max: TIMEOUT_SECONDS })}
          </Text>
        </View>
        {accuracyOff ? (
          <View testID="capture-location-accuracy-hint">
            <Text style={[typography.body, styles.locationWarn]}>
              {t("Google Location Accuracy is off, so the phone can only use GPS, which rarely works indoors.")}
            </Text>
            <View style={styles.actions}>
              <SecondaryAction title={t("Turn on Location Accuracy")} onPress={openLocationAccuracySettings} testID="capture-location-accuracy" />
            </View>
          </View>
        ) : null}
      </View>
    );
  }

  if (status === FIX_STATUS.FOUND) {
    return (
      <Text style={[typography.body, styles.locationOk]} testID="capture-location-found">
        {t("Location found {accuracy}", { accuracy: formatAccuracy(coords?.accuracy) })}
      </Text>
    );
  }

  if (status === FIX_STATUS.POOR) {
    return (
      <View testID="capture-location-poor">
        <Text style={[typography.body, styles.locationWarn]}>
          {t("Location accuracy is low ({accuracy}). Move to an open area and try again, or use this fix as it is.", { accuracy: formatAccuracy(coords?.accuracy) })}
        </Text>
        <View style={styles.actions}>
          <SecondaryAction title={t("Try again")} onPress={location.request} testID="capture-location-retry" />
          <SecondaryAction title={t("Use anyway")} onPress={location.acceptPoorFix} testID="capture-location-accept" />
        </View>
      </View>
    );
  }

  if (status === FIX_STATUS.TIMEOUT) {
    return (
      <View testID="capture-location-timeout">
        <Text style={[typography.body, styles.locationWarn]}>
          {t("Couldn't find your location in {seconds} seconds. Move near a window or door and try again.", { seconds: TIMEOUT_SECONDS })}
        </Text>
        <View style={styles.actions}>
          <SecondaryAction title={t("Try again")} onPress={location.request} testID="capture-location-retry" />
        </View>
      </View>
    );
  }

  if (status === FIX_STATUS.ACCURACY_OFF) {
    return (
      <View testID="capture-location-accuracy-off">
        <Text style={[typography.body, styles.locationWarn]}>
          {t("Google Location Accuracy is off, so the phone can't find you indoors. Turn it on and come back — it will look again by itself.")}
        </Text>
        <View style={styles.actions}>
          <SecondaryAction title={t("Turn on Location Accuracy")} onPress={openLocationAccuracySettings} testID="capture-location-accuracy" />
          <SecondaryAction title={t("Try again")} onPress={location.request} testID="capture-location-retry" />
        </View>
      </View>
    );
  }

  if (status === FIX_STATUS.UNAVAILABLE) {
    return (
      <View testID="capture-location-unavailable">
        <Text style={[typography.body, styles.locationWarn]}>
          {t("Location is off on this phone. Turn it on and come back — it will look again by itself.")}
        </Text>
        <View style={styles.actions}>
          <SecondaryAction
            title={t("Turn on location")}
            onPress={openLocationSettings}
            testID="capture-location-turn-on"
          />
          <SecondaryAction title={t("Try again")} onPress={location.request} testID="capture-location-retry" />
        </View>
      </View>
    );
  }

  if (status === FIX_STATUS.DENIED) {
    return (
      <View testID="capture-location-denied">
        <Text style={[typography.body, styles.locationWarn]}>
          {t("Your location is required to record where you checked in. Please allow it.")}
        </Text>
        <View style={styles.actions}>
          <SecondaryAction title={t("Allow location")} onPress={location.request} testID="capture-location-ask" />
        </View>
      </View>
    );
  }

  return (
    <View testID="capture-location-blocked">
      <Text style={[typography.body, styles.locationWarn]}>
        {t("Location access is turned off for Smartrays. It is required: open the app's settings, allow Location, and come back.")}
      </Text>
      <View style={styles.actions}>
        <SecondaryAction title={t("Open settings")} onPress={openAppSettings} testID="capture-location-settings" />
        <SecondaryAction title={t("Try again")} onPress={location.request} testID="capture-location-retry" />
      </View>
    </View>
  );
}

function SecondaryAction({ title, onPress, testID }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" testID={testID} style={styles.secondary}>
      <Text style={styles.secondaryText}>{title}</Text>
    </Pressable>
  );
}

const PREVIEW_HEIGHT = 320;

const styles = StyleSheet.create({
  subtitle: { marginTop: spacing.xs + 2, marginBottom: spacing.xl },
  photoBox: {
    marginTop: spacing.sm,
    height: PREVIEW_HEIGHT,
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor: colors.brandPanelAlt,
  },
  preview: { width: "100%", height: PREVIEW_HEIGHT },
  placeholder: { flex: 1, alignItems: "stretch", justifyContent: "center", padding: spacing.lg },
  placeholderText: { textAlign: "center", marginBottom: spacing.lg },
  photoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: spacing.sm },
  photoButton: { marginTop: spacing.md },
  sectionLabel: { marginTop: spacing.xl },
  locationRow: { flexDirection: "row", alignItems: "center", marginTop: spacing.sm },
  locationText: { marginLeft: spacing.sm },
  locationOk: { marginTop: spacing.sm, color: colors.brandGreen },
  locationWarn: { marginTop: spacing.sm },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginTop: spacing.sm },
  secondary: {
    borderWidth: 1,
    borderColor: colors.brandNavy,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  secondaryText: { ...typography.body, color: colors.brandNavy, fontWeight: "600" },
  confirm: { marginTop: spacing.xxl },
  reasonField: { marginTop: spacing.xl, marginBottom: 0 },
  reasonInput: { minHeight: 72, textAlignVertical: "top" },
  reason: { ...typography.small, color: colors.danger, marginTop: spacing.sm, textAlign: "center" },
  footer: { marginTop: spacing.lg, alignItems: "center" },
});

export default CaptureScreen;
