import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, layout, spacing, typography } from "../theme";
import { t } from "../i18n";

/**
 * A screen's title row (2026-12-12, app redesign v2): a 48dp back arrow when
 * the screen sits above another, the title (20 semibold), something on the
 * right (a button), and an optional line under it.
 */
function ScreenHeader({ title, subtitle, onBack, right }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {onBack ? (
          <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel={t("Back")} hitSlop={8} style={styles.back} testID="screen-back">
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </Pressable>
        ) : null}
        <Text style={styles.title} numberOfLines={2} accessibilityRole="header">
          {title}
        </Text>
        {right}
      </View>
      {subtitle ? <Text style={[styles.subtitle, onBack && styles.subtitleIndent]}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.xs, minHeight: layout.minTap },
  back: { width: layout.minTap, height: layout.minTap, alignItems: "center", justifyContent: "center", marginLeft: -spacing.md },
  title: { ...typography.title, flex: 1 },
  subtitle: { ...typography.small, marginTop: 2 },
  subtitleIndent: { marginLeft: layout.minTap - spacing.md + spacing.xs },
});

export default ScreenHeader;
