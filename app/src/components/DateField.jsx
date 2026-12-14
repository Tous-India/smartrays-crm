import { useCallback, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import Ionicons from "@react-native-vector-icons/ionicons";
import { formatDate } from "../utils/date.utils";
import { colors, radius, spacing, typography } from "../theme";
import { t } from "../i18n";

/**
 * A labelled date in the TextField's clothes: tapping it opens the
 * platform's own date dialog (`@react-native-community/datetimepicker`);
 * the chosen day comes back as a Date at local midnight. `minimumDate`
 * keeps the dialog from offering days the caller will not accept.
 *
 * The dialog's handlers and starting value stay the same while it is open
 * (14 Dec 2026): the Android picker calls `open()` again whenever one of
 * them changes, so a redraw of the screen behind it (typing, a refresh)
 * used to reopen the dialog and could drop the pick. `onValueChange` /
 * `onDismiss` replace the deprecated `onChange`.
 */
function DateField({ label, value, onChange, minimumDate, maximumDate, error, testID }) {
  const [openedAt, setOpenedAt] = useState(null);
  const latestOnChange = useRef(onChange);
  latestOnChange.current = onChange;

  const handleValueChange = useCallback((event, picked) => {
    setOpenedAt(null);
    if (picked) {
      latestOnChange.current(new Date(picked.getFullYear(), picked.getMonth(), picked.getDate()));
    }
  }, []);

  const handleDismiss = useCallback(() => setOpenedAt(null), []);

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Pressable
        onPress={() => setOpenedAt(value || new Date())}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ? formatDate(value) : t("not set")}`}
        style={[styles.field, error && styles.fieldError]}
        testID={testID}
      >
        <Text style={[typography.body, styles.value, !value && styles.placeholder]}>{value ? formatDate(value) : t("Pick a date")}</Text>
        <Ionicons name="calendar-outline" size={20} color={colors.textSecondary} />
      </Pressable>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      {openedAt ? (
        <DateTimePicker
          value={openedAt}
          mode="date"
          display="default"
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          onValueChange={handleValueChange}
          onDismiss={handleDismiss}
        />
      ) : null}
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
  value: { fontFamily: "Inter", fontSize: 16 },
  placeholder: { color: colors.disabled },
  error: { ...typography.small, color: colors.danger, marginTop: spacing.xs },
});

export default DateField;
