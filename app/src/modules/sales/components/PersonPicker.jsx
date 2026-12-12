import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import BottomSheet from "../../../components/BottomSheet";
import TextField from "../../../components/TextField";
import { roleLabel } from "../../../constants/roles.constants";
import { colors, layout, radius, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * Choose one person (2026-12-11, app parity B2): a field that shows who is
 * chosen; a tap opens a sheet with a search box and one big row per person.
 * Used for a lead's owner and a new customer's project manager. `people` is
 * `[{ _id, name, role }]` (GET /users/dropdown, or /services/assignees).
 */
function PersonPicker({ label, people, value, onChange, placeholder, error, showRole = false, testID }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const chosen = (people || []).find((person) => String(person._id) === String(value));
  const needle = query.trim().toLowerCase();
  const shown = (people || []).filter((person) => !needle || String(person.name || "").toLowerCase().includes(needle));

  const pick = (person) => {
    onChange(String(person._id));
    setOpen(false);
    setQuery("");
  };

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label || ""}: ${chosen ? chosen.name : placeholder || t("Choose a person")}`}
        style={[styles.field, error && styles.fieldError]}
        testID={testID}
      >
        <Text style={[typography.body, styles.value, !chosen && styles.placeholder]} numberOfLines={1}>
          {chosen ? chosen.name : placeholder || t("Choose a person")}
        </Text>
        <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <BottomSheet visible={open} title={label || t("Choose a person")} onClose={() => setOpen(false)} testID={testID ? `${testID}-sheet` : undefined}>
        <TextField value={query} onChangeText={setQuery} placeholder={t("Search by name")} accessibilityLabel={t("Search by name")} testID={testID ? `${testID}-search` : undefined} />
        {shown.length === 0 ? <Text style={[typography.body, styles.none]}>{t("No one found.")}</Text> : null}
        {shown.map((person) => {
          const selected = String(person._id) === String(value);
          return (
            <Pressable
              key={person._id}
              onPress={() => pick(person)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={[styles.option, selected && styles.optionSelected]}
              testID={testID ? `${testID}-option-${person._id}` : undefined}
            >
              <Ionicons name={selected ? "radio-button-on" : "radio-button-off"} size={22} color={selected ? colors.brandNavy : colors.textSecondary} />
              <Text style={[typography.body, styles.optionText]}>
                {person.name}
                {showRole && person.role ? <Text style={typography.small}> · {roleLabel(person.role)}</Text> : null}
              </Text>
            </Pressable>
          );
        })}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.lg },
  label: { ...typography.label, marginBottom: spacing.sm },
  field: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: layout.button,
  },
  fieldError: { borderColor: colors.danger },
  value: { flex: 1, fontFamily: "Inter", fontSize: 16 },
  placeholder: { color: colors.disabled },
  error: { ...typography.small, color: colors.danger, marginTop: spacing.xs },
  none: { color: colors.textSecondary, paddingVertical: spacing.md },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    marginBottom: spacing.sm,
    minHeight: layout.minTap + 4,
  },
  optionSelected: { borderColor: colors.brandNavy, borderWidth: 2 },
  optionText: { flex: 1 },
});

export default PersonPicker;
