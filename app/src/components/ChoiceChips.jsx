import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, layout, radius, spacing, typography } from "../theme";

/**
 * Pick one of a few (2026-12-12, app redesign v2): round filter chips like
 * the web's — white with a thin outline, the chosen one soft navy with a
 * tick. 48dp tall, the tap minimum. `value` "" or null is the "any" option.
 */
function ChoiceChips({ options, value, onChange, testID }) {
  return (
    <View style={styles.wrap} accessibilityRole="radiogroup" testID={testID}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value || "any"}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={({ pressed }) => [styles.chip, selected && styles.selected, pressed && styles.pressed]}
            testID={testID ? `${testID}-${option.value || "any"}` : undefined}
          >
            {selected ? <Ionicons name="checkmark" size={16} color={colors.brandNavy} /> : null}
            <Text style={[styles.text, selected && styles.selectedText]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.md },
  chip: {
    minHeight: layout.minTap,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.card,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  selected: { backgroundColor: colors.navyTint, borderColor: colors.brandNavy },
  pressed: { opacity: 0.85 },
  text: { ...typography.small, color: colors.textPrimary, fontWeight: "500" },
  selectedText: { color: colors.brandNavy, fontWeight: "600" },
});

export default ChoiceChips;
