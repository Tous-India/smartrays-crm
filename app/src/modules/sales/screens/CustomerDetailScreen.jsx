import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import ContactButtons from "../components/ContactButtons";
import SurveyList from "../../survey/components/SurveyList";
import AssignVisitButton from "../../visits/components/AssignVisitButton";
import useServerData from "../../../hooks/useServerData";
import { getCustomer, listCustomerContacts, listCustomerPayments } from "../api/salesApi";
import { clientTypeLabel, customerStatus } from "../sales.utils";
import { formatAmount } from "../../expenses/expenses.utils";
import { formatDate } from "../../../utils/date.utils";
import { colors, spacing, typography } from "../../../theme";
import { INK, TONES } from "../../../theme/tones";
import { t } from "../../../i18n";

/**
 * One customer (2026-12-10, app redesign phase B), read only: the company,
 * its site, the people to call, and the money received. Editing customers
 * and recording payments stay on the web, where every money action has its
 * own confirmation and audit trail.
 */
function CustomerDetailScreen({ route, navigation }) {
  const { customerId } = route.params;
  const customer = useServerData(async () => (await getCustomer(customerId)).data.data);
  const contacts = useServerData(async () => (await listCustomerContacts(customerId)).data.data, { initialData: [] });
  const payments = useServerData(async () => (await listCustomerPayments(customerId)).data.data?.items || [], { initialData: [] });

  const refresh = () => {
    customer.refetch();
    contacts.refetch();
    payments.refetch();
  };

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
  const paymentRows = payments.data || [];
  const received = paymentRows.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const details = [
    [t("Email"), record.email],
    [t("Client type"), record.clientType ? clientTypeLabel(record.clientType) : null],
    [t("Site address"), record.siteAddress],
    [t("Billing address"), record.billingAddress],
    [t("Installed"), record.installedCapacityKw ? `${record.installedCapacityKw} kW` : null],
    [t("Commissioned"), record.commissioningDate ? formatDate(record.commissioningDate) : null],
  ].filter(([, value]) => value);

  return (
    <Screen onRefresh={refresh} refreshing={customer.isRefreshing} testID="customer-detail-screen">
      <ScreenHeader title={record.companyName} subtitle={record.phone || undefined} onBack={() => navigation.goBack()} />

      <Card>
        <View style={styles.pills}>
          <StatusPill label={pill.label} tone={pill.tone} testID="customer-status" />
        </View>
        <ContactButtons phone={record.phone} testID="customer" />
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

      <SurveyList
        target={{ customerId, name: record.companyName, phone: record.phone, address: record.billingAddress || record.siteAddress }}
        navigation={navigation}
        testID="customer-surveys"
      />

      <Text style={[typography.label, styles.section]}>{t("Contacts")}</Text>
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  pills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  detail: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: INK[200] },
  detailLabel: { color: colors.textSecondary },
  detailValue: { marginTop: 2 },
  section: { marginTop: spacing.lg, marginBottom: spacing.sm },
  contactTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  contactName: { flex: 1, fontWeight: "700" },
  total: { color: TONES.success.fg, marginBottom: spacing.sm },
  payment: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: INK[200] },
  paymentText: { flex: 1 },
  amount: { fontWeight: "700", color: TONES.success.fg },
});

export default CustomerDetailScreen;
