import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import ListState from "../../../components/ListState";
import PrimaryButton from "../../../components/PrimaryButton";
import TextField from "../../../components/TextField";
import LinkText from "../../../components/LinkText";
import ErrorBanner from "../../../components/ErrorBanner";
import ExpenseCard from "../../expenses/components/ExpenseCard";
import { approveExpense, rejectExpense } from "../../expenses/api/expenseApi";
import { messageFromError } from "../../../utils/apiError.utils";
import { colors, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";
import { confirmDone } from "../../../feedback/feedback";

/**
 * The team's expense claims (2026-12-07), waiting ones first: look at the
 * receipt, then Approve, or Reject with a reason (required — the person needs
 * to know what to fix). `canApprove` is expenses.approve; the server still
 * checks the claim is from the caller's own team and not their own.
 */
function TeamClaimsSection({ claims, canApprove = false, isOnline = true }) {
  const [busy, setBusy] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState(null); // { id, message }

  const items = [...(claims.data?.items || [])].sort((a, b) => (a.status === "pending" ? 0 : 1) - (b.status === "pending" ? 0 : 1));

  async function decide(key, id, action, doneMessage) {
    setBusy(key);
    setError(null);
    try {
      await action();
      confirmDone(doneMessage);
      setRejecting(null);
      setReason("");
      await claims.refetch();
    } catch (actionError) {
      setError({ id, message: messageFromError(actionError) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <ListState
        isLoading={claims.isLoading}
        error={claims.error}
        isEmpty={Boolean(claims.data) && items.length === 0}
        emptyText={t("No expense claims from the team.")}
        onRetry={claims.refetch}
        testID="team-claims"
      />
      {items.map((expense) => {
        const pending = expense.status === "pending";
        return (
          <ExpenseCard key={expense._id} expense={expense} showName testID={`team-claim-${expense._id}`}>
            {error?.id === expense._id ? <ErrorBanner message={error.message} /> : null}
            {pending && canApprove && rejecting !== expense._id ? (
              <View style={styles.actions}>
                <PrimaryButton
                  title={t("Approve")}
                  icon="checkmark-circle"
                  onPress={() => decide(`approve-${expense._id}`, expense._id, () => approveExpense(expense._id), t("Approved"))}
                  loading={busy === `approve-${expense._id}`}
                  disabled={!isOnline || Boolean(busy)}
                  style={styles.approve}
                  testID={`team-claim-${expense._id}-approve`}
                />
                <LinkText title={t("Reject")} onPress={() => setRejecting(expense._id)} testID={`team-claim-${expense._id}-reject`} />
              </View>
            ) : null}
            {rejecting === expense._id ? (
              <View style={styles.reject}>
                <Text style={typography.small}>
                  {expense.employeeId?.name
                    ? t("Say why, so {name} knows what to fix.", { name: expense.employeeId.name })
                    : t("Say why, so they know what to fix.")}
                </Text>
                <TextField value={reason} onChangeText={setReason} placeholder={t("e.g. The receipt is not readable")} testID={`team-claim-${expense._id}-reason`} />
                <View style={styles.actions}>
                  <PrimaryButton
                    title={t("Reject claim")}
                    icon="close-circle"
                    onPress={() => decide(`reject-${expense._id}`, expense._id, () => rejectExpense(expense._id, reason.trim()), t("Rejected"))}
                    loading={busy === `reject-${expense._id}`}
                    disabled={!isOnline || !reason.trim() || Boolean(busy)}
                    style={[styles.approve, styles.rejectButton]}
                    testID={`team-claim-${expense._id}-reject-confirm`}
                  />
                  <LinkText title={t("Cancel")} onPress={() => setRejecting(null)} />
                </View>
              </View>
            ) : null}
          </ExpenseCard>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", alignItems: "center", gap: spacing.lg, marginTop: spacing.md },
  approve: { flex: 1 },
  reject: { marginTop: spacing.md },
  rejectButton: { backgroundColor: colors.danger },
});

export default TeamClaimsSection;
