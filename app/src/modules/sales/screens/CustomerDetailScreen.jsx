import { useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import ListItem from "../../../components/ListItem";
import Button from "../../../components/Button";
import OpenInCrmButton from "../../../components/OpenInCrmButton";
import ContactButtons from "../components/ContactButtons";
import SurveyList from "../../survey/components/SurveyList";
import AssignVisitButton from "../../visits/components/AssignVisitButton";
import useServerData from "../../../hooks/useServerData";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import { getCustomer, listCustomerContacts, listCustomerPayments } from "../api/salesApi";
import { listAmc } from "../../amc/api/amcApi";
import { amcState, customerAmcState } from "../../amc/amc.utils";
import { clientTypeLabel, customerStatus } from "../sales.utils";
import { systemWarrantyAlert, systemWarrantyText } from "../customer.utils";
import { formatAmount } from "../../expenses/expenses.utils";
import { formatDate } from "../../../utils/date.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { colors, spacing, typography } from "../../../theme";
import { INK, TONES } from "../../../theme/tones";
import { t } from "../../../i18n";

/**
 * One customer (2026-12-10, app redesign phase B): the company, its site,
 * the people to call, and the money received.
 *
 * 2026-12-11 (app B3): the installed system — what it is, when it was
 * commissioned, its warranty in years and when that ends (computed, as on
 * the web) — and the customer's AMC with its state; a tap opens the AMC.
 * Every list reloads when the screen is back in view (useServerData), so a
 * change made on the edit screens shows on return. With customers.edit: "Edit customer" (the everyday fields, the system and
 * its warranty, active / inactive) and add or edit contacts. Contracts, the
 * activity log, billing and logins open in the CRM. Panel warranty is
 * hidden (owner) and never shown here. Recording payments stays on the web,
 * where every money action has its own confirmation and audit trail.
 */
function CustomerDetailScreen({ route, navigation }) {
  const { customerId } = route.params;
  const { permissions } = useMyPermissions();
  const canEdit = can(permissions, "customers", "edit");
  const canSeeAmc = can(permissions, "amc", "view");
  const customer = useServerData(async () => (await getCustomer(customerId)).data.data, { deps: [customerId] });
  const contacts = useServerData(async () => (await listCustomerContacts(customerId)).data.data, { initialData: [], deps: [customerId] });
  const payments = useServerData(async () => (await listCustomerPayments(customerId)).data.data?.items || [], { initialData: [], deps: [customerId] });
  const amc = useServerData(async () => (canSeeAmc ? (await listAmc({ customerId })).data.data : []), { initialData: [], deps: [customerId, canSeeAmc] });

  const { refetch: refetchCustomer } = customer;
  const { refetch: refetchContacts } = contacts;
  const { refetch: refetchPayments } = payments;
  const { refetch: refetchAmc } = amc;
  const refresh = useCallback(() => {
    refetchCustomer();
    refetchContacts();
    refetchPayments();
    refetchAmc();
  }, [refetchCustomer, refetchContacts, refetchPayments, refetchAmc]);

  const record = customer.data;
  if (!record) {
    return (
      <Screen testID="customer-detail-screen">
        <ScreenHeader title={t("Customer")} onBack={() => navigation.goBack()} />
        <ListState isLoading={customer.isLoading} error={customer.error} onRetry={customer.refetch} isEmpty={false} testID="customer-detail" />
      </Screen>
    );
  }

  const pill = customerStatus(record.customerStatus);
  const amcPill = customerAmcState(amc.data || []);
  const warrantyPill = systemWarrantyAlert(record);
  const paymentRows = payments.data || [];
  const received = paymentRows.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const details = [
    [t("Email"), record.email],
    [t("Client type"), record.clientType ? clientTypeLabel(record.clientType) : null],
    [t("Site address"), record.siteAddress],
    [t("Billing address"), record.billingAddress],
  ].filter(([, value]) => value);
  const brandModel = (brand, model) => (brand || model ? [brand, model].filter(Boolean).join(" / ") : null);
  const system = [
    [t("System"), record.systemDescription, "customer-system"],
    [t("Installed"), record.installedCapacityKw ? `${record.installedCapacityKw} kW` : null, "customer-installed"],
    [t("Commissioned"), record.commissioningDate ? formatDate(record.commissioningDate) : null, "customer-commissioned"],
    [t("System warranty"), systemWarrantyText(record), "customer-warranty"],
    [t("Panels"), brandModel(record.panelBrand, record.panelModel), "customer-panels"],
    [t("Inverter"), brandModel(record.inverterBrand, record.inverterModel), "customer-inverter"],
  ].filter(([, value]) => value);

  return (
    <Screen onRefresh={refresh} refreshing={customer.isRefreshing} testID="customer-detail-screen">
      <ScreenHeader title={record.companyName} subtitle={record.phone || undefined} onBack={() => navigation.goBack()} />

      <Card>
        <View style={styles.pills}>
          <StatusPill label={pill.label} tone={pill.tone} testID="customer-status" />
          {amcPill ? <StatusPill label={amcPill.key === "ended" ? amcPill.label : t("AMC: {state}", { state: amcPill.label })} tone={amcPill.tone} testID="customer-amc-state" /> : null}
          {warrantyPill ? <StatusPill label={warrantyPill.label} tone={warrantyPill.tone} testID="customer-warranty-alert" /> : null}
        </View>
        <ContactButtons phone={record.phone} testID="customer" />
        {canEdit ? (
          <Button
            title={t("Edit customer")}
            icon="create-outline"
            variant="secondary"
            onPress={() => navigation.navigate(SCREENS.CUSTOMER_EDIT, { customerId })}
            style={styles.button}
            testID="customer-edit"
          />
        ) : null}
      </Card>

      {details.length ? (
        <Card>
          {details.map(([label, value]) => (
            <View key={label} style={styles.detail}>
              <Text style={[typography.small, styles.detailLabel]}>{label}</Text>
              <Text style={[typography.body, styles.detailValue]}>{value}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      {/* 2026-12-11 (app parity B2): send someone to this customer (services.create). */}
      <AssignVisitButton navigation={navigation} params={{ customerId, name: record.companyName }} testID="customer-assign-visit" />
      <Text style={[typography.label, styles.section]}>{t("Installed system")}</Text>
      <Card testID="customer-system-card">
        {system.length ? (
          system.map(([label, value, testID]) => (
            <View key={label} style={styles.detail}>
              <Text style={[typography.small, styles.detailLabel]}>{label}</Text>
              <Text style={[typography.body, styles.detailValue]} testID={testID}>
                {value}
              </Text>
            </View>
          ))
        ) : (
          <Text style={[typography.body, styles.detailLabel]}>{t("Not filled in yet.")}</Text>
        )}
      </Card>

      {canSeeAmc ? (
        <>
          <Text style={[typography.label, styles.section]}>{t("AMC")}</Text>
          <ListState
            isLoading={amc.isLoading}
            error={amc.error}
            onRetry={amc.refetch}
            isEmpty={(amc.data || []).length === 0}
            emptyText={t("No AMC for this customer.")}
            skeletonCount={1}
            testID="customer-amc"
          />
          {(amc.data || []).map((contract) => {
            const state = amcState(contract);
            return (
              <ListItem
                key={contract._id}
                icon="shield-checkmark"
                tone={state.tone}
                title={t("{start} to {end}", { start: formatDate(contract.startDate), end: formatDate(contract.renewalDate) })}
                subtitle={contract.amount ? `${state.label} · ${formatAmount(contract.amount)}` : state.label}
                onPress={() => navigation.navigate(SCREENS.AMC_DETAIL, { amcId: contract._id })}
                testID={`customer-amc-${contract._id}`}
              />
            );
          })}
        </>
      ) : null}

      <SurveyList
        target={{ customerId, name: record.companyName, phone: record.phone, address: record.billingAddress || record.siteAddress }}
        navigation={navigation}
        testID="customer-surveys"
      />

      <View style={styles.sectionRow}>
        <Text style={[typography.label, styles.sectionTitle]}>{t("Contacts")}</Text>
        {canEdit ? (
          <Button title={t("Add contact")} icon="person-add" variant="ghost" onPress={() => navigation.navigate(SCREENS.CONTACT_FORM, { customerId })} testID="customer-contact-add" />
        ) : null}
      </View>
      <ListState
        isLoading={contacts.isLoading}
        error={contacts.error}
        onRetry={contacts.refetch}
        isEmpty={(contacts.data || []).length === 0}
        emptyText={t("No contacts saved.")}
        skeletonCount={1}
        testID="customer-contacts"
      />
      {(contacts.data || []).map((contact) => (
        <Card key={contact._id} testID={`customer-contact-${contact._id}`}>
          <View style={styles.contactTop}>
            <Text style={[typography.body, styles.contactName]} numberOfLines={1}>
              {contact.name}
            </Text>
            {contact.isPrimary ? <StatusPill label={t("Main contact")} tone="info" /> : null}
          </View>
          {contact.designation || contact.phone ? (
            <Text style={[typography.small, styles.detailLabel]}>{[contact.designation, contact.phone].filter(Boolean).join(" · ")}</Text>
          ) : null}
          <ContactButtons phone={contact.phone} testID={`customer-contact-${contact._id}`} />
          {canEdit ? (
            <Button
              title={t("Change contact")}
              icon="create-outline"
              variant="ghost"
              onPress={() => navigation.navigate(SCREENS.CONTACT_FORM, { customerId, contact })}
              testID={`customer-contact-edit-${contact._id}`}
            />
          ) : null}
        </Card>
      ))}

      <Text style={[typography.label, styles.section]}>{t("Payments received")}</Text>
      <ListState
        isLoading={payments.isLoading}
        error={payments.error}
        onRetry={payments.refetch}
        isEmpty={paymentRows.length === 0}
        emptyText={t("No payments recorded.")}
        skeletonCount={1}
        testID="customer-payments"
      />
      {paymentRows.length ? (
        <Card testID="customer-payments-total">
          <Text style={[typography.small, styles.detailLabel]}>{t("Total received")}</Text>
          <Text style={[typography.title, styles.total]}>{formatAmount(received)}</Text>
          {paymentRows.map((payment) => (
            <View key={payment._id} style={styles.payment} testID={`customer-payment-${payment._id}`}>
              <View style={styles.paymentText}>
                <Text style={typography.body}>{formatDate(payment.date)}</Text>
                {payment.notes ? (
                  <Text style={[typography.small, styles.detailLabel]} numberOfLines={2}>
                    {payment.notes}
                  </Text>
                ) : null}
              </View>
              <Text style={[typography.body, styles.amount]}>{formatAmount(payment.amount)}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      {/* Contracts, the activity log, billing details and logins: on the web. */}
      <Text style={[typography.small, styles.crmNote]}>{t("Contracts, activity history and billing are in the CRM.")}</Text>
      <OpenInCrmButton path={`/customers/${customerId}`} style={styles.crm} testID="customer-open-crm" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  button: { marginTop: spacing.md },
  detail: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: INK[200] },
  detailLabel: { color: colors.textSecondary },
  detailValue: { marginTop: 2 },
  section: { marginTop: spacing.lg, marginBottom: spacing.sm },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.lg, marginBottom: spacing.xs },
  sectionTitle: { flex: 1 },
  contactTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  contactName: { flex: 1, fontWeight: "700" },
  total: { color: TONES.success.fg, marginBottom: spacing.sm },
  payment: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: INK[200] },
  paymentText: { flex: 1 },
  amount: { fontWeight: "700", color: TONES.success.fg },
  crmNote: { marginTop: spacing.xl, color: colors.textSecondary },
  crm: { marginTop: spacing.sm, marginBottom: spacing.lg },
});

export default CustomerDetailScreen;
