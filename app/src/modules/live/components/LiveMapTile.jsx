import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, radius, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * The admin's first tile on Home (2026-12-10): an admin does not check in
 * and is not tracked, so where the shift card would be, one big button
 * opens the live map of everyone.
 */
function LiveMapTile({ onOpen }) {
  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={t("Open Live Map")}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
      testID="home-live-map-tile"
    >
      <View style={styles.icon}>
        <Ionicons name="map" size={32} color={colors.brandNavy} />
      </View>
      <View style={styles.text}>
        <Text style={[typography.title, styles.title]}>{t("Open Live Map")}</Text>
        <Text style={[typography.body, styles.subtitle]}>{t("See where your team is right now, and who needs attention.")}</Text>
      </View>
      <Ionicons name="chevron-forward" size={24} color="#ffffff" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    minHeight: 112,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.brandNavy,
  },
  pressed: { opacity: 0.85 },
  icon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
  },
  text: { flex: 1 },
  title: { color: "#ffffff" },
  subtitle: { color: "#dbe4f3", marginTop: spacing.xs },
});

export default LiveMapTile;
