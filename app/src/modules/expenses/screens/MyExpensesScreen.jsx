import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import ListState from "../../../components/ListState";
import Button from "../../../components/Button";
import SectionTitle from "../../../components/SectionTitle";
import OfflineNote from "../../../components/OfflineNote";
import LinkText from "../../../components/LinkText";
import ErrorBanner from "../../../components/ErrorBanner";
import useServerData from "../../../hooks/useServerData";
import useIsOnline from "../../../hooks/useIsOnline";
import ExpenseCard from "../components/ExpenseCard";
import { listMyExpenses, withdrawClaim } from "../api/expenseApi";
import { formatAmount } from "../expenses.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { messageFromError } from "../../../utils/apiError.utils";
import { spacing, typography } from "../../../theme";
import { t } from "../../../i18n";
import { confirmDone } from "../../../feedback/feedback";

/**
 * My expenses (2026-12-07): what I claimed, what is approved and still to
 * be paid back, and the way in to a new claim. A claim still waiting can be
 * withdrawn; once decided only an admin can remove it (the server says so).
 */
function MyExpensesScreen({ navigation }) {
  const isOnline = useIsOnline();
  const expenses = useServerData(async () => (await listMyExpenses()).data.data, { initialData: null });
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);
  const totals = expenses.data?.totals || {};
  const items = expenses.data?.items || [];

  async function withdraw(expenseId) {
    setBusyId(expenseId);
    setError(null);
    try {
      await withdrawClaim(expenseId);
      confirmDone(t("Claim withdrawn"));
      await expenses.refetch();
    } catch (withdrawError) {
      setError(messageFromError(withdrawError));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Screen onRefresh={expenses.refetch} refreshing={expenses.isRefreshing} testID="my-expenses-screen">
      <ScreenHeader title={t("My expenses")} subtitle={t("Money you paid for work")} onBack={() => navigation.goBack()} />

      {expenses.data ? (
        <Card testID="my-expenses-totals">
          <View style={styles.totals}>
            <Total label={t("Waiting")} value={totals.pending} />
            <Total label={t("To be paid back")} value={totals.owedBack} />
          </View>
        </Card>
      ) : null}

      <Button
        title={t("Claim an expense")}
        icon="add-circle-outline"
        size="lg"
        onPress={() => navigation.navigate(SCREENS.CLAIM_EXPENSE)}
        disabled={!isOnline}
        testID="my-expenses-claim"
      />
      {!isOnline ? <OfflineNote what={t("claiming an expense")} /> : null}

      <ErrorBanner message={error} testID="my-expenses-error" />
      <SectionTitle title={t("My claims")} style={styles.section} />
      <ListState
        isLoading={expenses.isLoading}
        error={expenses.error}
        isEmpty={Boolean(expenses.data) && items.length === 0}
        emptyText={t("No claims yet.")}
        onRetry={expenses.refetch}
        testID="my-expenses-list"
      />
      {items.map((expense) => (
        <ExpenseCard key={expense._id} expense={expense} testID={`my-expense-${expense._id}`}>
          {expense.status === "pending" ? (
            <View style={styles.action}>
              <LinkText
                title={busyId === expense._id ? t("Withdrawing…") : t("Withdraw claim")}
                onPress={() => withdraw(expense._id)}
                testID={`my-expense-${expense._id}-withdraw`}
              />
            </View>
          ) : null}
        </ExpenseCard>
      ))}
    </Screen>
  );
}

function Total({ label, value }) {
  return (
    <View style={styles.total}>
      <Text style={typography.small}>{label}</Text>
      <Text style={typography.kpi}>{formatAmount(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  totals: { flexDirection: "row", gap: spacing.lg },
  total: { flex: 1 },
  section: { marginTop: spacing.xl },
  action: { marginTop: spacing.sm, alignSelf: "flex-start" },
});

export default MyExpensesScreen;
