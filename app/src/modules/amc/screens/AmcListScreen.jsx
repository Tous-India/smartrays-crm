import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import ListItem from "../../../components/ListItem";
import ListState from "../../../components/ListState";
import StatusPill from "../../../components/StatusPill";
import TextField from "../../../components/TextField";
import SegmentedControl from "../../../components/SegmentedControl";
import OpenInCrmButton from "../../../components/OpenInCrmButton";
import useServerData from "../../../hooks/useServerData";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import { getAmcSettings, listAmc } from "../api/amcApi";
import { amcState, amcStateKey, sortForAttention } from "../amc.utils";
import { formatAmount } from "../../expenses/expenses.utils";
import { formatDate } from "../../../utils/date.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { colors, spacing, typography } from "../../../theme";
import { markT, t } from "../../../i18n";

/**
 * AMC contracts (2026-12-11, app B3) — amc.view, the contracts the server
 * lets this person see. The ones needing attention come first: renewal
 * overdue, then ending within 30 days, then active, then ended — soonest
 * end date first. Search by customer. Tap → the contract.
 *
 * Adding or editing a contract and the automatic cleaning switch are on the
 * web ("Open in CRM"); renewing is on the contract's own screen.
 */
const FILTERS = [
  { value: "attention", label: markT("Needs attention"), match: (key) => key === "overdue" || key === "soon" },
  { value: "active", label: markT("Active"), match: (key) => key !== "ended" },
  { value: "all", label: markT("All"), match: () => true },
];

function AmcListScreen({ navigation, route }) {
  const { permissions } = useMyPermissions();
  const canEdit = can(permissions, "amc", "edit");
  const contracts = useServerData(async () => sortForAttention((await listAmc()).data.data || []), { initialData: [] });
  const settings = useServerData(async () => (await getAmcSettings()).data.data, {});
  const [filter, setFilter] = useState(route?.params?.filter || "active");
  const [query, setQuery] = useState("");

  const needle = query.trim().toLowerCase();
  const match = FILTERS.find((option) => option.value === filter).match;
  const all = contracts.data || [];
  const rows = all.filter((record) => match(amcStateKey(record)) && (!needle || String(record.customerName || "").toLowerCase().includes(needle)));
  const attention = all.filter((record) => FILTERS[0].match(amcStateKey(record))).length;
  const autoCleaning = settings.data?.autoScheduleCleaning;

  return (
    <Screen onRefresh={contracts.refetch} refreshing={contracts.isRefreshing} testID="amc-list-screen">
      <ScreenHeader
        title={t("AMC")}
        subtitle={contracts.isLoading ? t("Annual maintenance contracts") : t("{count} need attention", { count: attention })}
        onBack={() => navigation.goBack()}
      />
      <SegmentedControl options={FILTERS.map((option) => ({ value: option.value, label: t(option.label) }))} value={filter} onChange={setFilter} testID="amc-filter" />
      {all.length > 3 ? (
        <TextField
          value={query}
          onChangeText={setQuery}
          placeholder={t("Search customer")}
          accessibilityLabel={t("Search customer")}
          containerStyle={styles.search}
          testID="amc-search"
        />
      ) : (
        <View style={styles.gap} />
      )}

      <ListState
        isLoading={contracts.isLoading}
        error={contracts.error}
        onRetry={contracts.refetch}
        isEmpty={rows.length === 0}
        emptyText={needle ? t("None match.") : filter === "attention" ? t("Nothing ending soon.") : t("No AMC contracts here.")}
        emptyIcon="shield-checkmark-outline"
        skeleton="service"
        testID="amc-list"
      />

      {rows.map((record) => {
        const state = amcState(record);
        const subtitle = [t("Ends {date}", { date: formatDate(record.renewalDate) }), record.amount ? formatAmount(record.amount) : null].filter(Boolean).join(" · ");
        return (
          <ListItem
            key={record._id}
            icon="shield-checkmark"
            tone={state.tone}
            title={record.customerName || t("Customer")}
            subtitle={subtitle}
            right={<StatusPill label={state.label} tone={state.tone} testID={`amc-state-${record._id}`} />}
            onPress={() => navigation.navigate(SCREENS.AMC_DETAIL, { amcId: record._id })}
            testID={`amc-row-${record._id}`}
          />
        );
      })}

      {settings.data ? (
        <Text style={[typography.small, styles.note]} testID="amc-auto-cleaning">
          {autoCleaning ? t("Cleaning visits are added automatically, a week before each one.") : t("Cleaning visits are not added automatically.")}
        </Text>
      ) : null}
      {canEdit ? (
        <>
          <Text style={[typography.small, styles.note]}>{t("Add or change a contract, and the cleaning setting, in the CRM.")}</Text>
          <OpenInCrmButton path="/amc" style={styles.crm} testID="amc-open-crm" />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { marginTop: spacing.md },
  gap: { height: spacing.md },
  note: { color: colors.textSecondary, marginTop: spacing.lg },
  crm: { marginTop: spacing.sm, marginBottom: spacing.lg },
});

export default AmcListScreen;
