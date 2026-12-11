import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import { SkeletonBlock } from "../../../components/Skeleton";
import PrimaryButton from "../../../components/PrimaryButton";
import OfflineNote from "../../../components/OfflineNote";
import useServerData from "../../../hooks/useServerData";
import useIsOnline from "../../../hooks/useIsOnline";
import { getLeaveBalance, listMyLeaves } from "../api/leaveApi";
import { formatDayKey, formatLeaveSpan, outcomeLabel, statusTone, typeLabel } from "../leave.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { messageFromError } from "../../../utils/apiError.utils";
import { colors, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * Leave (app-plan.md §1.6): this month's paid-leave balance as the server
 * counts it, the way in to a new request, and every request the caller has
 * made with its status. Nothing here computes a balance or a rule — the
 * figures are `GET /leave/balance`'s, the statuses `GET /leave`'s.
 */
function LeaveScreen({ navigation }) {
  const isOnline = useIsOnline();
  const balance = useServerData(async () => (await getLeaveBalance()).data.data);
  const leaves = useServerData(async () => (await listMyLeaves()).data.data, { initialData: [] });

  function refetchAll() {
    balance.refetch();
    leaves.refetch();
  }

  return (
    <Screen onRefresh={refetchAll} refreshing={balance.isRefreshing || leaves.isRefreshing} testID="leave-screen">
      <ScreenHeader title={t("Leave")} subtitle={t("Your balance and requests")} />

      <Card testID="leave-balance-card">
        <Text style={typography.label}>{t("Paid leave this month")}</Text>
        {balance.isLoading ? (
          <View testID="leave-balance-loading">
            <SkeletonBlock width={180} height={24} style={styles.balance} />
            <SkeletonBlock width="70%" height={10} style={styles.line} />
          </View>
        ) : balance.error ? (
          <Text style={[typography.small, styles.line, styles.danger]} testID="leave-balance-error">
            {messageFromError(balance.error)}
          </Text>
        ) : (
          <>
            <Text style={[typography.title, styles.balance]} testID="leave-balance-remaining">
              {t("{remaining} of {limit} left", { remaining: balance.data.paidLeaveRemaining, limit: balance.data.paidLeaveLimit })}
            </Text>
            <Text style={[typography.subtitle, styles.line]}>{t("{used} used, as the server counts it", { used: balance.data.paidLeaveUsed })}</Text>
            {/* Part 2 (2026-12-11): comp-offs and short leaves — only from a server that sends them. */}
            {balance.data.compOffAvailable !== undefined && balance.data.compOffAvailable !== null ? (
              <View style={styles.extra} testID="leave-balance-part2">
                <Text style={[typography.body, styles.extraLine]} testID="leave-balance-comp-off">
                  {balance.data.compOffPending
                    ? t("Comp-offs: {count} available (+{pending} waiting)", { count: balance.data.compOffAvailable, pending: balance.data.compOffPending })
                    : t("Comp-offs: {count} available", { count: balance.data.compOffAvailable })}
                </Text>
                {balance.data.compOffLapsesOn ? (
                  <Text style={[typography.small, styles.line]} testID="leave-balance-comp-off-lapses">
                    {t("Lapses on {date}", { date: formatDayKey(balance.data.compOffLapsesOn) })}
                  </Text>
                ) : null}
                <Text style={[typography.body, styles.extraLine]} testID="leave-balance-short">
                  {t("Short leaves this month: {used} of {limit} used", { used: balance.data.shortLeavesUsed ?? 0, limit: balance.data.shortLeaveLimit ?? 2 })}
                </Text>
              </View>
            ) : null}
          </>
        )}
      </Card>

      <PrimaryButton
        title={t("Apply for leave")}
        icon="calendar"
        onPress={() => navigation.navigate(SCREENS.APPLY_LEAVE)}
        disabled={!isOnline}
        testID="leave-apply"
      />
      {!isOnline ? <OfflineNote what={t("applying for leave")} /> : null}

      <Text style={[typography.label, styles.sectionTitle]}>{t("My requests")}</Text>
      <ListState
        isLoading={leaves.isLoading}
        error={leaves.error}
        isEmpty={leaves.data.length === 0}
        emptyText={t("No leave requests yet.")}
        onRetry={leaves.refetch}
        skeleton="leave"
        testID="leave-list"
      />
      {!leaves.isLoading && !leaves.error
        ? leaves.data.map((leave) => (
            <Card key={leave._id} testID={`leave-row-${leave._id}`}>
              <View style={styles.rowHeader}>
                <Text style={[typography.body, styles.span]}>{formatLeaveSpan(leave)}</Text>
                <StatusPill label={outcomeLabel(leave)} tone={statusTone(leave.status)} testID={`leave-status-${leave._id}`} />
              </View>
              {/* The type is final only once decided (2026-12-10): the pill already
                  reads "Approved · Paid/Unpaid". Shown here only for an absence mark. */}
              <Text style={[typography.small, styles.line]}>
                {leave.type === "unapproved_absence" ? `${typeLabel(leave.type)}${leave.reason ? " · " : ""}` : ""}
                {leave.reason || ""}
              </Text>
              {/* Comp-off and short leave are chosen for what they are — named while
                  waiting too (an approved one already reads "Approved · Comp-off"). */}
              {(leave.type === "comp_off" || leave.type === "short_leave") && leave.status !== "approved" ? (
                <Text style={[typography.small, styles.line]} testID={`leave-type-${leave._id}`}>
                  {typeLabel(leave.type)}
                </Text>
              ) : null}
              {leave.longLeaveReason ? (
                <Text style={[typography.small, styles.line]} testID={`leave-long-reason-${leave._id}`}>
                  {t("Long leave: {reason}", { reason: leave.longLeaveReason })}
                </Text>
              ) : null}
              {leave.status === "rejected" && leave.declineReason ? (
                <Text style={[typography.small, styles.line, styles.danger]}>{t("Declined: {reason}", { reason: leave.declineReason })}</Text>
              ) : null}
            </Card>
          ))
        : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { marginTop: spacing.xs },
  balance: { marginTop: spacing.sm },
  danger: { color: colors.danger },
  extra: { marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  extraLine: { marginTop: spacing.xs, fontWeight: "600" },
  sectionTitle: { marginTop: spacing.xl, marginBottom: spacing.md },
  rowHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: spacing.sm },
  span: { flex: 1, fontWeight: "600" },
});

export default LeaveScreen;
