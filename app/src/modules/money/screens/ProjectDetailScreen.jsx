import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import Button from "../../../components/Button";
import OpenInCrmButton from "../components/OpenInCrmButton";
import useMyPermissions from "../../../hooks/useMyPermissions";
import { SCREENS } from "../../../constants/screens.constants";
import { CRM_PAGES } from "../crmLink";
import useServerData from "../../../hooks/useServerData";
import { getProject } from "../api/moneyApi";
import { Figure } from "./ProjectsScreen";
import { gstLineLabel, projectActions, projectStatusLabel, projectStatusTone } from "../projects.utils";
import { categoryName, formatAmount, paymentModeName } from "../../expenses/expenses.utils";
import { formatDate } from "../../../utils/date.utils";
import { colors, spacing, typography } from "../../../theme";
import { INK, TONES } from "../../../theme/tones";
import { t } from "../../../i18n";

/**
 * One project's money (2026-12-11, owner Part 3): the amount before GST,
 * each GST line, the total, what came in (receipts) and what went out
 * (approved expenses), and the profit — every figure from the server.
 *
 * 2026-12-11 (app parity B4): "Record receipt" (payments.create) and "Add
 * expense" (expenses.record) open the entry form, as the web's buttons do;
 * editing the project (GST split, people, due date) opens the web form —
 * "Edit project in CRM" (projects.edit).
 */
function ProjectDetailScreen({ route, navigation }) {
  const projectId = route?.params?.projectId;
  const project = useServerData(async () => (await getProject(projectId)).data.data, { deps: [projectId] });
  const record = project.data;
  const { permissions } = useMyPermissions();
  const { canReceive, canSpend, canEdit } = projectActions(permissions);
  const openEntry = (kind) => navigation.navigate(SCREENS.PROJECT_ENTRY, { projectId, kind, projectName: record?.name });

  if (!record) {
    return (
      <Screen testID="project-detail-screen">
        <ScreenHeader title={t("Project")} onBack={() => navigation.goBack()} />
        <ListState isLoading={project.isLoading} error={project.error} onRetry={project.refetch} isEmpty={false} testID="project-detail" />
      </Screen>
    );
  }

  const money = record.money || {};
  const receipts = record.receipts || [];
  const expenses = record.expenses || [];
  const facts = [
    record.customerId?.companyName ? [t("Customer"), record.customerId.companyName] : null,
    record.site ? [t("Site"), record.site] : null,
    record.systemSizeKw ? [t("System size"), t("{size} kW", { size: record.systemSizeKw })] : null,
    record.projectManagerId?.name ? [t("Project manager"), record.projectManagerId.name] : null,
    record.salesPersonId?.name ? [t("Sales person"), record.salesPersonId.name] : null,
  ].filter(Boolean);

  return (
    <Screen onRefresh={project.refetch} refreshing={project.isRefreshing} testID="project-detail-screen">
      <ScreenHeader title={record.name || t("Project")} subtitle={record.customerId?.companyName || undefined} onBack={() => navigation.goBack()} />

      <Card>
        <View style={styles.header}>
          <Text style={[typography.label, styles.flex]}>{t("Project")}</Text>
          <StatusPill label={projectStatusLabel(record.status)} tone={projectStatusTone(record.status)} />
        </View>
        {facts.map(([label, value]) => (
          <Row key={label} label={label} value={value} />
        ))}
      </Card>

      <Card testID="project-money">
        <Text style={[typography.label, styles.cardTitle]}>{t("Money")}</Text>
        <View style={styles.figures}>
          <Figure label={t("Received")} value={formatAmount(money.received)} tone="success" />
          <Figure label={t("Still to receive")} value={formatAmount(money.pending)} tone={money.overdue ? "danger" : money.pending > 0 ? "warning" : undefined} />
        </View>
        <View style={styles.figures}>
          <Figure label={t("Expenses")} value={formatAmount(money.expenses)} />
          <Figure label={t("Profit")} value={formatAmount(money.profit)} tone={money.profit < 0 ? "danger" : "success"} testID="project-profit" />
        </View>
        {money.overdue ? (
          <Text style={[typography.small, styles.overdue]}>{t("Overdue since {date}", { date: formatDate(money.dueDate) })}</Text>
        ) : money.dueDate && money.pending > 0 ? (
          <Text style={[typography.small, styles.muted]}>{t("Money due by {date}", { date: formatDate(money.dueDate) })}</Text>
        ) : null}
        <Text style={[typography.small, styles.muted, styles.note]}>{t("Profit = received − expenses.")}</Text>
      </Card>

      {canReceive || canSpend ? (
        <View style={styles.actions}>
          {canReceive ? <Button title={t("Record receipt")} icon="add-circle" size="lg" onPress={() => openEntry("receipt")} testID="project-record-receipt" /> : null}
          {canSpend ? <Button title={t("Add expense")} icon="remove-circle" variant="secondary" size="lg" onPress={() => openEntry("expense")} testID="project-add-expense" /> : null}
        </View>
      ) : null}

      <Card testID="project-gst">
        <Text style={[typography.label, styles.cardTitle]}>{t("Amount and GST")}</Text>
        <Row label={t("Amount before GST")} value={formatAmount(money.base)} />
        {(money.lines || []).map((line, index) => (
          <Row key={`${line.label}-${index}`} label={gstLineLabel(line, formatAmount)} value={formatAmount(line.tax)} testID={`project-gst-line-${index}`} />
        ))}
        <Row label={t("Total with GST")} value={formatAmount(money.total)} strong />
      </Card>

      <Card testID="project-receipts">
        <Text style={[typography.label, styles.cardTitle]}>{t("Received ({count})", { count: receipts.length })}</Text>
        {receipts.length === 0 ? <Text style={[typography.small, styles.muted]}>{t("Nothing received yet.")}</Text> : null}
        {receipts.map((receipt) => (
          <Entry
            key={receipt._id}
            title={formatDate(receipt.date)}
            detail={[receipt.paymentMode ? paymentModeName(receipt.paymentMode) : null, receipt.notes].filter(Boolean).join(" · ")}
            amount={formatAmount(receipt.amount)}
            tone="success"
          />
        ))}
      </Card>

      <Card testID="project-expenses">
        <Text style={[typography.label, styles.cardTitle]}>{t("Expenses ({count})", { count: expenses.length })}</Text>
        {expenses.length === 0 ? <Text style={[typography.small, styles.muted]}>{t("No expenses yet.")}</Text> : null}
        {expenses.map((expense) => (
          <Entry
            key={expense._id}
            title={`${formatDate(expense.date)} · ${categoryName(expense.category)}`}
            detail={[expense.paidTo, expense.notes].filter(Boolean).join(" · ")}
            amount={formatAmount(expense.amount)}
            tone="danger"
          />
        ))}
      </Card>

      {canEdit ? <OpenInCrmButton path={CRM_PAGES.project(projectId)} title={t("Edit project in CRM")} style={styles.crm} testID="project-edit-in-crm" /> : null}
    </Screen>
  );
}

function Row({ label, value, strong, testID }) {
  return (
    <View style={styles.row} testID={testID}>
      <Text style={[typography.body, styles.flex, styles.muted]}>{label}</Text>
      <Text style={[typography.body, styles.rowValue, strong && styles.strong]}>{value}</Text>
    </View>
  );
}

function Entry({ title, detail, amount, tone }) {
  return (
    <View style={styles.entry}>
      <View style={styles.flex}>
        <Text style={[typography.body, styles.entryTitle]}>{title}</Text>
        {detail ? <Text style={[typography.small, styles.muted]}>{detail}</Text> : null}
      </View>
      <Text style={[typography.body, styles.strong, { color: TONES[tone].fg }]}>{amount}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.sm },
  flex: { flex: 1 },
  cardTitle: { marginBottom: spacing.sm },
  figures: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.sm },
  muted: { color: colors.textSecondary },
  note: { marginTop: spacing.xs },
  overdue: { color: TONES.danger.fg, fontWeight: "700" },
  row: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: INK[200] },
  rowValue: { fontWeight: "600", color: colors.textPrimary, flexShrink: 1, textAlign: "right" },
  strong: { fontWeight: "800" },
  entry: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: INK[200] },
  entryTitle: { fontWeight: "600" },
  actions: { gap: spacing.sm, marginBottom: spacing.md },
  crm: { marginTop: spacing.md },
});

export default ProjectDetailScreen;
