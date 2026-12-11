import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import ListState from "../../../components/ListState";
import ChoiceChips from "../../../components/ChoiceChips";
import useServerData from "../../../hooks/useServerData";
import { getMoneySummary } from "../api/moneyApi";
import { PERIODS, monthLabel, periodRange } from "../money.utils";
import { formatAmount } from "../../expenses/expenses.utils";
import { colors, radius, spacing, typography } from "../../../theme";
import { INK, NAVY, TONES } from "../../../theme/tones";
import { t } from "../../../i18n";

/**
 * Money In vs Out (2026-12-10, app redesign phase D) — the web's money page
 * on a phone: payments received against approved expenses for a period,
 * month by month as paired bars (navy In, red Out, as on the web's chart),
 * where the money went, and the customers with the most movement. Read only.
 * Since 2026-12-11 (owner Part 3) the server counts project money only; the
 * answer's shape is unchanged (it adds byProject, not shown here).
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
          <View style={styles.kpis}>
            <Kpi label={t("Money In")} value={formatAmount(totals.moneyIn)} tone="success" testID="money-in" />
            <Kpi label={t("Money Out")} value={formatAmount(totals.moneyOut)} tone="danger" testID="money-out" />
          </View>
          <Card testID="money-net">
            <Text style={[typography.small, styles.muted]}>{t("Net (In − Out)")}</Text>
            <Text style={[typography.title, styles.net, { color: totals.net < 0 ? TONES.danger.fg : TONES.success.fg }]}>{formatAmount(totals.net)}</Text>
          </Card>

          {months.length ? (
            <Card>
              <Text style={[typography.label, styles.cardTitle]}>{t("By month")}</Text>
              {months.map((row) => (
                <View key={row.month} style={styles.month} testID={`money-month-${row.month}`}>
                  <Text style={[typography.small, styles.monthName]}>{monthLabel(row.month)}</Text>
                  <Bar value={row.moneyIn} max={biggest} color={NAVY[700] || colors.brandNavy} label={formatAmount(row.moneyIn)} />
                  <Bar value={row.moneyOut} max={biggest} color={TONES.danger.solid} label={formatAmount(row.moneyOut)} />
                </View>
              ))}
              <View style={styles.legend}>
                <Legend color={NAVY[700] || colors.brandNavy} label={t("Money In")} />
                <Legend color={TONES.danger.solid} label={t("Money Out")} />
              </View>
            </Card>
          ) : null}

          {data.byCategory?.length ? (
            <Card>
              <Text style={[typography.label, styles.cardTitle]}>{t("Where the money went")}</Text>
              {data.byCategory.map((row) => (
                <Line key={row.category || row.label} label={row.label} value={formatAmount(row.total)} />
              ))}
            </Card>
          ) : null}

          {data.byCustomer?.length ? (
            <Card>
              <Text style={[typography.label, styles.cardTitle]}>{t("By customer")}</Text>
              {data.byCustomer.slice(0, 8).map((row) => (
                <View key={row.customerId || row.name} style={styles.customer}>
                  <Text style={[typography.body, styles.customerName]} numberOfLines={1}>
                    {row.name}
                  </Text>
                  <Text style={[typography.small, styles.muted]}>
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

function Kpi({ label, value, tone, testID }) {
  const palette = TONES[tone];
  return (
    <View style={[styles.kpi, { backgroundColor: palette.bg, borderColor: palette.border }]} testID={testID}>
      <Text style={[typography.small, { color: palette.fg }]}>{label}</Text>
      <Text style={[typography.title, styles.kpiValue, { color: palette.fg }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

function Bar({ value, max, color, label }) {
  return (
    <View style={styles.barRow}>
      <View style={styles.barTrack}>
        <View style={[styles.bar, { width: `${Math.max(value > 0 ? 2 : 0, (value / max) * 100)}%`, backgroundColor: color }]} />
      </View>
      <Text style={[typography.small, styles.barLabel]}>{label}</Text>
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
      <Text style={[typography.body, styles.lineLabel]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[typography.body, styles.lineValue]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  kpis: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md, marginBottom: spacing.md },
  kpi: { flex: 1, borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, minHeight: 76, justifyContent: "center" },
  kpiValue: { marginTop: 2 },
  muted: { color: colors.textSecondary },
  net: { marginTop: 2 },
  cardTitle: { marginBottom: spacing.sm },
  month: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: INK[200] },
  monthName: { fontWeight: "700", color: colors.textPrimary, marginBottom: spacing.xs },
  barRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: 2 },
  barTrack: { flex: 1, height: 12, borderRadius: 6, backgroundColor: INK[100], overflow: "hidden" },
  bar: { height: 12, borderRadius: 6 },
  barLabel: { width: 110, textAlign: "right", color: colors.textLabel },
  legend: { flexDirection: "row", gap: spacing.lg, marginTop: spacing.md },
  legendItem: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  dot: { width: 12, height: 12, borderRadius: 6 },
  line: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: INK[200] },
  lineLabel: { flex: 1 },
  lineValue: { fontWeight: "700" },
  customer: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: INK[200] },
  customerName: { fontWeight: "600" },
});

export default MoneyScreen;
