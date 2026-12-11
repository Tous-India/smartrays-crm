import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import TextField from "../../../components/TextField";
import { CallIconButton } from "../../sales/components/ContactButtons";
import useServerData from "../../../hooks/useServerData";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import { listComplaints } from "../api/complaintApi";
import { PRIORITY, STATUS_TONE, canAddComplaint, complaintSourceLabel, isActive, isResolved, isVisitOverdue, statusLabel, timeAgo } from "../complaints.utils";
import PrimaryButton from "../../../components/PrimaryButton";
import useSessionStore from "../../../store/sessionStore";
import ShareComplaintLink from "../components/ShareComplaintLink";
import { SCREENS } from "../../../constants/screens.constants";
import { formatDate } from "../../../utils/date.utils";
import { colors, radius, spacing, typography } from "../../../theme";
import { TONES } from "../../../theme/tones";
import { markT, t } from "../../../i18n";

/**
 * Customer complaints (2026-10-23).
 *
 * - Assigners (admin, or complaints.assign / complaints.view_all): every
 *   complaint, unassigned ones on top and marked, filters All / Unassigned /
 *   Assigned / Resolved, and the share-link card.
 * - Everyone else: "My complaints" — the server sends only theirs — active
 *   first, then the resolved ones.
 * Tap → the complaint.
 */
const FILTERS = [
  { value: "all", label: markT("All"), match: () => true, tone: "neutral" },
  { value: "unassigned", label: markT("Unassigned"), match: (row) => row.status === "open", tone: "danger" },
  { value: "assigned", label: markT("Assigned"), match: (row) => isActive(row) && row.status !== "open", tone: "info" },
  { value: "resolved", label: markT("Resolved"), match: isResolved, tone: "success" },
];

/** Search (2026-12-10): number, customer, caller, phone or what is wrong. */
function matchesSearch(row, needle) {
  if (!needle) return true;
  return [row.number, row.customerName, row.companyName, row.contactName, row.contactPhone, row.description, row.assigneeName].some((text) =>
    String(text ?? "").toLowerCase().includes(needle)
  );
}

function ComplaintsScreen({ navigation }) {
  const { permissions } = useMyPermissions();
  const isAssigner = can(permissions, "complaints", "assign") || can(permissions, "complaints", "view_all");
  const complaints = useServerData(async () => (await listComplaints()).data.data, { initialData: [] });
  const canAdd = canAddComplaint(useSessionStore((state) => state.user));
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");

  const needle = query.trim().toLowerCase();
  const rows = (complaints.data || []).filter((row) => matchesSearch(row, needle));
  const open = (row) => navigation.navigate(SCREENS.COMPLAINT_DETAIL, { ticketId: row._id });

  let sections;
  if (isAssigner) {
    const match = FILTERS.find((f) => f.value === filter).match;
    sections = [{ key: "list", rows: rows.filter(match) }];
  } else {
    sections = [
      { key: "active", rows: rows.filter(isActive) },
      { key: "resolved", title: t("Resolved"), rows: rows.filter(isResolved).slice(0, 10) },
    ];
  }
  const shownCount = sections.reduce((sum, section) => sum + section.rows.length, 0);

  return (
    <Screen onRefresh={complaints.refetch} refreshing={complaints.isRefreshing} testID="complaints-screen">
      <ScreenHeader
        title={isAssigner ? t("Complaints") : t("My complaints")}
        subtitle={isAssigner ? t("From the public complaint form") : t("Assigned to you")}
        onBack={() => navigation.goBack()}
      />

      {canAdd ? (
        <PrimaryButton title={t("New complaint")} icon="add-circle" onPress={() => navigation.navigate(SCREENS.NEW_COMPLAINT)} style={styles.newButton} testID="complaint-new" />
      ) : null}

      {isAssigner ? (
        <>
          <ShareComplaintLink />
          <View style={styles.filters} accessibilityRole="tablist" testID="complaint-filter">
            {FILTERS.map((f) => {
              const tone = TONES[f.tone];
              const selected = filter === f.value;
              return (
                <Pressable
                  key={f.value}
                  onPress={() => setFilter(f.value)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${t(f.label)}: ${rows.filter(f.match).length}`}
                  style={[styles.count, { backgroundColor: tone.bg, borderColor: selected ? tone.fg : tone.border }, selected && styles.countSelected]}
                  testID={`complaint-filter-${f.value}`}
                >
                  <Text style={[typography.title, { color: tone.fg }]}>{rows.filter(f.match).length}</Text>
                  <Text style={[typography.small, styles.countLabel, { color: tone.fg }]} numberOfLines={1}>
                    {t(f.label)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      {(complaints.data || []).length > 3 ? (
        <TextField
          value={query}
          onChangeText={setQuery}
          placeholder={t("Search number, name or phone")}
          accessibilityLabel={t("Search complaints")}
          testID="complaints-search"
        />
      ) : null}

      <ListState
        isLoading={complaints.isLoading}
        error={complaints.error}
        onRetry={complaints.refetch}
        isEmpty={shownCount === 0}
        emptyText={
          needle
            ? t("None match.")
            : isAssigner
            ? filter === "unassigned"
              ? t("Nothing waiting — everything is assigned.")
              : t("Nothing here.")
            : t("No complaints assigned to you.")
        }
        skeleton="service"
        testID="complaints-list"
      />

      {sections.map((section) =>
        section.rows.length > 0 ? (
          <View key={section.key}>
            {section.title ? <Text style={[typography.label, styles.section]}>{section.title}</Text> : null}
            {section.rows.map((row) => (
              <ComplaintRow key={row._id} row={row} onPress={() => open(row)} />
            ))}
          </View>
        ) : null
      )}
    </Screen>
  );
}

function ComplaintRow({ row, onPress }) {
  const unassigned = row.status === "open";
  const priority = PRIORITY[row.priority];
  const overdue = isVisitOverdue(row);
  const source = complaintSourceLabel(row.complaintSource);

  return (
    <Card onPress={onPress} style={unassigned && styles.unassigned} testID={`complaint-row-${row._id}`}>
      <View style={styles.header}>
        <View style={styles.headText}>
          <Text style={[typography.body, styles.name]} numberOfLines={1}>
            {row.number} · {row.customerName || row.companyName || row.contactName || t("Customer")}
          </Text>
          <View style={styles.pills}>
            <StatusPill label={statusLabel(row.status)} tone={STATUS_TONE[row.status]} testID={unassigned ? `complaint-unassigned-${row._id}` : undefined} />
            {priority ? <StatusPill label={t(priority.label)} tone={priority.tone} /> : null}
            {source ? <StatusPill label={source} tone="neutral" testID={`complaint-source-${row._id}`} /> : null}
          </View>
        </View>
        <CallIconButton phone={row.contactPhone} testID={`complaint-call-${row._id}`} />
      </View>
      <Text style={[typography.body, styles.line]} numberOfLines={1}>
        {row.description}
      </Text>
      <View style={styles.footer}>
        <Text style={[typography.small, styles.meta]} numberOfLines={1}>
          {row.contactPhone} · {timeAgo(row.createdAt)}
          {row.assigneeName ? ` · ${row.assigneeName}` : ""}
          {row.visitDate ? ` · ${t("visit {date}", { date: formatDate(row.visitDate) })}` : ""}
        </Text>
      </View>
      {overdue ? <Text style={[typography.small, styles.late]}>{t("Visit date has passed")}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  newButton: { marginBottom: spacing.md },
  filters: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md },
  count: { flex: 1, minHeight: 64, borderRadius: radius.lg, borderWidth: 1, padding: spacing.sm, justifyContent: "center" },
  countSelected: { borderWidth: 2 },
  countLabel: { fontWeight: "600" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.md },
  headText: { flex: 1 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.xs },
  name: { fontWeight: "700" },
  line: { marginTop: spacing.xs },
  footer: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm, marginTop: spacing.xs },
  meta: { flex: 1 },
  late: { marginTop: spacing.xs, color: colors.danger, fontWeight: "600" },
  section: { marginTop: spacing.lg, marginBottom: spacing.sm },
  unassigned: { borderLeftWidth: 4, borderLeftColor: colors.danger },
});

export default ComplaintsScreen;
