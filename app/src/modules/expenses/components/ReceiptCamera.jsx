import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { Camera, useCameraDevice } from "react-native-vision-camera";
import Button from "../../../components/Button";
import LinkText from "../../../components/LinkText";
import { compressPhoto } from "../../attendance/photo.utils";
import { CAMERA_PERMISSION, PERMISSION_STATUS, openAppSettings, requestPermission } from "../../../utils/permissions.utils";
import { colors, radius, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * The receipt, photographed in the app (2026-12-07): the back camera, no
 * gallery — the owner asked for receipts taken in-app. Opens inside the claim
 * form so nothing typed is lost; `onTaken({ uri, sizeBytes })` hands back a compressed
 * JPEG, `onCancel` closes it.
 */
function ReceiptCamera({ onTaken, onCancel }) {
  const isFocused = useIsFocused();
  const cameraRef = useRef(null);
  const device = useCameraDevice("back");
  const [permission, setPermission] = useState(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [error, setError] = useState(null);

  const ask = useCallback(async () => setPermission(await requestPermission(CAMERA_PERMISSION)), []);
  useEffect(() => {
    ask();
  }, [ask]);

  // Android's Back closes the camera only; otherwise it would close the form
  // this camera opened in, with everything typed in it.
  const cancelRef = useRef(onCancel);
  cancelRef.current = onCancel;
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      cancelRef.current?.();
      return true;
    });
    return () => subscription.remove();
  }, []);

  async function take() {
    setIsCapturing(true);
    setError(null);
    try {
      const file = await cameraRef.current.takePhoto({ flash: "off", enableShutterSound: false });
      const compressed = await compressPhoto(`file://${file.path}`);
      onTaken({ uri: compressed.uri, sizeBytes: compressed.sizeBytes });
    } catch {
      setError(t("Could not take the photo. Please try again."));
      setIsCapturing(false);
    }
  }

  const blocked = permission === PERMISSION_STATUS.BLOCKED || permission === PERMISSION_STATUS.DENIED;

  return (
    <View testID="receipt-camera">
      {blocked ? (
        <View style={styles.message}>
          <Text style={typography.body}>{t("The camera is needed to photograph the receipt.")}</Text>
          <LinkText title={t("Open settings")} onPress={openAppSettings} />
        </View>
      ) : device && permission === PERMISSION_STATUS.GRANTED ? (
        <View style={styles.preview}>
          <Camera ref={cameraRef} style={StyleSheet.absoluteFill} device={device} isActive={isFocused} photo testID="receipt-camera-view" />
        </View>
      ) : (
        <View style={[styles.preview, styles.centre]}>
          <ActivityIndicator color={colors.textOnBrand} />
        </View>
      )}
      {error ? <Text style={[typography.small, styles.error]}>{error}</Text> : null}
      <Button title={t("Take photo")} icon="camera-outline" size="lg" onPress={take} loading={isCapturing} disabled={blocked || !device || isCapturing} testID="receipt-take" />
      <View style={styles.cancel}>
        <LinkText title={t("Cancel")} onPress={onCancel} testID="receipt-cancel" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  preview: { width: "100%", aspectRatio: 3 / 4, borderRadius: radius.md, backgroundColor: colors.textPrimary, marginBottom: spacing.md, overflow: "hidden" },
  centre: { alignItems: "center", justifyContent: "center" },
  message: { paddingVertical: spacing.xl, gap: spacing.md },
  error: { color: colors.danger, marginBottom: spacing.sm },
  cancel: { marginTop: spacing.md, alignSelf: "center" },
});

export default ReceiptCamera;
