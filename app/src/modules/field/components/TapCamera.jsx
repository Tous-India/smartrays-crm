import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Camera, useCameraDevice } from "react-native-vision-camera";
import Ionicons from "@react-native-vector-icons/ionicons";
import { compressPhoto } from "../../attendance/photo.utils";
import { CAMERA_PERMISSION, PERMISSION_STATUS, openAppSettings, requestPermission } from "../../../utils/permissions.utils";
import { t } from "../../../i18n";
import { colors, spacing } from "../../../theme";

/**
 * The whole screen is the camera; one big round button takes the photo
 * (2026-12-08, tap-only app). No preview-and-confirm step: the photo goes as
 * soon as it is taken — `onPhoto(photo)` does the rest and shows the result
 * (a green tick, or a red sign with one fixing button).
 *
 * `status` is a short line over the camera while something runs ("Finding
 * your location"); `busy` turns the button into a spinner and turns the camera
 * off (its shutdown then happens while the photo is sent, not as the screen
 * closes — which held up the green tick, 2026-12-08).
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
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t("Back")} hitSlop={12} style={styles.close} testID="tap-camera-close">
          <Ionicons name="arrow-back" size={34} color="#ffffff" />
        </Pressable>
        {icon ? <Ionicons name={icon} size={30} color="#ffffff" /> : null}
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      </View>

      <View style={styles.cameraBox}>
        {granted && device ? (
          <Camera ref={cameraRef} style={StyleSheet.absoluteFill} device={device} isActive={isFocused && !busy} photo testID="tap-camera-view" />
        ) : permission === null ? (
          <ActivityIndicator size="large" color="#ffffff" />
        ) : (
          <View style={styles.blocked} testID="tap-camera-blocked">
            <Ionicons name="videocam-off" size={96} color="#ff8a80" />
            <Text style={styles.blockedText}>{t("Camera is off")}</Text>
            <Pressable onPress={permission === PERMISSION_STATUS.DENIED ? ask : openAppSettings} style={styles.fix} accessibilityRole="button" testID="tap-camera-allow">
              <Ionicons name="camera" size={30} color="#ffffff" />
              <Text style={styles.fixText}>{t("Allow camera")}</Text>
            </Pressable>
          </View>
        )}
        {status ? (
          <View style={styles.statusBox} testID="tap-camera-status">
            {working ? <ActivityIndicator color="#ffffff" /> : null}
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
          {working ? <ActivityIndicator size="large" color={colors.brandNavy} /> : <Ionicons name="camera" size={52} color={colors.brandNavy} />}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000000" },
  top: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  close: { padding: 4 },
  title: { flex: 1, fontSize: 24, fontWeight: "800", color: "#ffffff" },
  cameraBox: { flex: 1, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  blocked: { alignItems: "center", gap: spacing.lg, padding: spacing.xl },
  blockedText: { fontSize: 24, fontWeight: "800", color: "#ffffff", textAlign: "center" },
  fix: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.brandNavy, borderRadius: 16, paddingHorizontal: spacing.xl, minHeight: 72 },
  fixText: { fontSize: 22, fontWeight: "800", color: "#ffffff" },
  statusBox: {
    position: "absolute",
    bottom: spacing.lg,
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    backgroundColor: "rgba(0,0,0,0.65)",
    borderRadius: 14,
    padding: spacing.md,
  },
  statusText: { fontSize: 20, fontWeight: "700", color: "#ffffff", textAlign: "center", flexShrink: 1 },
  bottom: { alignItems: "center", paddingVertical: spacing.xl },
  shutter: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: "#ffffff",
    borderWidth: 8,
    borderColor: "#9e9e9e",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterOff: { opacity: 0.4 },
  shutterPressed: { transform: [{ scale: 0.94 }] },
});

export default TapCamera;
