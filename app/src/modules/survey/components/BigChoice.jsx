import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { bothParts } from "../survey.utils";
import { colors, layout, radius, spacing, typography } from "../../../theme";

/**
 * Side-by-side answer options for the survey (2026-12-11) — no small
 * dropdowns in the field. Each option shows the English word and the Hindi
 * under it. 2026-12-12 (app redesign v2): white options with a thin outline,
 * 48dp tall; the chosen one is soft navy with a navy outline and a tick (no
 * filled navy tiles). Tapping the chosen one again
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
              <View style={styles.top}>
                {selected ? <Ionicons name="checkmark" size={16} color={colors.brandNavy} /> : null}
                <Text style={[styles.en, selected && styles.selectedText]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                  {words.en}
                </Text>
              </View>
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
    minHeight: layout.minTap,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
  },
  selected: { backgroundColor: colors.navyTint, borderColor: colors.brandNavy },
  optionError: { borderColor: colors.danger },
  pressed: { opacity: 0.85 },
  top: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  en: { ...typography.small, fontWeight: "500", color: colors.textPrimary },
  hi: { ...typography.caption },
  selectedText: { color: colors.brandNavy, fontWeight: "600" },
  error: { ...typography.small, color: colors.danger, marginTop: spacing.xs },
});

export default BigChoice;
