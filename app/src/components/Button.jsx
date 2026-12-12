import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, layout, radius, spacing, typography } from "../theme";

/**
 * The app's one button (2026-12-12, app redesign v2), in the CRM web's four
 * looks:
 *
 *   primary    navy, white words — the main action on a screen
 *   secondary  white with a thin grey outline, navy words — the second action
 *   danger     red — reject, delete
 *   ghost      no box, navy words — "Try again", "See all"
 *
 * Sizes: `md` 48dp, `lg` 52dp, `xl` 56dp — never under the 48dp tap minimum.
 * `loading` shows a spinner AND disables the button (the double-submit
 * guard, §7.59). `icon` is an Ionicons name drawn before the words.
 */
const HEIGHTS = { md: layout.button, lg: layout.buttonLarge, xl: 56 };

const VARIANTS = {
  primary: { box: { backgroundColor: colors.action, borderWidth: 1, borderColor: colors.action }, text: colors.textOnBrand },
  secondary: { box: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.inputBorder }, text: colors.brandNavy },
  danger: { box: { backgroundColor: colors.danger, borderWidth: 1, borderColor: colors.danger }, text: colors.textOnBrand },
  ghost: { box: { backgroundColor: "transparent" }, text: colors.brandNavy },
};

function Button({ title, icon, onPress, variant = "primary", size = "md", loading = false, disabled = false, testID, style }) {
  const isInactive = loading || disabled;
  const look = VARIANTS[variant] || VARIANTS.primary;

  return (
    <Pressable
      onPress={onPress}
      disabled={isInactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: isInactive, busy: loading }}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        { minHeight: HEIGHTS[size] || HEIGHTS.md },
        look.box,
        pressed && !isInactive && styles.pressed,
        isInactive && styles.inactive,
        style,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={look.text} /> : null}
      {!loading && icon ? <Ionicons name={icon} size={20} color={look.text} /> : null}
      <Text style={[styles.title, { color: look.text }]} numberOfLines={2}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  pressed: { opacity: 0.85 },
  inactive: { opacity: 0.5 },
  title: { ...typography.button, flexShrink: 1, textAlign: "center" },
});

export default Button;
