import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import FormSection from "../../../components/FormSection";
import StickyFooter from "../../../components/StickyFooter";
import AlertCard from "../../../components/AlertCard";
import TextField from "../../../components/TextField";
import DateField from "../../../components/DateField";
import PrimaryButton from "../../../components/PrimaryButton";
import ErrorBanner from "../../../components/ErrorBanner";
import ListState from "../../../components/ListState";
import LinkText from "../../../components/LinkText";
import BigChoice from "../components/BigChoice";
import TapCamera from "../../field/components/TapCamera";
import { createSiteSurvey, getSiteSurvey, listSiteSurveys, removeSurveyRoofPhoto, updateSiteSurvey } from "../api/siteSurveyApi";
import { BATTERY_TYPES, DISCOMS, LABELS, PLANT_TYPES, SYSTEM_TYPES, YES_NO, both, emptyForm, formFromSurvey, surveyPayload, validateSurvey } from "../survey.utils";
import { useRequestKeys } from "../../../api/sendOnce";
import { confirmDone } from "../../../feedback/feedback";
import { messageFromError } from "../../../utils/apiError.utils";
import { colors, layout, radius, spacing, typography } from "../../../theme";
import { markT, t } from "../../../i18n";

const MISSING = markT("Some answers are missing — see the red lines.");

/**
 * The site survey (2026-12-11, owner's brief part 5: "filled by field staff
 * in the APP after a visit"). One screen for a new survey and for changing
 * one. Every question in English and Hindi together, choices as big buttons,
 * the Hybrid questions only for Hybrid, a "same as billing" tick, and a roof
 * photo from the in-app camera (the same full-screen camera as a job's Done).
 *
 * Route params — one of:
 *   { surveyId }                                      open a saved survey
 *   { visitId, leadId | customerId, name, phone, address }
 *        from a visit: opens that visit's survey when there is one already,
 *        else a new one tied to the visit, the name and phone filled in
 *   { leadId | customerId, name, phone, address }     a new survey, no visit
 *
 * Read only when the server says `canEdit: false`. A new survey is sent
 * with an Idempotency-Key, so a retry on a weak connection never makes two.
 */
function SiteSurveyScreen({ navigation, route }) {
  const params = route.params || {};
  const { keyFor } = useRequestKeys();
  const [loading, setLoading] = useState(Boolean(params.surveyId || params.visitId));
  const [loadError, setLoadError] = useState(null);
  const [survey, setSurvey] = useState(null);
  const [form, setForm] = useState(() => emptyForm(params));
  const [errors, setErrors] = useState({});
  const [photoUri, setPhotoUri] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [busy, setBusy] = useState(null); // "save" | "remove-photo"
  const [message, setMessage] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!params.surveyId && !params.visitId) return undefined;
    let live = true;
    (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const found = params.surveyId
          ? (await getSiteSurvey(params.surveyId)).data.data
          : (await listSiteSurveys({ visitId: params.visitId })).data.data?.[0] || null;
        if (!live) return;
        if (found) {
          setSurvey(found);
          setForm(formFromSurvey(found));
        }
      } catch (error) {
        if (live) setLoadError(error);
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => {
      live = false;
    };
  }, [params.surveyId, params.visitId, attempt]);

  const canEdit = !survey || survey.canEdit !== false;
  const isHybrid = form.systemType === "hybrid";

  const set = (field) => (value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  };
  const errorOf = (field) => (errors[field] ? both(errors[field]) : null);

  async function save() {
    const found = validateSurvey(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setMessage(both(MISSING));
      return;
    }

    setBusy("save");
    setMessage(null);
    try {
      const fields = surveyPayload(form);
      if (survey) {
        await updateSiteSurvey(survey._id, fields, { photoUri });
      } else {
        const target = params.leadId ? { leadId: params.leadId } : { customerId: params.customerId };
        await createSiteSurvey({ ...target, ...(params.visitId ? { visitId: params.visitId } : {}), ...fields }, { photoUri, requestKey: keyFor("create") });
      }
      navigation.goBack();
      confirmDone(t("Survey saved"), { spoken: t("Survey saved"), afterLeaving: true });
    } catch (error) {
      setMessage(messageFromError(error));
    } finally {
      setBusy(null);
    }
  }

  async function removeSavedPhoto() {
    setBusy("remove-photo");
    setMessage(null);
    try {
      const updated = (await removeSurveyRoofPhoto(survey._id)).data.data;
      setSurvey(updated);
      confirmDone(t("Photo removed"));
    } catch (error) {
      setMessage(messageFromError(error));
    } finally {
      setBusy(null);
    }
  }

  if (cameraOpen) {
    return (
      <TapCamera
        facing="back"
        title={both(LABELS.roofPhoto)}
        icon="home"
        onPhoto={(photo) => {
          setPhotoUri(photo.uri);
          setCameraOpen(false);
        }}
        onClose={() => setCameraOpen(false)}
        testID="survey-camera"
      />
    );
  }

  const title = survey ? t("Site survey") : t("New site survey");
  const subtitle = survey?.target?.name || params.name || undefined;

  if (loading || loadError) {
    return (
      <Screen testID="site-survey-screen">
        <ScreenHeader title={title} subtitle={subtitle} onBack={() => navigation.goBack()} />
        <ListState isLoading={loading} error={loadError} onRetry={() => setAttempt((n) => n + 1)} isEmpty={false} testID="site-survey" />
      </Screen>
    );
  }

  const savedPhotoUrl = !photoUri ? survey?.roofPhoto?.url : null;
  const field = (name, extra = {}) => ({
    label: `${both(LABELS[name])}${extra.required ? " *" : ""}`,
    value: form[name],
    onChangeText: set(name),
    error: errorOf(name),
    editable: canEdit,
    testID: `survey-${name}`,
  });

  return (
    <Screen
      testID="site-survey-screen"
      footer={
        canEdit ? (
          <StickyFooter>
            <ErrorBanner message={message} testID="survey-error" />
            <PrimaryButton title={t("Save survey")} icon="checkmark-circle" size="large" onPress={save} loading={busy === "save"} disabled={busy !== null} testID="survey-save" />
          </StickyFooter>
        ) : null
      }
    >
      <ScreenHeader title={title} subtitle={subtitle} onBack={() => navigation.goBack()} />

      {!canEdit ? <AlertCard tone="info" icon="eye-outline" text={t("You can read this survey but not change it.")} testID="survey-read-only" /> : null}
      <Text style={[typography.small, styles.hint]}>{both(markT("* must be filled in"))}</Text>

      <FormSection title={t("System")}>
        <DateField label={`${both(LABELS.surveyDate)} *`} value={form.surveyDate} onChange={canEdit ? set("surveyDate") : () => {}} error={errorOf("surveyDate")} testID="survey-surveyDate" />
        <TextField {...field("sanctionedLoadKw", { required: true })} keyboardType="decimal-pad" />
        <BigChoice label={both(LABELS.systemType)} required options={SYSTEM_TYPES} value={form.systemType} onChange={set("systemType")} error={errorOf("systemType")} disabled={!canEdit} testID="survey-systemType" />

        {isHybrid ? (
          <View style={styles.hybrid} testID="survey-hybrid">
            <BigChoice label={both(LABELS.backupRequired)} required options={YES_NO} value={form.backupRequired} onChange={set("backupRequired")} error={errorOf("backupRequired")} disabled={!canEdit} testID="survey-backupRequired" />
            <BigChoice label={both(LABELS.batteryType)} required options={BATTERY_TYPES} value={form.batteryType} onChange={set("batteryType")} error={errorOf("batteryType")} disabled={!canEdit} testID="survey-batteryType" />
            <TextField {...field("criticalLoad")} />
          </View>
        ) : null}
      </FormSection>

      <FormSection title={t("Customer details")}>
        <TextField {...field("customerName")} autoCapitalize="words" />
        <TextField {...field("mobile", { required: true })} keyboardType="phone-pad" />
        <TextField {...field("mobile2")} keyboardType="phone-pad" />
        <TextField {...field("email")} keyboardType="email-address" />
        <TextField {...field("billingAddress", { required: true })} multiline style={styles.multiline} />
        <TickBox
          label={both(LABELS.shippingSameAsBilling)}
          checked={form.shippingSameAsBilling}
          onToggle={() => set("shippingSameAsBilling")(!form.shippingSameAsBilling)}
          disabled={!canEdit}
          testID="survey-shippingSameAsBilling"
        />
        {!form.shippingSameAsBilling ? <TextField {...field("shippingAddress")} multiline style={styles.multiline} /> : null}
      </FormSection>

      <FormSection title={t("Site and connection")}>
        <TextField {...field("areaAvailable")} placeholder={t("e.g. 800 sq ft")} />
        <TextField {...field("proposedCapacityKw", { required: true })} keyboardType="decimal-pad" />
        <BigChoice label={both(LABELS.netMeterRequired)} options={YES_NO} value={form.netMeterRequired} onChange={set("netMeterRequired")} disabled={!canEdit} testID="survey-netMeterRequired" />
        <BigChoice label={both(LABELS.discom)} options={DISCOMS} value={form.discom} onChange={set("discom")} disabled={!canEdit} testID="survey-discom" />
        {form.discom === "other" ? <TextField {...field("discomOther", { required: true })} /> : null}
        <BigChoice label={both(LABELS.plantType)} options={PLANT_TYPES} value={form.plantType} onChange={set("plantType")} disabled={!canEdit} testID="survey-plantType" />
      </FormSection>

      <FormSection title={t("Photo and notes")}>
        <Text style={styles.photoLabel}>{both(LABELS.roofPhoto)}</Text>
        {photoUri || savedPhotoUrl ? (
          <Image source={{ uri: photoUri || savedPhotoUrl }} style={styles.photo} testID="survey-roof-photo" />
        ) : null}
        {canEdit ? (
          <View style={styles.photoActions}>
            <Pressable
              onPress={() => setCameraOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={both(photoUri || savedPhotoUrl ? markT("Take the roof photo again") : markT("Take roof photo"))}
              style={({ pressed }) => [styles.photoButton, pressed && styles.pressed]}
              testID="survey-take-photo"
            >
              <Ionicons name="camera-outline" size={20} color={colors.brandNavy} />
              <Text style={styles.photoButtonText}>{both(photoUri || savedPhotoUrl ? markT("Take the roof photo again") : markT("Take roof photo"))}</Text>
            </Pressable>
            {photoUri ? <LinkText title={t("Do not use this photo")} onPress={() => setPhotoUri(null)} testID="survey-drop-photo" /> : null}
            {savedPhotoUrl ? (
              busy === "remove-photo" ? (
                <ActivityIndicator color={colors.brandNavy} />
              ) : (
                <LinkText title={t("Remove the photo")} onPress={removeSavedPhoto} testID="survey-remove-photo" />
              )
            ) : null}
          </View>
        ) : null}
        <TextField {...field("specialInstruction")} multiline style={styles.multiline} containerStyle={styles.lastField} />
      </FormSection>

    </Screen>
  );
}

/** A tick box row with its words (the "same as billing" tick). */
function TickBox({ label, checked, onToggle, disabled, testID }) {
  return (
    <Pressable
      onPress={onToggle}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.tick, checked && styles.tickOn, pressed && styles.pressed]}
      testID={testID}
    >
      <Ionicons name={checked ? "checkbox" : "square-outline"} size={24} color={checked ? colors.brandNavy : colors.textSecondary} />
      <Text style={[typography.body, styles.tickText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hint: { marginBottom: spacing.md, color: colors.textSecondary },
  hybrid: { borderLeftWidth: 2, borderLeftColor: colors.cardBorder, paddingLeft: spacing.md },
  multiline: { minHeight: 80, textAlignVertical: "top" },
  tick: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: layout.listItem,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.lg,
    backgroundColor: colors.card,
  },
  tickOn: { borderColor: colors.brandNavy, backgroundColor: colors.navyTint },
  tickText: { flex: 1 },
  photoLabel: { ...typography.label, marginBottom: spacing.sm },
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: radius.md, backgroundColor: colors.pressed, marginBottom: spacing.sm },
  photoActions: { gap: spacing.sm, marginBottom: spacing.lg, alignItems: "center" },
  photoButton: {
    alignSelf: "stretch",
    minHeight: layout.button,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.card,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  photoButtonText: { ...typography.button, color: colors.brandNavy, flexShrink: 1 },
  pressed: { opacity: 0.85 },
  lastField: { marginBottom: 0 },
});

export default SiteSurveyScreen;
