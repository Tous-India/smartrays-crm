import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import TextField from "../../../components/TextField";
import PasswordField from "../../../components/PasswordField";
import ChoiceChips from "../../../components/ChoiceChips";
import Button from "../../../components/Button";
import ErrorBanner from "../../../components/ErrorBanner";
import FormSection from "../../../components/FormSection";
import StickyFooter from "../../../components/StickyFooter";
import useIsOnline from "../../../hooks/useIsOnline";
import { createUser } from "../api/hrApi";
import { CREATE_ROLE_OPTIONS, DEPARTMENT_OPTIONS, EMAIL_PATTERN, MIN_PASSWORD_LENGTH, WORK_TYPE_OPTIONS } from "../hr.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { messageFromError } from "../../../utils/apiError.utils";
import { confirmDone } from "../../../feedback/feedback";
import { spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * Add a person (2026-12-11, app parity B5), admin only — the web's New User
 * form, the fields that matter on a phone: name, email, phone, a first
 * password, role (Executive or Manager, as on the web), department and work
 * type. `POST /auth/register`; the server emails the welcome with a link to
 * set their own password. Salary, team, date of birth and the rest are
 * filled on the web afterwards.
 */
function AddUserScreen({ navigation }) {
  const isOnline = useIsOnline();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", role: "employee", department: null, workType: "field" });
  const [hidden, setHidden] = useState(true);
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (field) => (value) => setForm((current) => ({ ...current, [field]: value }));

  function check() {
    const found = {};
    if (!form.name.trim()) found.name = t("Write the name.");
    if (!EMAIL_PATTERN.test(form.email.trim())) found.email = t("Write a correct email.");
    if (form.password.length < MIN_PASSWORD_LENGTH) found.password = t("At least 8 letters or numbers.");
    setErrors(found);
    return Object.keys(found).length === 0;
  }

  async function save() {
    if (!check()) return;
    setSaving(true);
    setProblem(null);
    try {
      const response = await createUser({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
        password: form.password,
        role: form.role,
        ...(form.department ? { department: form.department } : {}),
        workType: form.workType,
      });
      const created = response.data.data;
      confirmDone(created?.welcomeEmail?.sent === false ? t("Person added. The welcome email could not be sent — send it again from their page.") : t("Person added. Welcome email sent."), {
        afterLeaving: true,
      });
      navigation.replace(SCREENS.USER_DETAIL, { userId: created._id, name: created.name });
    } catch (error) {
      setProblem(messageFromError(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen
      testID="add-user-screen"
      footer={
        <StickyFooter>
          <ErrorBanner message={problem} testID="add-user-error" />
          <Button title={t("Add person")} icon="person-add-outline" size="lg" onPress={save} loading={saving} disabled={!isOnline} testID="add-user-save" />
        </StickyFooter>
      }
    >
      <ScreenHeader title={t("Add person")} onBack={() => navigation.goBack()} />
      <FormSection title={t("Details")}>

      <TextField label={t("Name")} value={form.name} onChangeText={set("name")} autoCapitalize="words" error={errors.name} testID="add-user-name" />
      <TextField label={t("Email")} value={form.email} onChangeText={set("email")} keyboardType="email-address" error={errors.email} testID="add-user-email" />
      <TextField label={t("Phone (optional)")} value={form.phone} onChangeText={set("phone")} keyboardType="phone-pad" testID="add-user-phone" />
      <PasswordField
        label={t("First password")}
        value={form.password}
        onChangeText={set("password")}
        hidden={hidden}
        onToggleHidden={() => setHidden(!hidden)}
        error={errors.password}
        testID="add-user-password"
      />
      <Text style={styles.hint}>{t("They also get an email with a link to set their own password.")}</Text>
      </FormSection>

      <FormSection title={t("Role and work")}>
        <Text style={styles.label}>{t("Role")}</Text>
        <ChoiceChips options={CREATE_ROLE_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) }))} value={form.role} onChange={set("role")} testID="add-user-role" />

        <Text style={styles.label}>{t("Department")}</Text>
        <ChoiceChips options={DEPARTMENT_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) }))} value={form.department} onChange={set("department")} testID="add-user-department" />

        <Text style={styles.label}>{t("Work type")}</Text>
        <ChoiceChips options={WORK_TYPE_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) }))} value={form.workType} onChange={set("workType")} testID="add-user-work-type" />
        <Text style={styles.hint}>{t("Office staff are expected at the office; field staff check in anywhere with a photo.")}</Text>
      </FormSection>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { ...typography.small, marginTop: -spacing.sm, marginBottom: spacing.md },
  label: { ...typography.label, marginBottom: spacing.sm },
});

export default AddUserScreen;
