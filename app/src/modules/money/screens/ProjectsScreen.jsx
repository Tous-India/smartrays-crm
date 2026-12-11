import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import ChoiceChips from "../../../components/ChoiceChips";
import useServerData from "../../../hooks/useServerData";
import useMyPermissions from "../../../hooks/useMyPermissions";
import OpenInCrmButton from "../components/OpenInCrmButton";
import { CRM_PAGES } from "../crmLink";
import { listProjects } from "../api/moneyApi";
import { PROJECT_FILTERS, projectActions, projectStatusLabel, projectStatusTone } from "../projects.utils";
import { formatAmount } from "../../expenses/expenses.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { formatDate } from "../../../utils/date.utils";
import { colors, spacing, typography } from "../../../theme";
import { INK, TONES } from "../../../theme/tones";
import { t } from "../../../i18n";

/**
 * Projects and their money (2026-12-11, owner Part 3), read only: ongoing or
 * completed, one card each — the customer, the site and size, who runs it,
 * and the money: total (with GST), received, pending (red when overdue),
 * expenses and profit. Tap a card for the GST lines, receipts and expenses.
 *
 * 2026-12-11 (app parity B4): money is entered on the project (Record
 * receipt, Add expense); a new project — customer, GST split, people —
 * is made on the web: "New project in CRM" (projects.create).
 */
function ProjectsScreen({ navigation }) {
  const [status, setStatus] = useState("ongoing");
  const projects = useServerData(async () => (await listProjects({ status })).data.data, { deps: [status] });
  const items = projects.data || [];
  const { permissions } = useMyPermissions();
  const { canCreate } = projectActions(permissions);

  return (
    <Screen onRefresh={projects.refetch} refreshing={projects.isRefreshing} testID="projects-screen">
      <ScreenHeader title={t("Projects")} subtitle={t("Tap a project to see or add its money")} onBack={() => navigation.goBack()} />
      <ChoiceChips options={PROJECT_FILTERS.map((f) => ({ value: f.value, label: t(f.label) }))} value={status} onChange={setStatus} testID="projects-filter" />

      {canCreate ? <OpenInCrmButton path={CRM_PAGES.projects} title={t("New project in CRM")} style={styles.crm} testID="projects-new-in-crm" /> : null}

      <View style={styles.gap} />
      <ListState
        isLoading={projects.isLoading}
        error={projects.error}
        onRetry={projects.refetch}
        isEmpty={Boolean(projects.data) && items.length === 0}
        emptyText={status === "completed" ? t("No completed projects.") : t("No ongoing projects.")}
        skeleton="service"
        testID="projects-list"
      />

      {items.map((project) => (
        <ProjectCard key={project._id} project={project} onPress={() => navigation.navigate(SCREENS.PROJECT_DETAIL, { projectId: String(project._id) })} />
      ))}
    </Screen>
  );
}

export function ProjectCard({ project, onPress }) {
  const money = project.money || {};
  const people = [
    project.projectManagerId?.name ? t("PM: {name}", { name: project.projectManagerId.name }) : null,
    project.salesPersonId?.name ? t("Sales: {name}", { name: project.salesPersonId.name }) : null,
  ].filter(Boolean);
  const place = [project.site, project.systemSizeKw ? t("{size} kW", { size: project.systemSizeKw }) : null].filter(Boolean).join(" · ");

  return (
    <Card onPress={onPress} testID={`project-card-${project._id}`}>
      <View style={styles.header}>
        <View style={styles.headText}>
          <Text style={[typography.body, styles.name]} numberOfLines={2}>
            {project.name || project.customerId?.companyName || t("Project")}
          </Text>
          {project.customerId?.companyName && project.name ? (
            <Text style={[typography.small, styles.muted]} numberOfLines={1}>
              {project.customerId.companyName}
            </Text>
          ) : null}
        </View>
        <StatusPill label={projectStatusLabel(project.status)} tone={projectStatusTone(project.status)} />
      </View>
      {place ? <Text style={[typography.small, styles.line]}>{place}</Text> : null}
      {people.length ? <Text style={[typography.small, styles.line]}>{people.join(" · ")}</Text> : null}

      <View style={styles.figures}>
        <Figure label={t("Total")} value={formatAmount(money.total)} />
        <Figure label={t("Received")} value={formatAmount(money.received)} tone="success" />
        <Figure label={t("Still to receive")} value={formatAmount(money.pending)} tone={money.overdue ? "danger" : money.pending > 0 ? "warning" : undefined} testID={`project-pending-${project._id}`} />
      </View>
      <View style={[styles.figures, styles.noRule]}>
        <Figure label={t("Expenses")} value={formatAmount(money.expenses)} />
        <Figure label={t("Profit")} value={formatAmount(money.profit)} tone={money.profit < 0 ? "danger" : "success"} />
        <View style={styles.figure} />
      </View>
      {money.overdue ? (
        <Text style={[typography.small, styles.overdue]} testID={`project-overdue-${project._id}`}>
          {t("Overdue since {date}", { date: formatDate(money.dueDate) })}
        </Text>
      ) : money.dueDate && money.pending > 0 ? (
        <Text style={[typography.small, styles.line]}>{t("Money due by {date}", { date: formatDate(money.dueDate) })}</Text>
      ) : null}
    </Card>
  );
}

export function Figure({ label, value, tone, testID }) {
  return (
    <View style={styles.figure} testID={testID}>
      <Text style={[typography.small, styles.muted]}>{label}</Text>
      <Text style={[typography.body, styles.value, tone && { color: TONES[tone].fg }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { height: spacing.md },
  crm: { marginTop: spacing.md },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: spacing.sm },
  headText: { flex: 1 },
  name: { fontWeight: "700", color: colors.textPrimary },
  muted: { color: colors.textSecondary },
  line: { marginTop: spacing.xs },
  figures: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: INK[200] },
  noRule: { borderTopWidth: 0, paddingTop: 0, marginTop: spacing.sm },
  figure: { flex: 1 },
  value: { fontWeight: "700", marginTop: 2 },
  overdue: { marginTop: spacing.sm, color: TONES.danger.fg, fontWeight: "700" },
});

export default ProjectsScreen;
