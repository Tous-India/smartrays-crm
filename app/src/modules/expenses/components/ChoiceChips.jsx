import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, layout, radius, spacing, typography } from "../../../theme";

/**
 * Options that wrap onto as many lines as they need — one selected.
 * 2026-12-12 (app redesign v2): the shared ChoiceChips' look (neutral pill,
 * selected = navy tint with a tick). Kept separate because a `null` option
 * ("None") has the testID suffix "none" here.
 */
function ChoiceChips({ options, value, onChange, testID }) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup" testID={testID}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value ?? "none"}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}
            testID={testID ? `${testID}-${option.value ?? "none"}` : undefined}
          >
            {selected ? <Ionicons name="checkmark" size={16} color={colors.brandNavy} /> : null}
            <Text style={[styles.label, selected && styles.labelSelected]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.md },
  chip: {
    minHeight: layout.minTap,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.card,
  },
  chipSelected: { backgroundColor: colors.navyTint, borderColor: colors.brandNavy },
  pressed: { opacity: 0.85 },
  label: { ...typography.small, color: colors.textPrimary, fontWeight: "500" },
  labelSelected: { color: colors.brandNavy, fontWeight: "600" },
});

export default ChoiceChips;
