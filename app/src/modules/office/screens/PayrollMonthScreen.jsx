import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import useServerData from "../../../hooks/useServerData";
import { getPayrollReview } from "../api/officeApi";
import { payrollStatus } from "../payroll.utils";
import { formatAmount } from "../../expenses/expenses.utils";
import { formatMonth } from "../../../utils/date.utils";
import { colors, spacing, typography } from "../../../theme";
import { TONES } from "../../../theme/tones";
import { t } from "../../../i18n";

/**
 * One month's payroll, person by person (2026-12-10, redesign phase E),
 * read only: net pay, paid days of the month, leave and deductions, and
 * anything the review flagged. Flagged people come first.
 */
function PayrollMonthScreen({ route, navigation }) {
  const { month, year } = route.params;
  const review = useServerData(async () => (await getPayrollReview(month, year)).data.data);
  const data = review.data;
  const rows = [...(data?.rows || [])].sort((a, b) => (b.anomalies?.length || 0) - (a.anomalies?.length || 0) || String(a.name).localeCompare(String(b.name)));
  const status = payrollStatus(data?.status);

  return (
    <Screen onRefresh={review.refetch} refreshing={review.isRefreshing} testID="payroll-month-screen">
      <ScreenHeader title={formatMonth(new Date(year, month - 1, 1))} subtitle={t("Payroll")} onBack={() => navigation.goBack()} />
      <ListState isLoading={review.isLoading} error={review.error} onRetry={review.refetch} isEmpty={false} testID="payroll-month" />
      {data ? (
        <Card testID="payroll-month-totals">
          <View style={styles.row}>
            <Text style={[typography.small, styles.muted]}>{t("Net pay")}</Text>
            <StatusPill label={status.label} tone={status.tone} />
          </View>
          <Text style={[typography.title, styles.big]}>{formatAmount(data.totals.net)}</Text>
          <Text style={[typography.small, styles.muted]}>
            {t("{count} people · gross {gross} · deductions {deductions}", {
              count: data.totals.withRecord,
              gross: formatAmount(data.totals.gross),
              deductions: formatAmount(data.totals.deduction),
            })}
          </Text>
          {data.totals.flagged ? <Text style={[typography.small, styles.flag]}>{t("{count} to check", { count: data.totals.flagged })}</Text> : null}
        </Card>
      ) : null}

      {rows.map((row) => (
        <Card key={row.employeeId} testID={`payroll-person-${row.employeeId}`}>
          <View style={styles.row}>
            <Text style={[typography.body, styles.name]} numberOfLines={1}>
              {row.name}
            </Text>
            <Text style={[typography.body, styles.amount]}>{row.netAmount === null ? t("Not run") : formatAmount(row.netAmount)}</Text>
          </View>
          {row.paidDays !== null ? (
            <Text style={[typography.small, styles.muted]}>
              {t("Paid for {paid} of {days} days · present {present} · paid leave {leave}", {
                paid: row.paidDays,
                days: row.daysInMonth,
                present: row.presentDays,
                leave: row.paidLeaveDays,
              })}
              {row.deduction ? ` · ${t("deduction {amount}", { amount: formatAmount(row.deduction) })}` : ""}
            </Text>
          ) : null}
          {(row.anomalies || []).map((anomaly) => (
            <Text key={anomaly.code} style={[typography.small, styles.flag]}>
              {anomaly.detail}
            </Text>
          ))}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  muted: { color: colors.textSecondary, marginTop: 2 },
  big: { marginTop: spacing.xs },
  flag: { color: TONES.warning.fg, marginTop: spacing.xs, fontWeight: "600" },
  name: { flex: 1, fontWeight: "700" },
  amount: { fontWeight: "700" },
});

export default PayrollMonthScreen;
