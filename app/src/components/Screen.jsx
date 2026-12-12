import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import useIsOnline from "../hooks/useIsOnline";
import useScreenEdges from "./useScreenEdges";
import { colors, layout, spacing, typography } from "../theme";
import { t } from "../i18n";

/**
 * The frame every screen renders in: safe area, the light grey page, and a
 * scroll view that keeps taps on buttons working while the keyboard is up.
 * `centered` puts short content (a form) in the vertical middle. `onRefresh`
 * adds pull-to-refresh to the scroll view. Its spinner shows only for the
 * user's own pull (overnight 12 Dec: focus reloads set `refreshing` and the
 * spinner sat over the title); `refreshing` is accepted and ignored.
 * Offline, a slim line on top says so — on every screen, the same way; the
 * screens still decide which of their buttons need the server.
 *
 * 2026-12-12 (app redesign v2): 16dp at the sides, like the web's cards on a
 * phone; `footer` (a StickyFooter with the form's main button) stays on
 * screen under the scrolling content, above the keyboard.
 */
function Screen({ children, centered = false, scroll = true, onRefresh, refreshing = false, scrollRef, footer, testID }) {
  const edges = useScreenEdges();
  const [pulled, onPull] = usePullSpinner(onRefresh);
  const content = (
    <View style={[styles.content, centered && styles.centered]} testID={testID}>
      {children}
    </View>
  );
  // A footer keeps the bottom edge itself (StickyFooter pads for the phone's buttons).
  const safeEdges = footer ? edges.filter((edge) => edge !== "bottom") : edges;

  return (
    <SafeAreaView style={styles.safeArea} edges={safeEdges}>
      <OfflineBanner />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            testID="screen-scroll"
            contentContainerStyle={[styles.scrollContent, centered && styles.centered]}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              onRefresh ? <RefreshControl refreshing={pulled} onRefresh={onPull} colors={[colors.brandNavy]} testID="screen-refresh" /> : undefined
            }
          >
            {content}
          </ScrollView>
        ) : (
          content
        )}
        {footer || null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// Shortest time the spinner shows, so a quick reload still reads as one.
const MIN_SPIN_MS = 600;

/**
 * The pull-to-refresh spinner (review 12 Dec: one stayed stuck over the
 * greeting). Screens hand over `onRefresh` and mostly no `refreshing`; on
 * Android the spinner then never hears "done". Here a pull turns it on and
 * it goes off once the reload has finished (or at once if the reload gives
 * nothing to wait on), never later than MIN_SPIN_MS after that.
 */
export function usePullSpinner(onRefresh) {
  const [pulled, setPulled] = useState(false);
  const alive = useRef(true);

  useEffect(() => () => {
    alive.current = false;
  }, []);

  async function onPull() {
    setPulled(true);
    const started = Date.now();
    try {
      await onRefresh?.();
    } catch (error) {
      // The screen shows its own error; the spinner still has to go.
    }
    const rest = MIN_SPIN_MS - (Date.now() - started);
    if (rest > 0) await new Promise((resolve) => setTimeout(resolve, rest));
    if (alive.current) setPulled(false);
  }

  return [pulled, onPull];
}

function OfflineBanner() {
  const isOnline = useIsOnline();

  if (isOnline) {
    return null;
  }

  return (
    <View style={styles.offline} testID="offline-banner" accessibilityRole="alert">
      <Text style={[typography.small, styles.offlineText]}>
        {t("No internet — showing what was last loaded. Your locations are saved and upload when you are back online.")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  offline: { backgroundColor: colors.dangerBg, borderBottomWidth: 1, borderBottomColor: colors.dangerBorder, paddingHorizontal: layout.screenPadding, paddingVertical: spacing.sm },
  offlineText: { color: colors.danger, fontWeight: "500" },
  safeArea: { flex: 1, backgroundColor: colors.page },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  content: { flexGrow: 1, paddingHorizontal: layout.screenPadding, paddingTop: spacing.lg, paddingBottom: spacing.xl },
  centered: { justifyContent: "center" },
});

export default Screen;
