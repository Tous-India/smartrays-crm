import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import Ionicons from "@react-native-vector-icons/ionicons";
import { toTimeKey } from "../leave.utils";
import { colors, radius, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * A time of day in DateField's clothes (short leave, 2026-12-11): tapping it
 * opens the phone's own clock dialog, 24-hour; the value is the server's
 * "HH:MM" string.
 */
function TimeField({ label, value, onChange, error, testID }) {
  const [isOpen, setIsOpen] = useState(false);

  function handleChange(event, picked) {
    setIsOpen(false);

    if (event.type === "set" && picked) {
      onChange(toTimeKey(picked));
    }
  }

  function pickerValue() {
    const [hours, minutes] = String(value || "10:00").split(":").map(Number);
    const date = new Date();
    date.setHours(hours || 0, minutes || 0, 0, 0);
    return date;
  }

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Pressable
        onPress={() => setIsOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || t("not set")}`}
        style={[styles.field, error && styles.fieldError]}
        testID={testID}
      >
        <Text style={[typography.body, styles.value, !value && styles.placeholder]}>{value || t("Pick a time")}</Text>
        <Ionicons name="time-outline" size={20} color={colors.textSecondary} />
      </Pressable>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      {isOpen ? <DateTimePicker value={pickerValue()} mode="time" is24Hour display="default" onChange={handleChange} /> : null}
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
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 48,
  },
  fieldError: { borderColor: colors.danger },
  value: { fontSize: 16 },
  placeholder: { color: colors.disabled },
  error: { ...typography.small, color: colors.danger, marginTop: spacing.xs },
});

export default TimeField;
