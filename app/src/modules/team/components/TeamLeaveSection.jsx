import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import PrimaryButton from "../../../components/PrimaryButton";
import TextField from "../../../components/TextField";
import LinkText from "../../../components/LinkText";
import ErrorBanner from "../../../components/ErrorBanner";
import { approveLeave, declineLeave } from "../api/teamApi";
import ConfirmSheet from "../../../components/ConfirmSheet";
import LeaveApprovalPreview from "./LeaveApprovalPreview";
import { formatLeaveSpan, statusLabel, statusTone, typeLabel } from "../../leave/leave.utils";
import { messageFromError } from "../../../utils/apiError.utils";
import { colors, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";
import { confirmDone } from "../../../feedback/feedback";

/**
 * The team's leave requests (`GET /leave?scope=team`). Since 2026-10-23 a
 * manager decides pending ones here too: Approve, or Decline with an optional
 * reason — `canApprove` / `canDecline` are leave.approve / leave.decline, and
 * the server still checks the request belongs to the caller's team. Without
 * them the list stays view only.
 */
function TeamLeaveSection({ leaves, nameById, canApprove = false, canDecline = false, isOnline = true }) {
  const [busy, setBusy] = useState(null);
  const [declining, setDeclining] = useState(null); // leave id
  const [reason, setReason] = useState("");
  // { leaveId, message } — shown inside the row that was decided (2026-10-26:
  // at the top of a long list the refusal was off-screen and nothing seemed
  // to happen).
  const [error, setError] = useState(null);
  // 2026-12-10: Approve asks first, with the paid/unpaid outcome (pay depends on it).
  const [asking, setAsking] = useState(null); // the leave

  async function decide(key, action) {
    setAsking(null);
    setBusy(key);
    setError(null);
    try {
      await action();
      confirmDone(key.startsWith("approve") ? t("Approved") : t("Declined"));
      setDeclining(null);
      setReason("");
      await leaves.refetch();
    } catch (actionError) {
      setError({ leaveId: key.slice(key.indexOf("-") + 1), message: messageFromError(actionError) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <ListState
        isLoading={leaves.isLoading}
        error={leaves.error}
        isEmpty={Boolean(leaves.data) && leaves.data.length === 0}
        emptyText={t("No leave requests on the team.")}
        onRetry={leaves.refetch}
        skeleton="leave"
        testID="team-leave"
      />
      {leaves.data && !leaves.error
        ? leaves.data.map((leave) => {
            const pending = leave.status === "pending";
            return (
              <Card key={leave._id} testID={`team-leave-row-${leave._id}`}>
                {error?.leaveId === leave._id ? <ErrorBanner message={error.message} testID={`team-leave-error-${leave._id}`} /> : null}
                <View style={styles.rowHeader}>
                  <Text style={[typography.body, styles.name]}>{nameById.get(String(leave.employeeId)) || "—"}</Text>
                  <StatusPill label={statusLabel(leave.status)} tone={statusTone(leave.status)} />
                </View>
                <Text style={[typography.small, styles.line]}>
                  {formatLeaveSpan(leave)} · {typeLabel(leave.type)}
                  {leave.reason ? ` · ${leave.reason}` : ""}
                </Text>
                {/* More than 5 days needs a written reason (Part 2, 2026-12-11). */}
                {leave.longLeaveReason ? (
                  <Text style={[typography.small, styles.line]} testID={`team-leave-long-reason-${leave._id}`}>
                    {t("Long leave: {reason}", { reason: leave.longLeaveReason })}
                  </Text>
                ) : null}
                {pending && canApprove && declining !== leave._id ? (
                  <PrimaryButton
                    title={t("Approve")}
                    icon="checkmark-circle"
                    onPress={() => setAsking(leave)}
                    loading={busy === `approve-${leave._id}`}
                    disabled={!isOnline || busy !== null}
                    style={styles.button}
                    testID={`team-leave-approve-${leave._id}`}
                  />
                ) : null}
                {pending && canDecline && declining !== leave._id ? (
                  <View style={styles.declineLink}>
                    <LinkText title={t("Decline")} onPress={() => setDeclining(leave._id)} testID={`team-leave-decline-${leave._id}`} />
                  </View>
                ) : null}
                {pending && canDecline && declining === leave._id ? (
                  <>
                    <TextField
                      label={t("Reason (optional)")}
                      value={reason}
                      onChangeText={setReason}
                      maxLength={300}
                      containerStyle={styles.button}
                      testID={`team-leave-decline-reason-${leave._id}`}
                    />
                    <PrimaryButton
                      title={t("Decline")}
                      icon="close-circle"
                      onPress={() => decide(`decline-${leave._id}`, () => declineLeave(leave._id, reason.trim() || undefined))}
                      loading={busy === `decline-${leave._id}`}
                      disabled={!isOnline || busy !== null}
                      style={styles.button}
                      testID={`team-leave-decline-confirm-${leave._id}`}
                    />
                  </>
                ) : null}
              </Card>
            );
          })
        : null}
      <ConfirmSheet
        visible={Boolean(asking)}
        title={t("Approve this leave?")}
        lines={asking ? [nameById.get(String(asking.employeeId)), `${formatLeaveSpan(asking)} · ${typeLabel(asking.type)}`] : []}
        confirmTitle={t("Yes, approve")}
        busy={busy !== null}
        onCancel={() => setAsking(null)}
        onConfirm={() => decide(`approve-${asking._id}`, () => approveLeave(asking._id))}
        testID="team-leave-confirm"
      >
        {asking ? <LeaveApprovalPreview leaveId={asking._id} /> : null}
      </ConfirmSheet>
      {!canApprove && !canDecline ? <Text style={[typography.small, styles.footnote]}>{t("Approvals are made on the web.")}</Text> : null}
    </>
  );
}

const styles = StyleSheet.create({
  rowHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  name: { fontWeight: "600", color: colors.textPrimary, flex: 1 },
  line: { marginTop: spacing.xs },
  button: { marginTop: spacing.md },
  declineLink: { marginTop: spacing.md, alignSelf: "center" },
  footnote: { marginTop: spacing.md, textAlign: "center" },
});

export default TeamLeaveSection;
