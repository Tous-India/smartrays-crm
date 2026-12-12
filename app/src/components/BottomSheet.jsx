import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, radius, spacing, typography } from "../theme";
import { INK } from "../theme/tones";
import { t } from "../i18n";

/**
 * The app's bottom sheet (2026-12-10, app redesign): details and filters
 * slide up from the bottom, where a thumb reaches, instead of crowding the
 * screen. Tap outside, the close button or Back to dismiss. `footer` stays
 * pinned under the scrolling content (an Apply / Open button).
 */
function BottomSheet({ visible, title, onClose, children, footer, testID }) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.wrap}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t("Close")} testID={testID ? `${testID}-backdrop` : undefined} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]} testID={testID}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={[typography.body, styles.title]} numberOfLines={2}>
              {title}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t("Close")}
              hitSlop={8}
              style={styles.close}
              testID={testID ? `${testID}-close` : undefined}
            >
              <Ionicons name="close" size={26} color={colors.textPrimary} />
            </Pressable>
          </View>
          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(16,24,40,0.45)" },
  sheet: {
    maxHeight: "85%",
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg + 8,
    borderTopRightRadius: radius.lg + 8,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  handle: { alignSelf: "center", width: 44, height: 5, borderRadius: 3, backgroundColor: INK[300], marginBottom: spacing.sm },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 48 },
  title: { flex: 1, fontFamily: "Inter", fontSize: 20, fontWeight: "700" },
  close: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  body: { flexGrow: 0 },
  bodyContent: { paddingBottom: spacing.md },
  footer: { paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: INK[200] },
});

export default BottomSheet;
