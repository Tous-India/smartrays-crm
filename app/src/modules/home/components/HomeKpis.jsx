import { StyleSheet, Text, View } from "react-native";
import KpiCard from "../../../components/KpiCard";
import useServerData from "../../../hooks/useServerData";
import { getMoneySummary } from "../../money/api/moneyApi";
import { periodRange } from "../../money/money.utils";
import { listLeads } from "../../sales/api/salesApi";
import { listComplaints } from "../../complaints/api/complaintApi";
import { formatAmount } from "../../expenses/expenses.utils";
import { complaintCounts, kpiKeysFor, newLeadsCounts, staffCounts } from "../homeKpis.utils";
import { spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * The web dashboard's KPI tiles on Home (2026-12-11, redesign B1) — the same
 * numbers, read only, in a two-column grid. Which tiles show is the
 * server's permissions (homeKpis.utils.js `kpiKeysFor`), exactly as each web
 * widget gates itself. A tile opens its screen when `onOpen(key)` returns a
 * handler for it (`targets[key]`), and is a plain card otherwise.
 *
 * `livePeople` (optional): the team's live status the caller has already
 * read — the staff tile uses it instead of asking the server a second time,
 * and is left out when the caller has none.
 */
function HomeKpis({ permissions, targets = {}, live, testID = "home-kpis" }) {
  const keys = kpiKeysFor(permissions).filter((key) => key !== "staff" || live);

  if (keys.length === 0) {
    return null;
  }

  return (
    <View style={styles.wrap} testID={testID}>
      <Text style={[typography.label, styles.heading]}>{t("Today in numbers")}</Text>
      <View style={styles.grid}>
        {keys.includes("money") ? <MoneyKpis onOpen={targets.money} /> : null}
        {keys.includes("leads") ? <LeadsKpi onOpen={targets.leads} /> : null}
        {keys.includes("complaints") ? <ComplaintsKpi onOpen={targets.complaints} /> : null}
        {keys.includes("staff") ? <StaffKpi live={live} onOpen={targets.staff} /> : null}
      </View>
    </View>
  );
}

function MoneyKpis({ onOpen }) {
  const summary = useServerData(async () => (await getMoneySummary(periodRange("this_month"))).data.data);
  const totals = summary.data?.totals || {};

  return (
    <>
      <KpiCard
        icon="arrow-down"
        tone="success"
        label={t("Money In · this month")}
        value={formatAmount(totals.moneyIn)}
        isLoading={summary.isLoading}
        error={summary.error}
        onPress={onOpen}
        testID="kpi-money-in"
      />
      <KpiCard
        icon="arrow-up"
        tone="danger"
        label={t("Money Out · this month")}
        value={formatAmount(totals.moneyOut)}
        isLoading={summary.isLoading}
        error={summary.error}
        onPress={onOpen}
        testID="kpi-money-out"
      />
    </>
  );
}

function LeadsKpi({ onOpen }) {
  const leads = useServerData(async () => newLeadsCounts((await listLeads({})).data.data));
  const counts = leads.data || { thisWeek: 0, lastWeek: 0 };

  return (
    <KpiCard
      icon="person-add"
      tone="accent"
      label={t("New leads this week")}
      value={String(counts.thisWeek)}
      hint={t("{count} by this time last week", { count: counts.lastWeek })}
      isLoading={leads.isLoading}
      error={leads.error}
      onPress={onOpen}
      testID="kpi-new-leads"
    />
  );
}

function ComplaintsKpi({ onOpen }) {
  const complaints = useServerData(async () => complaintCounts((await listComplaints()).data.data));
  const counts = complaints.data || { open: 0, unassigned: 0, overdue: 0 };
  const parts = [];
  if (counts.overdue) parts.push(t("{count} overdue", { count: counts.overdue }));
  if (counts.unassigned) parts.push(t("{count} not assigned", { count: counts.unassigned }));

  return (
    <KpiCard
      icon="construct"
      tone={counts.overdue ? "danger" : "warning"}
      label={t("Open complaints")}
      value={String(counts.open)}
      hint={parts.length ? parts.join(" · ") : t("Nothing overdue")}
      hintTone={parts.length ? "danger" : "neutral"}
      isLoading={complaints.isLoading}
      error={complaints.error}
      onPress={onOpen}
      testID="kpi-open-complaints"
    />
  );
}

function StaffKpi({ live, onOpen }) {
  const counts = staffCounts(live.data?.people);
  let hint = null;
  if (counts.attention > 0) hint = t("{count} need attention", { count: counts.attention });
  else if (counts.checkedIn > 0) hint = t("No tracking problems");

  return (
    <KpiCard
      icon="people"
      tone="info"
      label={t("Staff checked in")}
      value={`${counts.checkedIn} / ${counts.total}`}
      hint={hint}
      hintTone={counts.attention > 0 ? "danger" : "neutral"}
      isLoading={live.isLoading}
      error={live.error}
      onPress={onOpen}
      testID="kpi-staff-checked-in"
    />
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  heading: { marginBottom: spacing.sm },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
});

export default HomeKpis;
