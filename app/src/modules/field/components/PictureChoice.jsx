import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, layout, radius, spacing, typography } from "../../../theme";

/**
 * A grid of option cards — Full day / Half day, a leave reason, an expense
 * category (2026-12-08; restyled 2026-12-12, app redesign v2). Each card is
 * white with a thin outline: a navy icon over a short word. The chosen one
 * turns navy-tint with a navy outline and a small tick, so the choice is
 * visible without reading.
 *
 * options: [{ value, icon, label, disabled? }]
 */
function PictureChoice({ options, value, onChange, columns = 2, testID }) {
  return (
    <View style={styles.grid} accessibilityRole="radiogroup" testID={testID}>
      {options.map((option) => {
        const selected = option.value === value;
        const disabled = Boolean(option.disabled);

        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled }}
            accessibilityLabel={option.label}
            style={({ pressed }) => [
              styles.choice,
              { width: `${100 / columns - 2}%` },
              selected && styles.selected,
              pressed && styles.pressed,
              disabled && styles.disabled,
            ]}
            testID={testID ? `${testID}-${option.value}` : undefined}
          >
            <Ionicons name={option.icon} size={24} color={colors.brandNavy} />
            <Text style={[styles.label, selected && styles.labelSelected]} numberOfLines={2}>
              {option.label}
            </Text>
            {selected ? (
              <View style={styles.tick}>
                <Ionicons name="checkmark-circle" size={20} color={colors.brandNavy} />
              </View>
            ) : null}
          </Pressable>
        );
      })}
      {/* Empty cells fill a short last row, so every card stays in its column. */}
      {Array.from({ length: (columns - (options.length % columns)) % columns }, (_, index) => (
        <View key={`empty-${index}`} style={{ width: `${100 / columns - 2}%` }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: spacing.sm },
  choice: {
    minHeight: 80,
    minWidth: layout.minTap,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.sm,
    gap: spacing.xs,
  },
  selected: { backgroundColor: colors.navyTint, borderColor: colors.brandNavy },
  pressed: { backgroundColor: colors.pressed },
  disabled: { opacity: 0.4 },
  label: { ...typography.small, color: colors.textPrimary, fontWeight: "500", textAlign: "center" },
  labelSelected: { color: colors.brandNavy, fontWeight: "600" },
  tick: { position: "absolute", top: spacing.xs, right: spacing.xs },
});

export default PictureChoice;
