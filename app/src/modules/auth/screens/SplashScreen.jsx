import { useEffect, useRef } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import BrandHeader from "../../../components/BrandHeader";
import Button from "../../../components/Button";
import useIsOnline from "../../../hooks/useIsOnline";
import { colors, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * Shown while the launch restore runs, and — with a Retry — when tokens exist
 * but the server could not be reached. Never signs anyone out by itself: a
 * dead connection is not a dead session. The internet coming back retries by
 * itself.
 */
function SplashScreen({ unreachable = false, onRetry }) {
  const isOnline = useIsOnline();
  const wasOnline = useRef(isOnline);

  useEffect(() => {
    if (unreachable && isOnline && !wasOnline.current) {
      onRetry?.();
    }
    wasOnline.current = isOnline;
  }, [unreachable, isOnline, onRetry]);

  return (
    <View style={styles.container} testID="splash-screen">
      <BrandHeader tagline />
      {unreachable ? (
        <View style={styles.message}>
          <Text style={styles.text}>{t("Could not reach the server. Check your connection and try again.")}</Text>
          <Button title={t("Retry")} icon="refresh-outline" size="lg" onPress={onRetry} testID="splash-retry" style={styles.retry} />
        </View>
      ) : (
        <ActivityIndicator size="large" color={colors.brandNavy} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.page,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  message: { alignItems: "stretch", width: "100%", maxWidth: 360 },
  text: { ...typography.body, textAlign: "center", marginBottom: spacing.lg },
  retry: { alignSelf: "stretch" },
});

export default SplashScreen;
