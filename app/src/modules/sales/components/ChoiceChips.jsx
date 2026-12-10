import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, radius, spacing, typography } from "../../../theme";
import { INK } from "../../../theme/tones";

/**
 * A wrap of big choice chips (2026-12-10) for filters and pickers inside a
 * bottom sheet: one is selected, ticked and navy. Each chip is at least 48
 * high.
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
            {selected ? <Ionicons name="checkmark" size={18} color="#ffffff" /> : null}
            <Text style={[typography.body, styles.text, selected && styles.selectedText]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: INK[300],
    backgroundColor: "#ffffff",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  selected: { backgroundColor: colors.brandNavy, borderColor: colors.brandNavy },
  pressed: { opacity: 0.85 },
  text: { color: colors.textPrimary, fontWeight: "600" },
  selectedText: { color: "#ffffff" },
});

export default ChoiceChips;
