import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { doneShown, hideFeedback, useFeedbackStore } from "./feedback";
import { colors, radius, spacing } from "../theme";

/**
 * The big tick / big red sign over everything (2026-12-08). A tick goes by
 * itself after a moment (or on a tap); a problem stays until its one button
 * is pressed — the button runs its fix and closes the sign. A small × in the
 * corner closes it without the fix (the fix may not be possible right now).
 *
 * In a Modal: its own window, so it is drawn over the navigation's native
 * screens and the camera (as a plain absolute view it sat underneath them
 * on the phone — found on the emulator walk).
 */
function FeedbackHost() {
  const current = useFeedbackStore((state) => state.current);

  if (!current) {
    return null;
  }

  const isDone = current.kind === "done";
  const isAsk = current.kind === "ask";

  function handleFix() {
    hideFeedback();
    current.fix?.onPress?.();
  }

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={hideFeedback} onShow={isDone ? doneShown : undefined}>
      <Pressable
        style={styles.backdrop}
        onPress={isDone ? hideFeedback : undefined}
        accessibilityLiveRegion="assertive"
        testID={isDone ? "feedback-done" : isAsk ? "feedback-ask" : "feedback-problem"}
      >
        <View style={styles.panel}>
          {!isDone ? (
            <Pressable onPress={hideFeedback} accessibilityRole="button" accessibilityLabel="×" hitSlop={12} style={styles.close} testID="feedback-close">
              <Ionicons name="close" size={34} color={colors.textSecondary} />
            </Pressable>
          ) : null}
          <View style={[styles.circle, { backgroundColor: isDone ? colors.brandGreen : isAsk ? colors.brandNavy : colors.danger }]}>
            <Ionicons name={isDone ? "checkmark" : isAsk ? "help" : "alert"} size={96} color={colors.textOnBrand} />
          </View>
          {current.message ? (
            <Text style={styles.message} testID="feedback-message">
              {current.message}
            </Text>
          ) : null}
          {!isDone ? (
            <Pressable onPress={handleFix} accessibilityRole="button" style={styles.fix} testID="feedback-fix">
              <Ionicons name={current.fix?.icon || "checkmark"} size={30} color={colors.textOnBrand} />
              <Text style={styles.fixText}>{current.fix?.label}</Text>
            </Pressable>
          ) : null}
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
    zIndex: 1000,
    elevation: 1000,
  },
  panel: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: colors.card,
    borderRadius: 24,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    alignItems: "center",
    gap: spacing.xl,
  },
  close: { position: "absolute", top: spacing.md, right: spacing.md, zIndex: 1 },
  circle: { width: 160, height: 160, borderRadius: 80, alignItems: "center", justifyContent: "center" },
  message: { fontFamily: "Inter", fontSize: 24, fontWeight: "700", color: colors.textPrimary, textAlign: "center" },
  fix: {
    alignSelf: "stretch",
    minHeight: 72,
    borderRadius: radius.lg,
    backgroundColor: colors.brandNavy,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  fixText: { fontFamily: "Inter", fontSize: 20, fontWeight: "700", color: colors.textOnBrand, flexShrink: 1, textAlign: "center" },
});

export default FeedbackHost;
