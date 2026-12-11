import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { bothParts } from "../survey.utils";
import { colors, radius, spacing, typography } from "../../../theme";
import { INK } from "../../../theme/tones";

/**
 * Big side-by-side answer buttons for the survey (2026-12-11) — no small
 * dropdowns in the field. Each button shows the English word and the Hindi
 * under it; the chosen one is navy with a tick. Tapping the chosen one again
 * leaves it chosen (a required answer cannot be un-picked by accident).
 *
 * `options` is `[{ value, label }]` with `label` an English key (markT).
 */
function BigChoice({ label, required, options, value, onChange, error, disabled, testID }) {
  return (
    <View style={styles.container}>
      {label ? (
        <Text style={styles.label}>
          {label}
          {required ? <Text style={styles.star}> *</Text> : null}
        </Text>
      ) : null}
      <View style={styles.row} accessibilityRole="radiogroup" testID={testID}>
        {options.map((option) => {
          const selected = option.value === value;
          const words = bothParts(option.label);
          return (
            <Pressable
              key={String(option.value)}
              onPress={() => onChange(option.value)}
              disabled={disabled}
              accessibilityRole="radio"
              accessibilityState={{ selected, disabled }}
              accessibilityLabel={words.hi ? `${words.en} / ${words.hi}` : words.en}
              style={({ pressed }) => [styles.option, selected && styles.selected, error && (value === null || value === undefined) && styles.optionError, pressed && styles.pressed]}
              testID={testID ? `${testID}-${option.value}` : undefined}
            >
              {selected ? <Ionicons name="checkmark-circle" size={20} color="#ffffff" style={styles.tick} /> : null}
              <Text style={[styles.en, selected && styles.selectedText]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                {words.en}
              </Text>
              {words.hi ? (
                <Text style={[styles.hi, selected && styles.selectedText]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                  {words.hi}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite" testID={testID ? `${testID}-error` : undefined}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.lg },
  label: { ...typography.label, marginBottom: spacing.sm },
  star: { color: colors.danger },
  row: { flexDirection: "row", gap: spacing.sm },
  option: {
    flex: 1,
    minHeight: 64,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: INK[300],
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
  },
  selected: { backgroundColor: colors.brandNavy, borderColor: colors.brandNavy },
  optionError: { borderColor: colors.danger },
  pressed: { opacity: 0.85 },
  tick: { position: "absolute", top: 4, right: 4 },
  en: { ...typography.body, fontWeight: "700", color: colors.textPrimary },
  hi: { ...typography.small, color: colors.textSecondary, marginTop: 2 },
  selectedText: { color: "#ffffff" },
  error: { ...typography.small, color: colors.danger, marginTop: spacing.xs },
});

export default BigChoice;
