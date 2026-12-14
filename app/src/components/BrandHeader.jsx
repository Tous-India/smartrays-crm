import { Image, StyleSheet, Text, View } from "react-native";
import { colors, spacing, typography } from "../theme";
import { BRAND_TAGLINE } from "../constants/brand.constants";

const logo = require("../assets/logo-horizontal.png");

/**
 * The horizontal colour logo, as the web's auth header shows it. With
 * `tagline`, the brand line sits under it (boot screen and sign in) —
 * caption-sized, so the logo stays the thing you see.
 */
function BrandHeader({ tagline = false }) {
  return (
    <View style={styles.container}>
      <Image source={logo} style={styles.logo} resizeMode="contain" accessibilityLabel="Smartrays" />
      {tagline ? (
        <Text style={styles.tagline} testID="brand-tagline">
          {BRAND_TAGLINE}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: "center", marginBottom: spacing.xxl },
  logo: { width: 176, height: 48 },
  tagline: { ...typography.caption, color: colors.textSecondary, textAlign: "center", marginTop: spacing.xs, letterSpacing: 0.2 },
});

export default BrandHeader;
