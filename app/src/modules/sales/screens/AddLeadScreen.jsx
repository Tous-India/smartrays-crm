import { useRef, useState } from "react";
import { StyleSheet, Text } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import TextField from "../../../components/TextField";
import PrimaryButton from "../../../components/PrimaryButton";
import ErrorBanner from "../../../components/ErrorBanner";
import ChoiceChips from "../../../components/ChoiceChips";
import { createLead } from "../api/salesApi";
import { newRequestKey } from "../../../api/sendOnce";
import { CLIENT_TYPES, clientTypeLabel } from "../sales.utils";
import { confirmDone } from "../../../feedback/feedback";
import { messageFromError } from "../../../utils/apiError.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * A new lead from the phone (2026-12-10, app redesign phase B): the few
 * things known at the door — name, phone, client type — plus company and a
 * note. The server makes the caller its owner, exactly as on the web; the
 * rest (budget, solar details, follow-up) is filled in on the web.
 */
function AddLeadScreen({ navigation }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [clientType, setClientType] = useState("residential");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [touched, setTouched] = useState(false);
  const requestKey = useRef(newRequestKey());

  const nameMissing = !name.trim();
  const typeOptions = CLIENT_TYPES.map((value) => ({ value, label: clientTypeLabel(value) }));

  const save = async () => {
    setTouched(true);
    if (nameMissing) return;
    setBusy(true);
    setError(null);
    try {
      const payload = { name: name.trim(), clientType };
      if (phone.trim()) payload.phone = phone.trim();
      if (companyName.trim()) payload.companyName = companyName.trim();
      if (notes.trim()) payload.notes = notes.trim();
      const response = await createLead(payload, { requestKey: requestKey.current });
      confirmDone(t("Lead added"), { afterLeaving: true });
      navigation.replace(SCREENS.LEAD_DETAIL, { leadId: response.data.data._id });
    } catch (saveError) {
      setError(messageFromError(saveError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen testID="add-lead-screen">
      <ScreenHeader title={t("Add lead")} subtitle={t("You will be its owner.")} onBack={() => navigation.goBack()} />
      <Card>
        <TextField
          label={t("Name (required)")}
          value={name}
          onChangeText={setName}
          error={touched && nameMissing ? t("Enter the name.") : undefined}
          autoCapitalize="words"
          testID="add-lead-name"
        />
        <TextField label={t("Phone")} value={phone} onChangeText={setPhone} keyboardType="phone-pad" testID="add-lead-phone" />
        <TextField label={t("Company")} value={companyName} onChangeText={setCompanyName} autoCapitalize="words" testID="add-lead-company" />
        <Text style={[typography.label, styles.label]}>{t("Client type")}</Text>
        <ChoiceChips options={typeOptions} value={clientType} onChange={setClientType} testID="add-lead-type" />
        <TextField label={t("Notes (optional)")} value={notes} onChangeText={setNotes} multiline containerStyle={styles.notes} testID="add-lead-notes" />
      </Card>
      {error ? <ErrorBanner message={error} /> : null}
      <PrimaryButton title={t("Save lead")} icon="checkmark" onPress={save} loading={busy} size="large" testID="add-lead-save" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { marginTop: spacing.sm, marginBottom: spacing.sm },
  notes: { marginTop: spacing.lg },
});

export default AddLeadScreen;
