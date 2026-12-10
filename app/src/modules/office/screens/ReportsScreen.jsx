import { StyleSheet, Text } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import ListState from "../../../components/ListState";
import BarList from "../../../components/BarList";
import useServerData from "../../../hooks/useServerData";
import useMyPermissions, { can, canAny } from "../../../hooks/useMyPermissions";
import { getAnalytics } from "../api/officeApi";
import { LEAD_STATUSES, leadStatusLabel, leadStatusTone } from "../../sales/sales.utils";
import { monthLabel } from "../../money/money.utils";
import { formatAmount } from "../../expenses/expenses.utils";
import { spacing, typography } from "../../../theme";
import { NAVY, TONES } from "../../../theme/tones";
import { t } from "../../../i18n";

/**
 * Reports (2026-12-10, app redesign phase E): the dashboard's key numbers as
 * simple bars — the lead pipeline, lead conversion, attendance rate and
 * payroll cost by month. Each section shows only with the permission the
 * web asks for.
 */
function ReportsScreen({ navigation }) {
  const { permissions, role } = useMyPermissions();
  const seesLeads = can(permissions, "leads", "view");
  const seesAttendance = canAny(permissions, "attendance", ["view_team", "view_all"]);
  const seesPayroll = role === "admin";

  const load = (name, allowed) => async () => (allowed ? (await getAnalytics(name)).data.data : []);
  const pipeline = useServerData(load("leads-pipeline", seesLeads), { initialData: [], deps: [seesLeads] });
  const conversion = useServerData(load("leads-conversion", seesLeads), { initialData: [], deps: [seesLeads] });
  const attendance = useServerData(load("attendance-trend", seesAttendance), { initialData: [], deps: [seesAttendance] });
  const payroll = useServerData(load("payroll-cost-trend", seesPayroll), { initialData: [], deps: [seesPayroll] });

  const refresh = () => [pipeline, conversion, attendance, payroll].forEach((one) => one.refetch());
  const byStatus = new Map((pipeline.data || []).map((row) => [row.status, row.count]));
  const nothing = permissions && !seesLeads && !seesAttendance && !seesPayroll;

  return (
    <Screen onRefresh={refresh} refreshing={pipeline.isRefreshing} testID="reports-screen">
      <ScreenHeader title={t("Reports")} subtitle={t("The dashboard's numbers")} onBack={() => navigation.goBack()} />
      {nothing ? <ListState isEmpty emptyText={t("No reports for your role.")} testID="reports-none" /> : null}

      {seesLeads ? (
        <Card testID="report-pipeline">
          <Text style={[typography.label, styles.title]}>{t("Leads by stage")}</Text>
          <BarList
            rows={LEAD_STATUSES.map((status) => ({ key: status, label: leadStatusLabel(status), value: byStatus.get(status) || 0, color: TONES[leadStatusTone(status)].solid }))}
            testID="report-pipeline-bars"
          />
        </Card>
      ) : null}

      {seesLeads && conversion.data?.length ? (
        <Card testID="report-conversion">
          <Text style={[typography.label, styles.title]}>{t("Lead conversion")}</Text>
          <BarList
            rows={conversion.data.map((row) => ({
              key: row.month,
              label: `${monthLabel(row.month)} · ${t("{won} won of {total}", { won: row.wonLeads, total: row.totalLeads })}`,
              value: row.conversionRate,
              display: `${row.conversionRate}%`,
            }))}
            max={100}
            color={TONES.success.solid}
          />
        </Card>
      ) : null}

      {seesAttendance && attendance.data?.length ? (
        <Card testID="report-attendance">
          <Text style={[typography.label, styles.title]}>{t("Attendance rate")}</Text>
          <BarList rows={attendance.data.map((row) => ({ key: row.month, label: monthLabel(row.month), value: row.attendanceRate, display: `${row.attendanceRate}%` }))} max={100} color={NAVY[700]} />
        </Card>
      ) : null}

      {seesPayroll && payroll.data?.length ? (
        <Card testID="report-payroll">
          <Text style={[typography.label, styles.title]}>{t("Payroll cost")}</Text>
          <BarList rows={payroll.data.map((row) => ({ key: row.month, label: monthLabel(row.month), value: row.totalCost, display: formatAmount(row.totalCost) }))} color={TONES.accent.solid} />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ title: { marginBottom: spacing.sm } });

export default ReportsScreen;
