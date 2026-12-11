import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import OpenInCrmButton from "../../money/components/OpenInCrmButton";
import { CRM_PAGES } from "../../money/crmLink";
import useServerData from "../../../hooks/useServerData";
import { getPayrollPeriods } from "../api/officeApi";
import { payrollStatus } from "../payroll.utils";
import { formatAmount } from "../../expenses/expenses.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { formatMonth } from "../../../utils/date.utils";
import { colors, radius, spacing, typography } from "../../../theme";
import { INK } from "../../../theme/tones";
import { t } from "../../../i18n";

/**
 * Payroll on the phone (2026-12-10, app redesign phase E), read only: each
 * month's run — its stage (Draft, In review, Approved, Paid), how many
 * people and the net pay — and a month opens person by person. Running,
 * approving and paying payroll stay on the web, where each step has its
 * checks; nothing here changes pay or how it is worked out.
 *
 * 2026-12-11 (app parity B4): also in the accountant's field app (Money
 * tab), and "Run or approve in CRM" opens the web's payroll page.
 */
function PayrollScreen({ navigation }) {
  const [year, setYear] = useState(new Date().getFullYear());
  const periods = useServerData(async () => (await getPayrollPeriods(year)).data.data, { deps: [year] });
  const rows = [...(periods.data?.rows || [])].sort((a, b) => b.month - a.month);
  const years = periods.data?.years || [year];

  return (
    <Screen onRefresh={periods.refetch} refreshing={periods.isRefreshing} testID="payroll-screen">
      <ScreenHeader title={t("Payroll")} subtitle={t("Approve and pay on the website")} onBack={() => navigation.goBack()} />
      <OpenInCrmButton path={CRM_PAGES.payroll} title={t("Run or approve in CRM")} style={styles.crm} testID="payroll-open-in-crm" />
      <View style={styles.yearBar}>
        <Pressable onPress={() => setYear(year - 1)} disabled={year <= Math.min(...years)} accessibilityRole="button" accessibilityLabel={t("Year before")} style={styles.arrow} testID="payroll-year-prev">
          <Ionicons name="chevron-back" size={24} color={colors.brandNavy} />
        </Pressable>
        <Text style={[typography.title, styles.year]}>{year}</Text>
        <Pressable onPress={() => setYear(year + 1)} disabled={year >= new Date().getFullYear()} accessibilityRole="button" accessibilityLabel={t("Next year")} style={styles.arrow} testID="payroll-year-next">
          <Ionicons name="chevron-forward" size={24} color={colors.brandNavy} />
        </Pressable>
      </View>

      <ListState
        isLoading={periods.isLoading}
        error={periods.error}
        onRetry={periods.refetch}
        isEmpty={Boolean(periods.data) && rows.length === 0}
        emptyText={t("No payroll run in this year.")}
        skeleton="service"
        testID="payroll-list"
      />

      {rows.map((row) => {
        const status = payrollStatus(row.status);
        return (
          <Card key={row.month} onPress={() => navigation.navigate(SCREENS.PAYROLL_MONTH, { month: row.month, year: row.year })} testID={`payroll-month-${row.month}`}>
            <View style={styles.row}>
              <Text style={[typography.body, styles.name]}>{formatMonth(new Date(row.year, row.month - 1, 1))}</Text>
              <StatusPill label={status.label} tone={status.tone} />
            </View>
            <Text style={[typography.title, styles.net]}>{formatAmount(row.netTotal)}</Text>
            <Text style={[typography.small, styles.sub]}>
              {t("{count} people · gross {gross} · deductions {deductions}", {
                count: row.employeeCount,
                gross: formatAmount(row.grossTotal),
                deductions: formatAmount(row.deductionTotal),
              })}
            </Text>
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  yearBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.md, padding: spacing.xs, borderRadius: radius.lg, borderWidth: 1, borderColor: INK[200], backgroundColor: "#ffffff" },
  arrow: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: INK[100] },
  year: { color: colors.textPrimary },
  crm: { marginBottom: spacing.md },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  name: { flex: 1, fontWeight: "700" },
  net: { marginTop: spacing.xs },
  sub: { marginTop: 2, color: colors.textSecondary },
});

export default PayrollScreen;
