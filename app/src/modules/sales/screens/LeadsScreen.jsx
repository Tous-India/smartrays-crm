import { useEffect, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import TextField from "../../../components/TextField";
import BottomSheet from "../../../components/BottomSheet";
import PrimaryButton from "../../../components/PrimaryButton";
import ChoiceChips from "../../../components/ChoiceChips";
import Button from "../../../components/Button";
import { CallIconButton } from "../components/ContactButtons";
import useServerData from "../../../hooks/useServerData";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import { listLeads } from "../api/salesApi";
import { CLIENT_TYPES, FOLLOW_UP_FILTERS, LEAD_STATUSES, crmUrl, clientTypeLabel, followUpState, leadStatusLabel, leadStatusTone, leadTitle } from "../sales.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { colors, radius, spacing, typography } from "../../../theme";
import { INK, TONES } from "../../../theme/tones";
import { t } from "../../../i18n";

export const SEARCH_DELAY_MS = 350;
const NO_FILTERS = { status: "", followUp: "", clientType: "" };

/**
 * Leads (2026-12-10, app redesign phase B): the same list the web shows this
 * person (theirs, their team's, or everyone's — the server decides), newest
 * first. Search by name, company, phone or email; status, follow-up and
 * client type are in a bottom sheet. Each card has a Call button; tap the
 * card for the lead.
 */
function LeadsScreen({ navigation, route }) {
  const { permissions } = useMyPermissions();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [draft, setDraft] = useState(NO_FILTERS);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const leads = useServerData(async () => (await listLeads({ search, ...filters })).data.data, {
    initialData: [],
    deps: [search, filters.status, filters.followUp, filters.clientType],
  });
  const rows = leads.data || [];
  const activeCount = Object.values(filters).filter(Boolean).length;

  const openSheet = () => {
    setDraft(filters);
    setSheetOpen(true);
  };
  const apply = () => {
    setFilters(draft);
    setSheetOpen(false);
  };
  const clear = () => {
    setDraft(NO_FILTERS);
    setFilters(NO_FILTERS);
    setSheetOpen(false);
  };

  const statusOptions = [{ value: "", label: t("All") }, ...LEAD_STATUSES.map((value) => ({ value, label: leadStatusLabel(value) }))];
  const followUpOptions = FOLLOW_UP_FILTERS.map((option) => ({ value: option.value, label: t(option.label) }));
  const typeOptions = [{ value: "", label: t("All") }, ...CLIENT_TYPES.map((value) => ({ value, label: clientTypeLabel(value) }))];

  const chips = [
    filters.status ? { key: "status", label: leadStatusLabel(filters.status) } : null,
    filters.followUp ? { key: "followUp", label: t(FOLLOW_UP_FILTERS.find((f) => f.value === filters.followUp).label) } : null,
    filters.clientType ? { key: "clientType", label: clientTypeLabel(filters.clientType) } : null,
  ].filter(Boolean);

  return (
    <Screen onRefresh={leads.refetch} refreshing={leads.isRefreshing} testID="leads-screen">
      <ScreenHeader
        title={t("Leads")}
        subtitle={leads.isLoading ? undefined : t("{count} shown", { count: rows.length })}
        onBack={route?.params?.asTab ? undefined : () => navigation.goBack()}
        right={
          can(permissions, "leads", "create") ? (
            <Pressable
              onPress={() => navigation.navigate(SCREENS.ADD_LEAD)}
              accessibilityRole="button"
              accessibilityLabel={t("Add lead")}
              style={styles.add}
              testID="leads-add"
            >
              <Ionicons name="add" size={26} color="#ffffff" />
            </Pressable>
          ) : null
        }
      />

      <View style={styles.searchRow}>
        <TextField
          value={query}
          onChangeText={setQuery}
          placeholder={t("Search name, company or phone")}
          accessibilityLabel={t("Search leads")}
          returnKeyType="search"
          containerStyle={styles.search}
          testID="leads-search"
        />
        <Pressable
          onPress={openSheet}
          accessibilityRole="button"
          accessibilityLabel={activeCount ? t("Filters ({count} on)", { count: activeCount }) : t("Filters")}
          style={[styles.filterButton, activeCount > 0 && styles.filterOn]}
          testID="leads-filters"
        >
          <Ionicons name="options" size={22} color={activeCount ? "#ffffff" : colors.brandNavy} />
          {activeCount ? <Text style={styles.filterCount}>{activeCount}</Text> : null}
        </Pressable>
      </View>

      {chips.length ? (
        <View style={styles.chips}>
          {chips.map((chip) => (
            <Pressable
              key={chip.key}
              onPress={() => setFilters((current) => ({ ...current, [chip.key]: "" }))}
              accessibilityRole="button"
              accessibilityLabel={t("Remove filter {name}", { name: chip.label })}
              style={styles.chip}
              testID={`leads-chip-${chip.key}`}
            >
              <Text style={[typography.small, styles.chipText]}>{chip.label}</Text>
              <Ionicons name="close" size={16} color={colors.brandNavy} />
            </Pressable>
          ))}
        </View>
      ) : null}

      <ListState
        isLoading={leads.isLoading}
        error={leads.error}
        onRetry={leads.refetch}
        isEmpty={rows.length === 0}
        emptyText={search || activeCount ? t("No leads match.") : t("No leads yet.")}
        skeleton="service"
        testID="leads-list"
      />

      {rows.map((lead) => (
        <LeadRow key={lead._id} lead={lead} onPress={() => navigation.navigate(SCREENS.LEAD_DETAIL, { leadId: lead._id })} />
      ))}

      {/* 2026-12-11 (app parity B2): what does not fit a phone — the board,
          Excel import / export, giving many leads at once — is one tap away. */}
      {crmUrl("/leads") ? (
        <>
          <Button
            title={t("Open in CRM")}
            icon="open-outline"
            variant="secondary"
            onPress={() => Linking.openURL(crmUrl("/leads"))}
            style={styles.crm}
            testID="leads-open-crm"
          />
          <Text style={[typography.small, styles.crmHint]}>{t("Board, Excel import and export, and giving many leads at once are in the CRM.")}</Text>
        </>
      ) : null}

      <BottomSheet
        visible={sheetOpen}
        title={t("Filter leads")}
        onClose={() => setSheetOpen(false)}
        testID="leads-filter-sheet"
        footer={
          <View style={styles.sheetFooter}>
            <Pressable onPress={clear} accessibilityRole="button" style={styles.clear} testID="leads-filter-clear">
              <Text style={[typography.body, styles.clearText]}>{t("Clear all")}</Text>
            </Pressable>
            <PrimaryButton title={t("Show leads")} icon="checkmark" onPress={apply} style={styles.apply} testID="leads-filter-apply" />
          </View>
        }
      >
        <Text style={[typography.label, styles.sheetLabel]}>{t("Status")}</Text>
        <ChoiceChips options={statusOptions} value={draft.status} onChange={(status) => setDraft((d) => ({ ...d, status }))} testID="leads-filter-status" />
        <Text style={[typography.label, styles.sheetLabel]}>{t("Follow-up")}</Text>
        <ChoiceChips options={followUpOptions} value={draft.followUp} onChange={(followUp) => setDraft((d) => ({ ...d, followUp }))} testID="leads-filter-followup" />
        <Text style={[typography.label, styles.sheetLabel]}>{t("Client type")}</Text>
        <ChoiceChips options={typeOptions} value={draft.clientType} onChange={(clientType) => setDraft((d) => ({ ...d, clientType }))} testID="leads-filter-type" />
      </BottomSheet>
    </Screen>
  );
}

function LeadRow({ lead, onPress }) {
  const followUp = followUpState(lead);
  const sub = [lead.companyName && lead.companyName !== lead.name ? lead.companyName : null, lead.phone].filter(Boolean).join(" · ");

  return (
    <Card onPress={onPress} testID={`lead-row-${lead._id}`}>
      <View style={styles.rowTop}>
        <View style={styles.rowText}>
          <View style={styles.nameRow}>
            {lead.isHot ? <Ionicons name="flame" size={18} color={TONES.danger.solid} accessibilityLabel={t("Hot lead")} testID={`lead-hot-${lead._id}`} /> : null}
            <Text style={[typography.body, styles.name]} numberOfLines={1}>
              {leadTitle(lead)}
            </Text>
          </View>
          {sub ? (
            <Text style={[typography.small, styles.sub]} numberOfLines={1}>
              {sub}
            </Text>
          ) : null}
        </View>
        <CallIconButton phone={lead.phone} testID={`lead-call-${lead._id}`} />
      </View>
      <View style={styles.pills}>
        <StatusPill label={leadStatusLabel(lead.status)} tone={leadStatusTone(lead.status)} />
        {followUp ? <StatusPill label={followUp.label} tone={followUp.tone} testID={`lead-followup-${lead._id}`} /> : null}
        {lead.clientType ? <Text style={[typography.small, styles.type]}>{clientTypeLabel(lead.clientType)}</Text> : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  add: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.brandGreen, alignItems: "center", justifyContent: "center" },
  searchRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  search: { flex: 1 },
  filterButton: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: INK[300],
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  filterOn: { backgroundColor: colors.brandNavy, borderColor: colors.brandNavy },
  filterCount: { color: "#ffffff", fontWeight: "700", marginLeft: 2 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.md },
  chip: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: TONES.info.bg,
    borderWidth: 1,
    borderColor: TONES.info.border,
  },
  chipText: { color: colors.brandNavy, fontWeight: "600" },
  rowTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  rowText: { flex: 1 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  name: { flex: 1, fontWeight: "700" },
  sub: { marginTop: 2, color: colors.textSecondary },
  pills: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm },
  type: { color: colors.textSecondary },
  sheetLabel: { marginTop: spacing.lg, marginBottom: spacing.sm },
  sheetFooter: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  clear: { minHeight: 52, paddingHorizontal: spacing.lg, justifyContent: "center" },
  clearText: { color: colors.brandNavy, fontWeight: "700" },
  apply: { flex: 1 },
  crm: { marginTop: spacing.lg },
  crmHint: { marginTop: spacing.xs, color: colors.textSecondary, textAlign: "center" },
});

export default LeadsScreen;
