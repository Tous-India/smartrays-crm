import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import StatCard, { StatRow } from "../../../components/StatCard";
import ListState from "../../../components/ListState";
import ChoiceChips from "../../../components/ChoiceChips";
import useServerData from "../../../hooks/useServerData";
import { getMoneySummary } from "../api/moneyApi";
import { PERIODS, monthLabel, periodRange } from "../money.utils";
import { formatAmount } from "../../expenses/expenses.utils";
import { colors, spacing, typography } from "../../../theme";
import { INK } from "../../../theme/tones";
import { t } from "../../../i18n";

/**
 * Money In vs Out (2026-12-10, app redesign phase D) — the web's money page
 * on a phone: payments received against approved expenses for a period,
 * month by month as paired bars (navy In, red Out, as on the web's chart),
 * where the money went, and the customers with the most movement. Read only.
 * Since 2026-12-11 (owner Part 3) the server counts project money only; the
 * answer's shape is unchanged (it adds byProject, not shown here).
 * 2026-12-11 (app parity B4): In and Out are the design system's KPI cards.
 * 2026-12-12 (app redesign v2): In, Out and Net as three small white stat
 * cards; the bars navy (In) and grey (Out) — no status colour on a chart.
 */
function MoneyScreen({ navigation }) {
  const [period, setPeriod] = useState("this_month");
  const range = periodRange(period);
  const summary = useServerData(async () => (await getMoneySummary(range)).data.data, { deps: [period] });
  const data = summary.data;
  const totals = data?.totals || { moneyIn: 0, moneyOut: 0, net: 0 };
  const months = data?.byMonth || [];
  const biggest = Math.max(1, ...months.map((row) => Math.max(row.moneyIn, row.moneyOut)));

  return (
    <Screen onRefresh={summary.refetch} refreshing={summary.isRefreshing} testID="money-screen">
      <ScreenHeader title={t("Money In vs Out")} subtitle={t("Project money: payments received and approved expenses")} onBack={() => navigation.goBack()} />
      <ChoiceChips options={PERIODS.map((p) => ({ value: p.value, label: t(p.label) }))} value={period} onChange={setPeriod} testID="money-period" />

      <ListState isLoading={summary.isLoading} error={summary.error} onRetry={summary.refetch} isEmpty={false} testID="money" />

      {data ? (
        <>
          <StatRow>
            <StatCard label={t("Money In")} value={formatAmount(totals.moneyIn)} testID="money-in" />
            <StatCard label={t("Money Out")} value={formatAmount(totals.moneyOut)} testID="money-out" />
            <StatCard label={t("Net (In − Out)")} value={formatAmount(totals.net)} testID="money-net" />
          </StatRow>

          {months.length ? (
            <Card>
              <Text style={styles.cardTitle}>{t("By month")}</Text>
              {months.map((row) => (
                <View key={row.month} style={styles.month} testID={`money-month-${row.month}`}>
                  <Text style={[typography.small, styles.monthName]}>{monthLabel(row.month)}</Text>
                  <Bar value={row.moneyIn} max={biggest} color={colors.brandNavy} label={formatAmount(row.moneyIn)} />
                  <Bar value={row.moneyOut} max={biggest} color={colors.textMuted} label={formatAmount(row.moneyOut)} />
                </View>
              ))}
              <View style={styles.legend}>
                <Legend color={colors.brandNavy} label={t("Money In")} />
                <Legend color={colors.textMuted} label={t("Money Out")} />
              </View>
            </Card>
          ) : null}

          {data.byCategory?.length ? (
            <Card>
              <Text style={styles.cardTitle}>{t("Where the money went")}</Text>
              {data.byCategory.map((row) => (
                <Line key={row.category || row.label} label={row.label} value={formatAmount(row.total)} />
              ))}
            </Card>
          ) : null}

          {data.byCustomer?.length ? (
            <Card>
              <Text style={styles.cardTitle}>{t("By customer")}</Text>
              {data.byCustomer.slice(0, 8).map((row) => (
                <View key={row.customerId || row.name} style={styles.customer}>
                  <Text style={styles.customerName} numberOfLines={1}>
                    {row.name}
                  </Text>
                  <Text style={typography.small}>
                    {t("In {amountIn} · Out {amountOut}", { amountIn: formatAmount(row.moneyIn), amountOut: formatAmount(row.moneyOut) })}
                  </Text>
                </View>
              ))}
            </Card>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

function Bar({ value, max, color, label }) {
  return (
    <View style={styles.barRow}>
      <View style={styles.barTrack}>
        <View style={[styles.bar, { width: `${Math.max(value > 0 ? 2 : 0, (value / max) * 100)}%`, backgroundColor: color }]} />
      </View>
      <Text style={styles.barLabel}>{label}</Text>
    </View>
  );
}

function Legend({ color, label }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={typography.small}>{label}</Text>
    </View>
  );
}

function Line({ label, value }) {
  return (
    <View style={styles.line}>
      <Text style={styles.lineLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text style={styles.lineValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cardTitle: { ...typography.heading, marginBottom: spacing.sm },
  month: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.cardBorder },
  monthName: { ...typography.small, fontWeight: "600", color: colors.textPrimary, marginBottom: spacing.xs },
  barRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: 2 },
  barTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: INK[100], overflow: "hidden" },
  bar: { height: 8, borderRadius: 4 },
  barLabel: { ...typography.small, width: 110, textAlign: "right", color: colors.textLabel },
  legend: { flexDirection: "row", gap: spacing.lg, marginTop: spacing.md },
  legendItem: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  dot: { width: 10, height: 10, borderRadius: 5 },
  line: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.cardBorder },
  lineLabel: { ...typography.body, flex: 1 },
  lineValue: { ...typography.bodyStrong },
  customer: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.cardBorder },
  customerName: { ...typography.bodyStrong },
});

export default MoneyScreen;
