import { useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import FormSection from "../../../components/FormSection";
import StickyFooter from "../../../components/StickyFooter";
import TextField from "../../../components/TextField";
import DateField from "../../../components/DateField";
import DateTimeField from "../../../components/DateTimeField";
import ToggleRow from "../../../components/ToggleRow";
import Button from "../../../components/Button";
import ErrorBanner from "../../../components/ErrorBanner";
import ChoiceChips from "../../../components/ChoiceChips";
import OfflineNote from "../../../components/OfflineNote";
import PersonPicker from "../components/PersonPicker";
import useServerData from "../../../hooks/useServerData";
import { newRequestKey } from "../../../api/sendOnce";
import useIsOnline from "../../../hooks/useIsOnline";
import useUserDirectory from "../../../hooks/useUserDirectory";
import useSessionStore from "../../../store/sessionStore";
import { createLead, listLeadSources, updateLead } from "../api/salesApi";
import {
  CLIENT_TYPES,
  canAssignOwner,
  clientTypeLabel,
  connectionTypeOptions,
  followUpIso,
  isEmail,
  numberText,
  roofTypeOptions,
  siteSurveyStatusOptions,
  timeKeyOf,
  toNumberOrNull,
} from "../sales.utils";
import { confirmDone } from "../../../feedback/feedback";
import { messageFromError } from "../../../utils/apiError.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

const TEXT_FIELDS = ["name", "phone", "email", "companyName", "followUpNote", "notes", "siteAddress"];
const NUMBER_FIELDS = ["budget", "monthlyElectricityBill", "estimatedUnitsConsumed", "estimatedCapacityKw"];

function startValues(lead) {
  const values = {};
  TEXT_FIELDS.forEach((field) => {
    values[field] = lead?.[field] || "";
  });
  NUMBER_FIELDS.forEach((field) => {
    values[field] = numberText(lead?.[field]);
  });
  return {
    ...values,
    source: lead?.source || "",
    ownerId: lead?.ownerId ? String(lead.ownerId) : null,
    clientType: lead?.clientType || "residential",
    roofType: lead?.roofType || "",
    connectionType: lead?.connectionType || "",
    subsidyApplicable: Boolean(lead?.subsidyApplicable),
    siteSurveyStatus: lead?.siteSurveyStatus || "not_scheduled",
    siteSurveyDate: lead?.siteSurveyDate ? new Date(lead.siteSurveyDate) : null,
    followUpDay: lead?.followUpDate ? new Date(lead.followUpDate) : null,
    followUpTime: lead?.followUpDate ? timeKeyOf(lead.followUpDate) : "",
  };
}

/**
 * Add or edit a lead (2026-12-11, app parity B2) — the same fields as the
 * web's LeadFormModal, one column, big inputs: contact, follow-up, budget and
 * notes, then the site details. Adding shows the few things known at the
 * door first; "Add more details" opens the rest. Status is not here (as on
 * the web — Change stage has the Not eligible reason rule).
 *
 * Owner: only for those the web lets choose (not a sales associate; the
 * server ignores it from them anyway). A new lead without an owner is the
 * caller's.
 *
 * `route.params.lead` is the lead to edit; absent, this adds one.
 */
function LeadFormScreen({ navigation, route }) {
  const editing = route?.params?.lead || null;
  const isOnline = useIsOnline();
  const role = useSessionStore((state) => state.user?.role);
  const mayAssignOwner = canAssignOwner(role);
  const { users } = useUserDirectory();
  const sources = useServerData(async () => (await listLeadSources()).data.data || [], { initialData: [] });

  const [values, setValues] = useState(() => startValues(editing));
  const [showMore, setShowMore] = useState(Boolean(editing));
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  // One key for this new lead (audit 15 Dec 2026): a second Save after a lost
  // answer is the same request to the server (POST /leads honours the key), so
  // a weak connection cannot make the same lead twice.
  const createKey = useRef(newRequestKey());
  const [error, setError] = useState(null);

  const set = (field) => (value) => setValues((current) => ({ ...current, [field]: value }));

  const nameMissing = !values.name.trim();
  const emailWrong = Boolean(values.email.trim()) && !isEmail(values.email);
  const negative = NUMBER_FIELDS.find((field) => (toNumberOrNull(values[field]) ?? 0) < 0);

  const sourceOptions = [{ value: "", label: t("None") }, ...(Array.isArray(sources.data) ? sources.data : []).map((source) => ({ value: source.name, label: source.name }))];
  if (values.source && !sourceOptions.some((option) => option.value === values.source)) {
    sourceOptions.push({ value: values.source, label: values.source });
  }
  const notSet = { value: "", label: t("Not set") };
  const typeOptions = CLIENT_TYPES.map((value) => ({ value, label: clientTypeLabel(value) }));

  function payloadFrom() {
    const payload = {};
    TEXT_FIELDS.forEach((field) => {
      payload[field] = values[field].trim();
    });
    NUMBER_FIELDS.forEach((field) => {
      payload[field] = toNumberOrNull(values[field]);
    });
    payload.source = values.source || null;
    payload.clientType = values.clientType;
    payload.roofType = values.roofType || null;
    payload.connectionType = values.connectionType || null;
    payload.subsidyApplicable = values.clientType === "residential" ? values.subsidyApplicable : false;
    payload.siteSurveyStatus = values.siteSurveyStatus;
    payload.siteSurveyDate = values.siteSurveyStatus !== "not_scheduled" && values.siteSurveyDate ? values.siteSurveyDate.toISOString() : null;
    payload.followUpDate = followUpIso(values.followUpDay, values.followUpTime);
    // Unchanged to the minute: send the stored value, so the server does not re-arm its reminders.
    if (editing?.followUpDate && payload.followUpDate === followUpIso(new Date(editing.followUpDate), timeKeyOf(editing.followUpDate))) {
      payload.followUpDate = editing.followUpDate;
    }
    if (mayAssignOwner && values.ownerId) payload.ownerId = values.ownerId;

    if (editing) return payload;

    // A new lead: only what was filled in.
    return Object.fromEntries(Object.entries(payload).filter(([, value]) => value !== null && value !== "" && value !== false));
  }

  const save = async () => {
    setTouched(true);
    if (nameMissing || emailWrong || negative) return;
    setBusy(true);
    setError(null);
    try {
      if (editing) {
        await updateLead(editing._id, payloadFrom());
        confirmDone(t("Lead saved"), { afterLeaving: true });
        navigation.goBack();
      } else {
        const response = await createLead(payloadFrom(), { requestKey: createKey.current });
        confirmDone(t("Lead added"), { afterLeaving: true });
        navigation.replace(SCREENS.LEAD_DETAIL, { leadId: response.data.data._id });
      }
    } catch (saveError) {
      setError(messageFromError(saveError));
    } finally {
      setBusy(false);
    }
  };

  const numberField = (field, label) => (
    <TextField
      label={label}
      value={values[field]}
      onChangeText={set(field)}
      keyboardType="numeric"
      error={touched && negative === field ? t("Cannot be less than 0.") : undefined}
      testID={`lead-form-${field}`}
    />
  );

  return (
    <Screen
      testID={editing ? "edit-lead-screen" : "add-lead-screen"}
      footer={
        <StickyFooter>
          {error ? <ErrorBanner message={error} testID="lead-form-error" /> : null}
          <Button title={editing ? t("Save changes") : t("Save lead")} icon="checkmark" onPress={save} loading={busy} disabled={!isOnline} size="lg" testID="add-lead-save" />
          {!isOnline ? <OfflineNote what={t("saving a lead")} /> : null}
        </StickyFooter>
      }
    >
      <ScreenHeader
        title={editing ? t("Edit lead") : t("Add lead")}
        subtitle={editing ? undefined : mayAssignOwner ? t("You will be its owner unless you choose someone.") : t("You will be its owner.")}
        onBack={() => navigation.goBack()}
      />

      <FormSection title={t("Lead")}>
        <TextField
          label={t("Name (required)")}
          value={values.name}
          onChangeText={set("name")}
          error={touched && nameMissing ? t("Enter the name.") : undefined}
          autoCapitalize="words"
          testID="add-lead-name"
        />
        <TextField label={t("Phone")} value={values.phone} onChangeText={set("phone")} keyboardType="phone-pad" testID="add-lead-phone" />
        <TextField label={t("Company")} value={values.companyName} onChangeText={set("companyName")} autoCapitalize="words" testID="add-lead-company" />
        <Text style={[typography.label, styles.label]}>{t("Client type")}</Text>
        <ChoiceChips options={typeOptions} value={values.clientType} onChange={set("clientType")} testID="add-lead-type" />
        <TextField label={t("Notes (optional)")} value={values.notes} onChangeText={set("notes")} multiline containerStyle={styles.gap} style={styles.multiline} testID="add-lead-notes" />
      </FormSection>

      {!showMore ? (
        <Button
          title={t("Add more details (budget, follow-up, site)")}
          icon="add-circle-outline"
          variant="secondary"
          onPress={() => setShowMore(true)}
          style={styles.more}
          testID="lead-form-more"
        />
      ) : (
        <>
          <FormSection title={t("Contact")}>
            <TextField
              label={t("Email")}
              value={values.email}
              onChangeText={set("email")}
              keyboardType="email-address"
              error={touched && emailWrong ? t("Enter a correct email.") : undefined}
              testID="lead-form-email"
            />
            <Text style={[typography.label, styles.label]}>{t("Source")}</Text>
            <ChoiceChips options={sourceOptions} value={values.source} onChange={set("source")} testID="lead-form-source" />
            {mayAssignOwner ? (
              <PersonPicker
                label={t("Owner")}
                people={users}
                value={values.ownerId}
                onChange={set("ownerId")}
                placeholder={editing ? t("Choose a person") : t("You (if no one is chosen)")}
                showRole
                testID="lead-form-owner"
              />
            ) : null}
            {numberField("budget", t("Budget (₹)"))}
          </FormSection>

          <FormSection title={t("Next follow-up")}>
            {/* Date, then the time dialog straight after; saved as exactly the shown day and time. */}
            <DateTimeField
              dateLabel={t("Follow-up date")}
              timeLabel={t("Time")}
              day={values.followUpDay}
              time={values.followUpTime}
              onDayChange={set("followUpDay")}
              onTimeChange={set("followUpTime")}
              testID="lead-form-followup"
            />
            {values.followUpDay ? (
              <Button title={t("Remove follow-up")} icon="close-circle-outline" variant="ghost" onPress={() => set("followUpDay")(null)} testID="lead-form-followup-clear" />
            ) : null}
            <TextField label={t("Follow-up note")} value={values.followUpNote} onChangeText={set("followUpNote")} testID="lead-form-followUpNote" />
          </FormSection>

          <FormSection title={t("Site details")}>
            <TextField label={t("Site address")} value={values.siteAddress} onChangeText={set("siteAddress")} multiline style={styles.multiline} testID="lead-form-siteAddress" />
            <Text style={[typography.label, styles.label]}>{t("Roof type")}</Text>
            <ChoiceChips options={[notSet, ...roofTypeOptions()]} value={values.roofType} onChange={set("roofType")} testID="lead-form-roof" />
            <View style={styles.spacer} />
            {numberField("monthlyElectricityBill", t("Monthly electricity bill (₹)"))}
            {numberField("estimatedUnitsConsumed", t("Units used (per month)"))}
            {numberField("estimatedCapacityKw", t("Capacity needed (kW)"))}
            <Text style={[typography.label, styles.label]}>{t("Connection type")}</Text>
            <ChoiceChips options={[notSet, ...connectionTypeOptions()]} value={values.connectionType} onChange={set("connectionType")} testID="lead-form-connection" />
            {values.clientType === "residential" ? (
              <ToggleRow label={t("Subsidy applicable")} value={values.subsidyApplicable} onValueChange={set("subsidyApplicable")} testID="lead-form-subsidy" />
            ) : null}
            <Text style={[typography.label, styles.label, styles.gap]}>{t("Site survey")}</Text>
            <ChoiceChips options={siteSurveyStatusOptions()} value={values.siteSurveyStatus} onChange={set("siteSurveyStatus")} testID="lead-form-survey" />
            {values.siteSurveyStatus !== "not_scheduled" ? (
              <DateField label={t("Site survey date")} value={values.siteSurveyDate} onChange={set("siteSurveyDate")} testID="lead-form-survey-date" />
            ) : null}
          </FormSection>
        </>
      )}

    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: spacing.sm },
  gap: { marginTop: spacing.lg },
  multiline: { minHeight: 80, textAlignVertical: "top" },
  more: { marginBottom: spacing.md },
  spacer: { height: spacing.lg },
});

export default LeadFormScreen;
