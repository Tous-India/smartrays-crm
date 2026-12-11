import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import TeamClaimsSection from "../../team/components/TeamClaimsSection";
import useServerData from "../../../hooks/useServerData";
import useIsOnline from "../../../hooks/useIsOnline";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import useSessionStore from "../../../store/sessionStore";
import { listExpenses } from "../api/moneyApi";
import { formatAmount } from "../../expenses/expenses.utils";
import { radius, spacing, typography } from "../../../theme";
import { TONES } from "../../../theme/tones";
import { markT, t } from "../../../i18n";

const VIEWS = [
  { value: "pending", label: markT("Waiting"), tone: "warning", total: "pending", match: (e) => e.status === "pending" },
  { value: "owed", label: markT("Owed back"), tone: "info", total: "owedBack", match: (e) => e.kind === "claim" && e.status === "approved" && !e.paidBackAt },
  { value: "approved", label: markT("Approved"), tone: "success", total: "approved", match: (e) => e.status === "approved" },
  { value: "rejected", label: markT("Rejected"), tone: "danger", total: "rejected", match: (e) => e.status === "rejected" },
];

/**
 * Expenses for the office (2026-12-10, app redesign phase D): everyone's
 * (expenses.view_all) or the team's claims, by what needs doing — Waiting,
 * Owed back, Approved, Rejected — each tile with its count and total.
 * Approve, Reject and Mark paid back all confirm first (TeamClaimsSection).
 *
 * 2026-12-11 (app parity B4): titled "Claims", as on the web. With
 * expenses.approve (the accountant, a manager, admin) Approve / Reject show
 * on a waiting claim — never on your own unless you are admin (the web's
 * ExpenseDetailDrawer rule); with expenses.record, Mark paid back. The
 * server still decides: a non-admin may only decide their own team's claims,
 * and its answer is shown on the card.
 */
function ExpensesOfficeScreen({ navigation }) {
  const { permissions } = useMyPermissions();
  const isOnline = useIsOnline();
  const scope = can(permissions, "expenses", "view_all") ? "all" : "team";
  const [view, setView] = useState("pending");
  const me = useSessionStore((state) => state.user);
  const canDecide = (expense) => me?.role === "admin" || String(expense.employeeId?._id || expense.employeeId) !== String(me?._id);
  const expenses = useServerData(async () => (permissions ? (await listExpenses({ scope })).data.data : null), { deps: [scope, Boolean(permissions)] });

  const items = expenses.data?.items || [];
  const totals = expenses.data?.totals || {};
  const current = VIEWS.find((v) => v.value === view);
  const shown = { ...expenses, data: expenses.data ? { ...expenses.data, items: items.filter(current.match) } : null };

  return (
    <Screen onRefresh={expenses.refetch} refreshing={expenses.isRefreshing} testID="expenses-office-screen">
      <ScreenHeader
        title={t("Claims")}
        subtitle={scope === "all" ? t("Everyone's claims and spending") : t("Your team's claims")}
        onBack={() => navigation.goBack()}
      />
      <View style={styles.tiles} accessibilityRole="tablist">
        {VIEWS.map((v) => {
          const tone = TONES[v.tone];
          const selected = v.value === view;
          const count = items.filter(v.match).length;
          return (
            <Pressable
              key={v.value}
              onPress={() => setView(v.value)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={`${t(v.label)}: ${count}, ${formatAmount(totals[v.total] || 0)}`}
              style={[styles.tile, { backgroundColor: tone.bg, borderColor: selected ? tone.fg : tone.border }, selected && styles.selected]}
              testID={`expenses-view-${v.value}`}
            >
              <Text style={[typography.small, styles.tileLabel, { color: tone.fg }]}>
                {t(v.label)} · {count}
              </Text>
              <Text style={[typography.body, styles.tileAmount, { color: tone.fg }]} numberOfLines={1} adjustsFontSizeToFit>
                {formatAmount(totals[v.total] || 0)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <TeamClaimsSection
        claims={shown}
        canApprove={can(permissions, "expenses", "approve")}
        canRecord={can(permissions, "expenses", "record")}
        isOnline={isOnline}
        canDecide={canDecide}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.md },
  tile: { flexGrow: 1, flexBasis: "45%", minHeight: 64, borderWidth: 1, borderRadius: radius.lg, padding: spacing.sm, justifyContent: "center" },
  selected: { borderWidth: 2 },
  tileLabel: { fontWeight: "600" },
  tileAmount: { fontWeight: "700", marginTop: 2 },
});

export default ExpensesOfficeScreen;
