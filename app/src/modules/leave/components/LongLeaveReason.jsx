import { StyleSheet, Text, View } from "react-native";
import TextField from "../../../components/TextField";
import { MAX_DAYS_WITHOUT_REASON } from "../leave.utils";
import { radius, spacing, typography } from "../../../theme";
import { TONES } from "../../../theme/tones";
import { t } from "../../../i18n";

/**
 * More than 5 days at one time (Part 2, 2026-12-11): the note that the admin
 * must approve, and the written reason (at least 10 letters, checked by the
 * caller and again by the server). Used by both leave screens.
 */
function LongLeaveReason({ value, onChangeText, error, editable = true, testID = "apply-leave-long" }) {
  return (
    <View style={styles.box} testID={testID}>
      <Text style={[typography.small, styles.note]}>
        {t("This is more than {max} days. Write why you need such a long leave — the admin must approve it.", { max: MAX_DAYS_WITHOUT_REASON })}
      </Text>
      <TextField
        label={t("Why such a long leave")}
        value={value}
        onChangeText={onChangeText}
        error={error}
        multiline
        numberOfLines={3}
        autoCapitalize="sentences"
        editable={editable}
        style={styles.input}
        testID={`${testID}-reason`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: TONES.warning.bg,
    borderColor: TONES.warning.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  note: { color: TONES.warning.fg, marginBottom: spacing.sm },
  input: { minHeight: 88, textAlignVertical: "top" },
});

export default LongLeaveReason;
