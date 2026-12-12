import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, spacing } from "../theme";
import { useInTab } from "./useScreenEdges";

/**
 * The bar under a form that holds its main button (2026-12-12, app
 * redesign v2): always on screen, above the keyboard and the phone's own
 * buttons, white with a thin line on top. Pass it as Screen's `footer`.
 */
function StickyFooter({ children, testID }) {
  const insets = useSafeAreaInsets();
  const inTab = useInTab();

  return (
    <View style={[styles.bar, { paddingBottom: spacing.md + (inTab ? 0 : insets.bottom) }]} testID={testID}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
});

export default StickyFooter;
