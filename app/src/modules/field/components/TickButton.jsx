import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, spacing } from "../../../theme";

/**
 * The big green tick that sends (2026-12-08). Grey until everything it needs
 * is picked; a spinner while it sends — a second tap does nothing.
 */
function TickButton({ label, onPress, disabled = false, busy = false, testID }) {
  const inactive = disabled || busy;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy }}
      style={({ pressed }) => [styles.button, inactive && styles.inactive, pressed && !inactive && styles.pressed]}
      testID={testID}
    >
      {busy ? <ActivityIndicator size="large" color={colors.textOnBrand} /> : <Ionicons name="checkmark" size={56} color={colors.textOnBrand} />}
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 96,
    borderRadius: 24,
    backgroundColor: "#1d8343",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    marginTop: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  inactive: { backgroundColor: colors.disabled },
  pressed: { opacity: 0.85 },
  label: { fontSize: 26, fontWeight: "800", color: colors.textOnBrand, flexShrink: 1 },
});

export default TickButton;
