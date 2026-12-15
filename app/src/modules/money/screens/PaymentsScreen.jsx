import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import ListState from "../../../components/ListState";
import ChoiceChips from "../../../components/ChoiceChips";
import SegmentedControl from "../../../components/SegmentedControl";
import Tag from "../../../components/Tag";
import SearchBar from "../../../components/SearchBar";
import StatCard, { StatRow } from "../../../components/StatCard";
import useServerData from "../../../hooks/useServerData";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import { getCustomerMoney, listPayments, listProjects } from "../api/moneyApi";
import PaymentProofLink from "../components/PaymentProofLink";
import { ProjectCard, Figure } from "./ProjectsScreen";
import { PROJECT_FILTERS } from "../projects.utils";
import { listCustomers } from "../../sales/api/salesApi";
import { PERIODS, periodRange } from "../money.utils";
import { formatAmount, paymentModeName } from "../../expenses/expenses.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { formatDate } from "../../../utils/date.utils";
import { spacing, typography } from "../../../theme";
import { markT, t } from "../../../i18n";

const VIEWS = [
  { value: "all", label: markT("All payments") },
  { value: "projects", label: markT("By project") },
  { value: "customers", label: markT("By customer") },
];

/**
 * Payments received (2026-12-10, app redesign phase D), read only: the
 * period's total and each payment, newest first, with the customer's name.
 * Recording, editing or deleting a payment stays on the web, where each one
 * is confirmed and kept in the audit log. Tap a customer's payment to open
 * the customer.
 *
 * 2026-12-11 (app parity B4): the web's Payments tabs on a phone — All
 * payments (above), By project (each project's total, received, pending —
 * red when overdue — expenses and profit; a tap opens the project, where
 * money received is recorded) and By customer (the server's customer-money
 * sums, plus payments from before projects). Every figure is the server's.
 */
function PaymentsScreen({ navigation }) {
  const [view, setView] = useState("all");

  return (
    <Screen testID="payments-screen">
      <ScreenHeader title={t("Payments")} subtitle={t("Money received")} onBack={() => navigation.goBack()} />
      <SegmentedControl options={VIEWS.map((v) => ({ value: v.value, label: t(v.label) }))} value={view} onChange={setView} testID="payments-view" />
      <View style={styles.gap} />
      {view === "all" ? <AllPayments navigation={navigation} /> : null}
      {view === "projects" ? <ByProject navigation={navigation} /> : null}
      {view === "customers" ? <ByCustomer navigation={navigation} /> : null}
    </Screen>
  );
}

function AllPayments({ navigation }) {
  const { permissions } = useMyPermissions();
  const [period, setPeriod] = useState("this_month");
  const [query, setQuery] = useState("");
  const payments = useServerData(async () => (await listPayments(periodRange(period))).data.data, { deps: [period] });
  const seesCustomers = can(permissions, "customers", "view");
  const customers = useServerData(async () => (seesCustomers ? (await listCustomers()).data.data : []), { initialData: [], deps: [seesCustomers] });

  const nameById = new Map((customers.data || []).map((customer) => [String(customer._id), customer.companyName]));
  const nameOf = (payment) =>
    (payment.customerId && nameById.get(String(payment.customerId?._id || payment.customerId))) || payment.manualClientName || payment.contactName || t("Customer");
  const needle = query.trim().toLowerCase();
  const items = (payments.data?.items || []).filter((payment) => !needle || [nameOf(payment), payment.notes, payment.referenceNo, String(payment.amount)].some((text) => String(text || "").toLowerCase().includes(needle)));
  const total = items.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

  return (
    <>
      <ChoiceChips options={PERIODS.map((p) => ({ value: p.value, label: t(p.label) }))} value={period} onChange={setPeriod} testID="payments-period" />

      {payments.data ? (
        <StatRow>
          <StatCard label={t("{count} payments", { count: items.length })} value={formatAmount(total)} testID="payments-total" />
        </StatRow>
      ) : null}

      {(payments.data?.items || []).length > 3 ? (
        <SearchBar value={query} onChangeText={setQuery} placeholder={t("Search customer or note")} accessibilityLabel={t("Search payments")} style={styles.search} testID="payments-search" />
      ) : null}

      <ListState
        isLoading={payments.isLoading}
        error={payments.error}
        onRetry={payments.refetch}
        isEmpty={Boolean(payments.data) && items.length === 0}
        emptyText={needle ? t("None match.") : t("No payments in this period.")}
        skeleton="service"
        testID="payments-list"
      />

      {items.map((payment) => {
        const customerId = payment.customerId?._id || payment.customerId;
        return (
          <Card
            key={payment._id}
            onPress={customerId && seesCustomers ? () => navigation.navigate(SCREENS.CUSTOMER_DETAIL, { customerId: String(customerId) }) : undefined}
            testID={`payment-row-${payment._id}`}
          >
            <View style={styles.row}>
              <View style={styles.text}>
                <Text style={styles.name} numberOfLines={1}>
                  {nameOf(payment)}
                </Text>
                <Text style={typography.small} numberOfLines={2}>
                  {[formatDate(payment.date), payment.paymentMode ? paymentModeName(payment.paymentMode) : null, payment.referenceNo, payment.notes].filter(Boolean).join(" · ")}
                </Text>
                <PaymentProofLink payment={payment} />
              </View>
              <Text style={styles.amount}>{formatAmount(payment.amount)}</Text>
            </View>
          </Card>
        );
      })}
    </>
  );
}

function ByProject({ navigation }) {
  const [status, setStatus] = useState("ongoing");
  const projects = useServerData(async () => (await listProjects({ status })).data.data, { deps: [status] });
  const items = projects.data || [];

  return (
    <>
      <ChoiceChips options={PROJECT_FILTERS.map((f) => ({ value: f.value, label: t(f.label) }))} value={status} onChange={setStatus} testID="payments-projects-filter" />
      <ListState
        isLoading={projects.isLoading}
        error={projects.error}
        onRetry={projects.refetch}
        isEmpty={Boolean(projects.data) && items.length === 0}
        emptyText={status === "completed" ? t("No completed projects.") : t("No ongoing projects.")}
        skeleton="service"
        testID="payments-projects"
      />
      {items.map((project) => (
        <ProjectCard key={project._id} project={project} onPress={() => navigation.navigate(SCREENS.PROJECT_DETAIL, { projectId: String(project._id) })} />
      ))}
    </>
  );
}

function ByCustomer({ navigation }) {
  const { permissions } = useMyPermissions();
  const [query, setQuery] = useState("");
  const rows = useServerData(async () => (await getCustomerMoney()).data.data);
  const seesCustomers = can(permissions, "customers", "view");
  const needle = query.trim().toLowerCase();
  // Customers with money first; the rest (no project, nothing paid) after.
  const items = (rows.data || [])
    .filter((row) => !needle || String(row.name || "").toLowerCase().includes(needle))
    .filter((row) => needle || row.projects > 0 || row.earlierPaymentCount > 0);

  return (
    <>
      <SearchBar value={query} onChangeText={setQuery} placeholder={t("Find a customer")} accessibilityLabel={t("Find a customer")} style={styles.search} testID="payments-customer-search" />
      <ListState
        isLoading={rows.isLoading}
        error={rows.error}
        onRetry={rows.refetch}
        isEmpty={Boolean(rows.data) && items.length === 0}
        emptyText={needle ? t("None match.") : t("No customer has project money yet.")}
        skeleton="service"
        testID="payments-customers"
      />
      {items.map((row) => (
        <Card
          key={row.customerId}
          onPress={seesCustomers ? () => navigation.navigate(SCREENS.CUSTOMER_DETAIL, { customerId: String(row.customerId) }) : undefined}
          testID={`customer-money-${row.customerId}`}
        >
          <View style={styles.row}>
            <View style={styles.text}>
              <Text style={styles.name} numberOfLines={1}>
                {row.name}
              </Text>
              <Text style={typography.small}>{t("{count} projects", { count: row.projects })}</Text>
            </View>
            {row.overdue ? <Tag label={t("Overdue")} tone="danger" /> : null}
          </View>
          <View style={styles.figures}>
            <Figure label={t("Total")} value={formatAmount(row.total)} />
            <Figure label={t("Received")} value={formatAmount(row.received)} />
            <Figure label={t("Still to receive")} value={formatAmount(row.pending)} tone={row.overdue ? "danger" : undefined} testID={`customer-money-pending-${row.customerId}`} />
          </View>
          <View style={styles.figures}>
            <Figure label={t("Expenses")} value={formatAmount(row.expenses)} />
            <Figure label={t("Profit")} value={formatAmount(row.profit)} tone={row.profit < 0 ? "danger" : undefined} />
            <View style={styles.text} />
          </View>
          {row.earlierPaymentCount > 0 ? (
            <Text style={[typography.small, styles.earlier]}>
              {t("Earlier payments (before projects): {amount} in {count}", { amount: formatAmount(row.earlierPayments), count: row.earlierPaymentCount })}
            </Text>
          ) : null}
        </Card>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  gap: { height: spacing.md },
  figures: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  earlier: { marginTop: spacing.sm },
  search: { marginBottom: spacing.md },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  text: { flex: 1 },
  name: { ...typography.bodyStrong },
  amount: { ...typography.bodyStrong, fontWeight: "600" },
});

export default PaymentsScreen;
