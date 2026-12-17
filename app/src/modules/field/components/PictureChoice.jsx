import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, spacing } from "../../../theme";

/**
 * A row (wrapping) of picture choices — Full day / Half day, a leave reason,
 * an expense category (2026-12-08). The chosen one turns solid with a tick in
 * its corner, so the choice is visible without reading.
 *
 * options: [{ value, icon, label }]
 */
function PictureChoice({ options, value, onChange, columns = 2, color = colors.brandNavy, testID }) {
  return (
    <View style={styles.grid} testID={testID}>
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
              { width: `${100 / columns - 3}%`, borderColor: color },
              selected && { backgroundColor: color },
              pressed && styles.pressed,
              disabled && styles.disabled,
            ]}
            testID={testID ? `${testID}-${option.value}` : undefined}
          >
            <Ionicons name={option.icon} size={44} color={selected ? colors.textOnBrand : color} />
            <Text style={[styles.label, { color: selected ? colors.textOnBrand : colors.textPrimary }]} numberOfLines={2}>
              {option.label}
            </Text>
            {selected ? (
              <View style={styles.tick}>
                <Ionicons name="checkmark-circle" size={28} color="#ffffff" />
              </View>
            ) : null}
          </Pressable>
        );
      })}
      {/* Empty cells fill a short last row, so every picture stays in its column. */}
      {Array.from({ length: (columns - (options.length % columns)) % columns }, (_, index) => (
        <View key={`empty-${index}`} style={{ width: `${100 / columns - 3}%` }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: spacing.md },
  choice: {
    minHeight: 108,
    borderWidth: 3,
    borderRadius: 18,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.sm,
    gap: 6,
  },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.35 },
  label: { fontSize: 18, fontWeight: "700", textAlign: "center" },
  tick: { position: "absolute", top: 6, right: 6 },
});

export default PictureChoice;
