import { useState } from "react";
import Screen from "../../../components/Screen";
import FormSection from "../../../components/FormSection";
import StickyFooter from "../../../components/StickyFooter";
import ScreenHeader from "../../../components/ScreenHeader";
import TextField from "../../../components/TextField";
import ToggleRow from "../../../components/ToggleRow";
import Button from "../../../components/Button";
import ErrorBanner from "../../../components/ErrorBanner";
import ConfirmSheet from "../../../components/ConfirmSheet";
import { addCustomerContact, editCustomerContact, removeCustomerContact } from "../api/customerApi";
import { messageFromError } from "../../../utils/apiError.utils";
import { confirmDone } from "../../../feedback/feedback";
import { t } from "../../../i18n";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Add or change one of a customer's contacts (2026-12-11, app B3) —
 * customers.edit, the web's own contact endpoints: name (required), phone,
 * designation, email and "main contact". Changing one can also remove it,
 * after asking.
 *
 * route.params: `customerId`, and `contact` when changing an existing one.
 */
function ContactFormScreen({ route, navigation }) {
  const { customerId, contact } = route.params;
  const isNew = !contact;
  const [form, setForm] = useState({
    name: contact?.name || "",
    phone: contact?.phone || "",
    designation: contact?.designation || "",
    email: contact?.email || "",
    isPrimary: Boolean(contact?.isPrimary),
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [askRemove, setAskRemove] = useState(false);

  const set = (field) => (value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  async function run(key, action, doneText) {
    setBusy(key);
    setSaveError(null);
    try {
      await action();
      setAskRemove(false);
      navigation.goBack();
      confirmDone(doneText, { afterLeaving: true });
    } catch (error) {
      setAskRemove(false);
      setSaveError(messageFromError(error));
    } finally {
      setBusy(null);
    }
  }

  function save() {
    const found = {};
    if (!form.name.trim()) found.name = t("Please enter the name.");
    if (form.email.trim() && !EMAIL_PATTERN.test(form.email.trim())) found.email = t("Please enter a valid email.");
    setErrors(found);
    if (Object.keys(found).length) return;

    const body = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      designation: form.designation.trim(),
      email: form.email.trim() || null,
      isPrimary: form.isPrimary,
    };
    run("save", () => (isNew ? addCustomerContact(customerId, body) : editCustomerContact(customerId, contact._id, body)), t("Saved"));
  }

  return (
    <Screen
      testID="contact-form-screen"
      footer={
        <StickyFooter>
          <ErrorBanner message={saveError} testID="contact-error" />
          <Button title={t("Save")} icon="checkmark-circle" size="lg" onPress={save} loading={busy === "save"} disabled={busy !== null} testID="contact-save" />
        </StickyFooter>
      }
    >
      <ScreenHeader title={isNew ? t("Add contact") : t("Change contact")} onBack={() => navigation.goBack()} />

      <FormSection title={t("Contact details")}>
        <TextField label={t("Name")} value={form.name} onChangeText={set("name")} error={errors.name} autoCapitalize="words" testID="contact-name" />
        <TextField label={t("Phone")} value={form.phone} onChangeText={set("phone")} keyboardType="phone-pad" testID="contact-phone" />
        <TextField label={t("Designation")} value={form.designation} onChangeText={set("designation")} placeholder={t("e.g. Owner, Site in-charge")} testID="contact-designation" />
        <TextField label={t("Email")} value={form.email} onChangeText={set("email")} error={errors.email} keyboardType="email-address" testID="contact-email" />
        <ToggleRow label={t("Main contact")} hint={t("The first person we call")} value={form.isPrimary} onValueChange={set("isPrimary")} testID="contact-primary" />
      </FormSection>

      {!isNew ? (
        <Button title={t("Remove contact")} icon="trash-outline" variant="ghost" onPress={() => setAskRemove(true)} disabled={busy !== null} testID="contact-remove" />
      ) : null}

      <ConfirmSheet
        visible={askRemove}
        title={t("Remove this contact?")}
        lines={[contact?.name, contact?.phone]}
        confirmTitle={t("Remove contact")}
        confirmIcon="trash"
        tone="danger"
        busy={busy === "remove"}
        onConfirm={() => run("remove", () => removeCustomerContact(customerId, contact._id), t("Contact removed"))}
        onCancel={() => setAskRemove(false)}
        testID="contact-remove-confirm"
      />
    </Screen>
  );
}

export default ContactFormScreen;
