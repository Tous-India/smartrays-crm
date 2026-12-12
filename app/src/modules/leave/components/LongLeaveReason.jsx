import { StyleSheet, View } from "react-native";
import AlertCard from "../../../components/AlertCard";
import TextField from "../../../components/TextField";
import { MAX_DAYS_WITHOUT_REASON } from "../leave.utils";
import { t } from "../../../i18n";

/**
 * More than 5 days at one time (Part 2, 2026-12-11): the note that the admin
 * must approve, and the written reason (at least 10 letters, checked by the
 * caller and again by the server). Used by both leave screens.
 * Restyled 2026-12-12 (app redesign v2): the note is an amber AlertCard, the
 * reason a normal field under it.
 */
function LongLeaveReason({ value, onChangeText, error, editable = true, testID = "apply-leave-long" }) {
  return (
    <View testID={testID}>
      <AlertCard
        tone="warning"
        icon="alert-circle-outline"
        text={t("This is more than {max} days. Write why you need such a long leave — the admin must approve it.", { max: MAX_DAYS_WITHOUT_REASON })}
      />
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
  input: { minHeight: 88, textAlignVertical: "top" },
});

export default LongLeaveReason;
