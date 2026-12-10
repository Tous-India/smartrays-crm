import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import ListState from "../../../components/ListState";
import ChoiceChips from "../../../components/ChoiceChips";
import TextField from "../../../components/TextField";
import useServerData from "../../../hooks/useServerData";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import { listPayments } from "../api/moneyApi";
import { listCustomers } from "../../sales/api/salesApi";
import { PERIODS, periodRange } from "../money.utils";
import { formatAmount } from "../../expenses/expenses.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { formatDate } from "../../../utils/date.utils";
import { colors, spacing, typography } from "../../../theme";
import { TONES } from "../../../theme/tones";
import { t } from "../../../i18n";

/**
 * Payments received (2026-12-10, app redesign phase D), read only: the
 * period's total and each payment, newest first, with the customer's name.
 * Recording, editing or deleting a payment stays on the web, where each one
 * is confirmed and kept in the audit log. Tap a customer's payment to open
 * the customer.
 */
function PaymentsScreen({ navigation }) {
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
  const items = (payments.data?.items || []).filter((payment) => !needle || [nameOf(payment), payment.notes, String(payment.amount)].some((text) => String(text || "").toLowerCase().includes(needle)));
  const total = items.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

  return (
    <Screen onRefresh={payments.refetch} refreshing={payments.isRefreshing} testID="payments-screen">
      <ScreenHeader title={t("Payments")} subtitle={t("Money received")} onBack={() => navigation.goBack()} />
      <ChoiceChips options={PERIODS.map((p) => ({ value: p.value, label: t(p.label) }))} value={period} onChange={setPeriod} testID="payments-period" />

      {payments.data ? (
        <Card testID="payments-total">
          <Text style={[typography.small, styles.muted]}>{t("{count} payments", { count: items.length })}</Text>
          <Text style={[typography.title, styles.total]}>{formatAmount(total)}</Text>
        </Card>
      ) : null}

      {(payments.data?.items || []).length > 3 ? (
        <TextField value={query} onChangeText={setQuery} placeholder={t("Search customer or note")} accessibilityLabel={t("Search payments")} testID="payments-search" />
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
                <Text style={[typography.body, styles.name]} numberOfLines={1}>
                  {nameOf(payment)}
                </Text>
                <Text style={[typography.small, styles.muted]} numberOfLines={2}>
                  {[formatDate(payment.date), payment.notes].filter(Boolean).join(" · ")}
                </Text>
              </View>
              <Text style={[typography.body, styles.amount]}>{formatAmount(payment.amount)}</Text>
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  muted: { color: colors.textSecondary },
  total: { color: TONES.success.fg, marginTop: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  text: { flex: 1 },
  name: { fontWeight: "700" },
  amount: { fontWeight: "700", color: TONES.success.fg },
});

export default PaymentsScreen;
