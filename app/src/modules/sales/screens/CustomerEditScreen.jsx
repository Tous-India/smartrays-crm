import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import FormSection from "../../../components/FormSection";
import StickyFooter from "../../../components/StickyFooter";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import TextField from "../../../components/TextField";
import DateField from "../../../components/DateField";
import Button from "../../../components/Button";
import ErrorBanner from "../../../components/ErrorBanner";
import ConfirmSheet from "../../../components/ConfirmSheet";
import OpenInCrmButton from "../../../components/OpenInCrmButton";
import useServerData from "../../../hooks/useServerData";
import { getCustomer } from "../api/salesApi";
import { updateCustomer } from "../api/customerApi";
import { customerStatus } from "../sales.utils";
import { editChanges, editFormFrom, systemWarrantyEnd, validateEditForm } from "../customer.utils";
import { messageFromError } from "../../../utils/apiError.utils";
import { formatDate } from "../../../utils/date.utils";
import { confirmDone } from "../../../feedback/feedback";
import { colors, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * Edit a customer on the phone (2026-12-11, app B3) — customers.edit, the
 * same PATCH /customers/:id the web's edit form uses. The everyday fields:
 * name, phone, email, addresses; the installed system, its commissioning
 * date and warranty in years (the end date is shown as it is worked out,
 * never stored); brands; notes. Only what was changed is sent.
 *
 * Active / inactive is its own button, as on the web: making a customer
 * inactive completes every active project for them, so it asks first.
 *
 * Owner, project manager, billing type, GSTIN, net metering and subsidy stay
 * on the web ("Open in CRM"). Panel warranty is hidden (owner): not shown,
 * never sent.
 */
function CustomerEditScreen({ route, navigation }) {
  const { customerId } = route.params;
  const customer = useServerData(async () => (await getCustomer(customerId)).data.data, { deps: [customerId] });
  const record = customer.data;
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [askInactive, setAskInactive] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);

  // The form starts from the record once, so a background reload never wipes what is being typed.
  useEffect(() => {
    if (record && !form) setForm(editFormFrom(record));
  }, [record, form]);

  if (!record || !form) {
    return (
      <Screen testID="customer-edit-screen">
        <ScreenHeader title={t("Edit customer")} onBack={() => navigation.goBack()} />
        <ListState isLoading={customer.isLoading} error={customer.error} onRetry={customer.refetch} isEmpty={false} testID="customer-edit" />
      </Screen>
    );
  }

  const set = (field) => (value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };
  const warrantyEnd = systemWarrantyEnd(form.commissioningDate, form.systemWarrantyYears);
  const isActive = record.customerStatus !== "inactive";
  const pill = customerStatus(record.customerStatus);

  async function save() {
    const found = validateEditForm(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    const changes = editChanges(record, form);
    if (Object.keys(changes).length === 0) {
      navigation.goBack();
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      await updateCustomer(customerId, changes);
      navigation.goBack();
      confirmDone(t("Saved"), { afterLeaving: true });
    } catch (error) {
      setSaveError(messageFromError(error));
    } finally {
      setSaving(false);
    }
  }

  async function setActive(nextActive) {
    setStatusBusy(true);
    setSaveError(null);
    try {
      await updateCustomer(customerId, { customerStatus: nextActive ? "active" : "inactive" });
      setAskInactive(false);
      confirmDone(nextActive ? t("Customer is active") : t("Customer is inactive"));
      await customer.refetch();
    } catch (error) {
      setAskInactive(false);
      setSaveError(messageFromError(error));
    } finally {
      setStatusBusy(false);
    }
  }

  return (
    <Screen
      testID="customer-edit-screen"
      footer={
        <StickyFooter>
          <ErrorBanner message={saveError} testID="customer-edit-error" />
          <Button title={t("Save")} icon="checkmark-circle" size="lg" onPress={save} loading={saving} disabled={statusBusy} testID="customer-edit-save" />
        </StickyFooter>
      }
    >
      <ScreenHeader title={t("Edit customer")} subtitle={record.companyName} onBack={() => navigation.goBack()} />

      <FormSection title={t("Customer")}>
        <TextField label={t("Name")} value={form.companyName} onChangeText={set("companyName")} error={errors.companyName} autoCapitalize="words" testID="edit-companyName" />
        <TextField label={t("Phone")} value={form.phone} onChangeText={set("phone")} keyboardType="phone-pad" testID="edit-phone" />
        <TextField label={t("Email")} value={form.email} onChangeText={set("email")} error={errors.email} keyboardType="email-address" testID="edit-email" />
        <TextField label={t("Site address")} value={form.siteAddress} onChangeText={set("siteAddress")} multiline style={styles.multi} testID="edit-siteAddress" />
        <TextField label={t("Billing address")} value={form.billingAddress} onChangeText={set("billingAddress")} multiline style={styles.multi} testID="edit-billingAddress" />
      </FormSection>

      <FormSection title={t("Installed system")}>
        <TextField
          label={t("System")}
          value={form.systemDescription}
          onChangeText={set("systemDescription")}
          placeholder={t("e.g. 10 kW on-grid, 18 x 550 W panels")}
          multiline
          style={styles.multi}
          testID="edit-systemDescription"
        />
        <TextField
          label={t("Installed capacity (kW)")}
          value={form.installedCapacityKw}
          onChangeText={set("installedCapacityKw")}
          error={errors.installedCapacityKw}
          keyboardType="decimal-pad"
          testID="edit-installedCapacityKw"
        />
        <DateField label={t("Commissioning date")} value={form.commissioningDate} onChange={set("commissioningDate")} maximumDate={new Date()} testID="edit-commissioningDate" />
        {form.commissioningDate ? <Button title={t("Clear the date")} variant="ghost" onPress={() => set("commissioningDate")(null)} style={styles.clear} testID="edit-commissioningDate-clear" /> : null}
        <TextField
          label={t("System warranty (years)")}
          value={form.systemWarrantyYears}
          onChangeText={set("systemWarrantyYears")}
          error={errors.systemWarrantyYears}
          keyboardType="number-pad"
          maxLength={2}
          testID="edit-systemWarrantyYears"
        />
        <Text style={[typography.small, styles.hint]} testID="edit-warranty-end">
          {warrantyEnd ? t("Warranty ends on {date}", { date: formatDate(warrantyEnd) }) : t("Fill both to see when the warranty ends")}
        </Text>
        <TextField label={t("Panel brand")} value={form.panelBrand} onChangeText={set("panelBrand")} testID="edit-panelBrand" />
        <TextField label={t("Panel model")} value={form.panelModel} onChangeText={set("panelModel")} testID="edit-panelModel" />
        <TextField label={t("Inverter brand")} value={form.inverterBrand} onChangeText={set("inverterBrand")} testID="edit-inverterBrand" />
        <TextField label={t("Inverter model")} value={form.inverterModel} onChangeText={set("inverterModel")} testID="edit-inverterModel" />
        <TextField label={t("Notes")} value={form.notes} onChangeText={set("notes")} multiline style={styles.multi} testID="edit-notes" />
      </FormSection>

      <Card testID="customer-active-card">
        <View style={styles.statusRow}>
          <Text style={[typography.body, styles.statusText]}>{t("This customer is")}</Text>
          <StatusPill label={pill.label} tone={pill.tone} />
        </View>
        {isActive ? (
          <Button title={t("Make inactive")} icon="pause-circle-outline" variant="secondary" onPress={() => setAskInactive(true)} disabled={saving} style={styles.statusButton} testID="customer-make-inactive" />
        ) : (
          <Button
            title={t("Make active")}
            icon="play-circle-outline"
            variant="secondary"
            onPress={() => setActive(true)}
            loading={statusBusy}
            disabled={saving}
            style={styles.statusButton}
            testID="customer-make-active"
          />
        )}
      </Card>

      <Text style={[typography.small, styles.note]}>{t("Owner, project manager, billing and GST are changed in the CRM.")}</Text>
      <OpenInCrmButton path={`/customers/${customerId}`} style={styles.crm} testID="customer-edit-open-crm" />

      <ConfirmSheet
        visible={askInactive}
        title={t("Make this customer inactive?")}
        lines={[record.companyName, t("This completes every active project for this customer.")]}
        confirmTitle={t("Make inactive")}
        confirmIcon="pause-circle"
        tone="danger"
        busy={statusBusy}
        onConfirm={() => setActive(false)}
        onCancel={() => setAskInactive(false)}
        testID="customer-inactive-confirm"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  multi: { minHeight: 72, textAlignVertical: "top" },
  hint: { color: colors.textSecondary, marginTop: -spacing.sm, marginBottom: spacing.lg },
  clear: { alignSelf: "flex-start", marginTop: -spacing.md, marginBottom: spacing.sm },
  note: { color: colors.textSecondary, marginTop: spacing.sm },
  statusRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  statusText: { flex: 1 },
  statusButton: { marginTop: spacing.md },
  crm: { marginTop: spacing.sm, marginBottom: spacing.lg },
});

export default CustomerEditScreen;
