import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Camera, useCameraDevice } from "react-native-vision-camera";
import Ionicons from "@react-native-vector-icons/ionicons";
import Button from "../../../components/Button";
import useCloseOnBack from "../../../hooks/useCloseOnBack";
import { compressPhoto } from "../../attendance/photo.utils";
import { CAMERA_PERMISSION, PERMISSION_STATUS, openAppSettings, requestPermission } from "../../../utils/permissions.utils";
import { t } from "../../../i18n";
import { colors, layout, radius, spacing, typography } from "../../../theme";

/**
 * The whole screen is the camera; one round button takes the photo
 * (2026-12-08, tap-only app). No preview-and-confirm step: the photo goes as
 * soon as it is taken — `onPhoto(photo)` does the rest and shows the result
 * (a green tick, or a red sign with one fixing button).
 *
 * `status` is a short line over the camera while something runs ("Finding
 * your location"); `busy` turns the button into a spinner and turns the camera
 * off (its shutdown then happens while the photo is sent, not as the screen
 * closes — which held up the green tick, 2026-12-08).
 *
 * Restyled 2026-12-12 (app redesign v2): the camera area stays dark (the
 * photo is what matters); everything on it is the app's navy and white —
 * white title, a white status card, a white shutter with a navy camera.
 */
function TapCamera({ facing = "back", title, icon, status, busy = false, onPhoto, onClose, ready = true, testID }) {
  const isFocused = useIsFocused();
  const cameraRef = useRef(null);
  const preferred = useCameraDevice(facing);
  const fallback = useCameraDevice(facing === "front" ? "back" : "front");
  const device = preferred || fallback;
  const [permission, setPermission] = useState(null);
  const [isTaking, setIsTaking] = useState(false);

  const ask = useCallback(async () => {
    setPermission(await requestPermission(CAMERA_PERMISSION));
  }, []);

  useEffect(() => {
    ask();
  }, [ask]);

  useCloseOnBack(onClose);

  async function take() {
    if (!cameraRef.current || isTaking || busy) {
      return;
    }

    setIsTaking(true);

    try {
      const file = await cameraRef.current.takePhoto({ flash: "off", enableShutterSound: false });
      const photo = await compressPhoto(`file://${file.path}`);
      await onPhoto(photo);
    } finally {
      setIsTaking(false);
    }
  }

  const granted = permission === PERMISSION_STATUS.GRANTED;
  const working = isTaking || busy;

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]} testID={testID}>
      <View style={styles.top}>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t("Back")} hitSlop={8} style={styles.close} testID="tap-camera-close">
          <Ionicons name="arrow-back" size={24} color={colors.textOnBrand} />
        </Pressable>
        {icon ? <Ionicons name={icon} size={20} color={colors.textOnBrand} /> : null}
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      </View>

      <View style={styles.cameraBox}>
        {granted && device ? (
          <Camera ref={cameraRef} style={StyleSheet.absoluteFill} device={device} isActive={isFocused && !busy} photo testID="tap-camera-view" />
        ) : permission === null ? (
          <ActivityIndicator size="large" color={colors.textOnBrand} />
        ) : (
          <View style={styles.blocked} testID="tap-camera-blocked">
            <View style={styles.blockedIcon}>
              <Ionicons name="videocam-off-outline" size={24} color={colors.brandNavy} />
            </View>
            <Text style={styles.blockedText}>{t("Camera is off")}</Text>
            <Button
              title={t("Allow camera")}
              icon="camera-outline"
              onPress={permission === PERMISSION_STATUS.DENIED ? ask : openAppSettings}
              style={styles.fix}
              testID="tap-camera-allow"
            />
          </View>
        )}
        {status ? (
          <View style={styles.statusBox} testID="tap-camera-status">
            {working ? <ActivityIndicator color={colors.brandNavy} /> : null}
            <Text style={styles.statusText}>{status}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.bottom}>
        <Pressable
          onPress={take}
          disabled={!granted || !device || working || !ready}
          accessibilityRole="button"
          accessibilityLabel={t("Take photo")}
          style={({ pressed }) => [styles.shutter, (!granted || !ready) && styles.shutterOff, pressed && styles.shutterPressed]}
          testID="tap-camera-shutter"
        >
          {working ? <ActivityIndicator size="large" color={colors.brandNavy} /> : <Ionicons name="camera-outline" size={32} color={colors.brandNavy} />}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // The darkest ink — the camera area's backdrop.
  screen: { flex: 1, backgroundColor: colors.textPrimary },
  top: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.sm, minHeight: layout.appHeader },
  close: { width: layout.minTap, height: layout.minTap, alignItems: "center", justifyContent: "center" },
  title: { ...typography.title, flex: 1, color: colors.textOnBrand },
  cameraBox: { flex: 1, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  blocked: {
    alignItems: "center",
    alignSelf: "stretch",
    gap: spacing.md,
    margin: spacing.lg,
    padding: spacing.xl,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
  },
  blockedIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.navyTint, alignItems: "center", justifyContent: "center" },
  blockedText: { ...typography.heading, textAlign: "center" },
  fix: { alignSelf: "stretch" },
  statusBox: {
    position: "absolute",
    bottom: spacing.lg,
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    minHeight: layout.minTap,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  statusText: { ...typography.bodyStrong, textAlign: "center", flexShrink: 1 },
  bottom: { alignItems: "center", paddingVertical: spacing.xl },
  shutter: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.card,
    borderWidth: 4,
    borderColor: colors.navyTintStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  shutterOff: { opacity: 0.4 },
  shutterPressed: { transform: [{ scale: 0.94 }] },
});

export default TapCamera;
