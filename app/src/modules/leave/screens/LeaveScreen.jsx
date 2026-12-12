import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import { SkeletonBlock } from "../../../components/Skeleton";
import Button from "../../../components/Button";
import SectionTitle from "../../../components/SectionTitle";
import OfflineNote from "../../../components/OfflineNote";
import useServerData from "../../../hooks/useServerData";
import useIsOnline from "../../../hooks/useIsOnline";
import { getLeaveBalance, listMyLeaves } from "../api/leaveApi";
import LeaveBalanceExtras from "../components/LeaveBalanceExtras";
import { formatLeaveSpan, outcomeLabel, statusTone, typeLabel } from "../leave.utils";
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
function LeaveScreen({ navigation, route }) {
  const isOnline = useIsOnline();
  const balance = useServerData(async () => (await getLeaveBalance()).data.data);
  const leaves = useServerData(async () => (await listMyLeaves()).data.data, { initialData: [] });

  function refetchAll() {
    balance.refetch();
    leaves.refetch();
  }

  return (
    <Screen onRefresh={refetchAll} refreshing={balance.isRefreshing || leaves.isRefreshing} testID="leave-screen">
      {/* Opened from Me (2026-12-11, redesign B1): a back arrow to Me. */}
      <ScreenHeader title={t("Leave")} subtitle={t("Your balance and requests")} onBack={route?.params?.fromMe ? () => navigation.goBack() : undefined} />

      <Card testID="leave-balance-card">
        <Text style={typography.small}>{t("Paid leave this month")}</Text>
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
            <Text style={[typography.small, styles.line]}>{t("{used} used, as the server counts it", { used: balance.data.paidLeaveUsed })}</Text>
            {/* Part 2 (2026-12-11): comp-offs and short leaves — only from a server that sends them. */}
            <LeaveBalanceExtras balance={balance.data} style={styles.extra} />
          </>
        )}
      </Card>

      <Button
        title={t("Apply for leave")}
        icon="add-circle-outline"
        size="lg"
        onPress={() => navigation.navigate(SCREENS.APPLY_LEAVE)}
        disabled={!isOnline}
        testID="leave-apply"
      />
      {!isOnline ? <OfflineNote what={t("applying for leave")} /> : null}

      <SectionTitle title={t("My requests")} style={styles.sectionTitle} />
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
                <Text style={[typography.bodyStrong, styles.span]}>{formatLeaveSpan(leave)}</Text>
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
  extra: { marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.cardBorder },
  sectionTitle: { marginTop: spacing.xl },
  rowHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: spacing.sm },
  span: { flex: 1 },
});

export default LeaveScreen;
