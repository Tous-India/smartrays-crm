import { useCallback, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import Ionicons from "@react-native-vector-icons/ionicons";
import { toTimeKey } from "../leave.utils";
import { colors, radius, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

function dateAt(timeKey) {
  const [hours, minutes] = String(timeKey || "10:00").split(":").map(Number);
  const date = new Date();
  date.setHours(hours || 0, minutes || 0, 0, 0);
  return date;
}

/**
 * A time of day in DateField's clothes (short leave, 2026-12-11): tapping it
 * opens the phone's own clock dialog, 24-hour; the value is the server's
 * "HH:MM" string.
 *
 * `open` / `onOpenChange` let a caller open the dialog itself — DateTimeField
 * opens it straight after its date dialog (14 Dec 2026). Like DateField, the
 * dialog's handlers and starting value stay the same while it is open, so a
 * redraw behind it never reopens it.
 */
function TimeField({ label, value, onChange, open, onOpenChange, error, testID }) {
  const [ownOpen, setOwnOpen] = useState(false);
  const isOpen = open !== undefined ? open : ownOpen;
  const latest = useRef({ onChange, onOpenChange, isControlled: open !== undefined });
  latest.current = { onChange, onOpenChange, isControlled: open !== undefined };

  const setOpen = useCallback((next) => {
    if (!latest.current.isControlled) setOwnOpen(next);
    latest.current.onOpenChange?.(next);
  }, []);

  const handleValueChange = useCallback(
    (event, picked) => {
      setOpen(false);
      if (picked) latest.current.onChange(toTimeKey(picked));
    },
    [setOpen]
  );

  const handleDismiss = useCallback(() => setOpen(false), [setOpen]);

  // The dialog starts at the shown time; fixed while it is open.
  const [startValue, setStartValue] = useState(() => dateAt(value));
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) setStartValue(dateAt(value));
  }

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || t("not set")}`}
        style={[styles.field, error && styles.fieldError]}
        testID={testID}
      >
        <Text style={[typography.body, !value && styles.placeholder]}>{value || t("Pick a time")}</Text>
        <Ionicons name="time-outline" size={20} color={colors.textSecondary} />
      </Pressable>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      {isOpen ? <DateTimePicker value={startValue} mode="time" is24Hour display="default" onValueChange={handleValueChange} onDismiss={handleDismiss} /> : null}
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

  placeholder: { color: colors.disabled },
  error: { ...typography.small, color: colors.danger, marginTop: spacing.xs },
});

export default TimeField;
