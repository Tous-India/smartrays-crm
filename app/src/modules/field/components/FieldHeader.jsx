import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { t } from "../../../i18n";
import { colors, spacing } from "../../../theme";

/**
 * The top of a tap-only screen (2026-12-08): a big back arrow, the screen's
 * own picture in its tile colour, and one or two words.
 */
function FieldHeader({ icon, title, color = colors.brandNavy, onBack, right }) {
  return (
    <View style={styles.row}>
      {onBack ? (
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel={t("Back")} hitSlop={12} style={styles.back} testID="field-back">
          <Ionicons name="arrow-back" size={36} color={colors.textPrimary} />
        </Pressable>
      ) : null}
      <View style={[styles.badge, { backgroundColor: color }]}>
        <Ionicons name={icon} size={30} color={colors.textOnBrand} />
      </View>
      <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {title}
      </Text>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: spacing.xl },
  back: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: colors.brandPanelAlt },
  badge: { width: 52, height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, fontSize: 28, fontWeight: "800", color: colors.textPrimary },
});

export default FieldHeader;
