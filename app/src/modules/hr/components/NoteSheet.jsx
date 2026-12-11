import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import BottomSheet from "../../../components/BottomSheet";
import ChoiceChips from "../../../components/ChoiceChips";
import TextField from "../../../components/TextField";
import Button from "../../../components/Button";
import ErrorBanner from "../../../components/ErrorBanner";
import { messageFromError } from "../../../utils/apiError.utils";
import { colors, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * A decision that needs words (2026-12-11, app parity B5): "Mark" (choose
 * Present / Half day / Absent / Leave and write a note) and "Fake" (write
 * what was wrong). The note is required, as on the web — the server refuses
 * an empty one too. `options` draws the choice chips; without it there is
 * only the note. `onSave(choice, note)` returns a promise; a refusal is shown
 * inside the sheet, which stays open.
 */
function NoteSheet({ visible, title, hint, options, initialChoice, noteLabel, saveTitle, saveVariant = "primary", onSave, onClose, testID = "note-sheet" }) {
  const [choice, setChoice] = useState(initialChoice);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setChoice(initialChoice);
      setNote("");
      setProblem(null);
    }
  }, [visible, initialChoice]);

  async function save() {
    if (!note.trim()) {
      setProblem(t("Please write a note."));
      return;
    }

    setSaving(true);
    setProblem(null);
    try {
      await onSave(choice, note.trim());
    } catch (error) {
      setProblem(messageFromError(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <BottomSheet
      visible={visible}
      title={title}
      onClose={onClose}
      testID={testID}
      footer={<Button title={saveTitle} variant={saveVariant} onPress={save} loading={saving} testID={`${testID}-save`} />}
    >
      {options ? (
        <View style={styles.block}>
          <ChoiceChips options={options} value={choice} onChange={setChoice} testID={`${testID}-choice`} />
        </View>
      ) : null}
      <TextField label={noteLabel} value={note} onChangeText={setNote} multiline maxLength={500} testID={`${testID}-note`} />
      {hint ? <Text style={[typography.small, styles.hint]}>{hint}</Text> : null}
      <ErrorBanner message={problem} testID={`${testID}-error`} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  block: { marginBottom: spacing.md },
  hint: { color: colors.textSecondary, marginBottom: spacing.md },
});

export default NoteSheet;
