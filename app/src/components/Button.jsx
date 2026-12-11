import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, layout, radius, spacing, typography } from "../theme";

/**
 * The app's one button (2026-12-11, redesign B1), in the CRM's four looks:
 *
 *   primary    navy, white words — the main action on a screen
 *   secondary  white with a navy outline — the second action
 *   danger     red — sign out, reject, delete
 *   ghost      no box, navy words — "Try again", "See all"
 *
 * Sizes: `md` 52dp, `lg` 60dp, `xl` 64dp — never under the 48dp tap minimum.
 * `loading` shows a spinner AND disables the button (the double-submit
 * guard, §7.59). `icon` is an Ionicons name drawn before the words.
 */
const HEIGHTS = { md: layout.button, lg: 56, xl: 64 };

const VARIANTS = {
  primary: { box: { backgroundColor: colors.brandNavy }, text: colors.textOnBrand },
  secondary: { box: { backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.brandNavy }, text: colors.brandNavy },
  danger: { box: { backgroundColor: colors.danger }, text: colors.textOnBrand },
  ghost: { box: { backgroundColor: "transparent" }, text: colors.brandNavy },
};

function Button({ title, icon, onPress, variant = "primary", size = "md", loading = false, disabled = false, testID, style }) {
  const isInactive = loading || disabled;
  const look = VARIANTS[variant] || VARIANTS.primary;
  const big = size === "xl";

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
        big && styles.big,
        look.box,
        pressed && !isInactive && styles.pressed,
        isInactive && styles.inactive,
        style,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={look.text} /> : null}
      {!loading && icon ? <Ionicons name={icon} size={big ? 28 : 22} color={look.text} /> : null}
      <Text style={[styles.title, big && styles.bigTitle, { color: look.text }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  big: { borderRadius: radius.lg },
  bigTitle: { fontSize: 20 },
  pressed: { opacity: 0.85 },
  inactive: { opacity: 0.6 },
  title: { ...typography.button, flexShrink: 1, textAlign: "center" },
});

export default Button;
