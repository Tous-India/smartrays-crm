import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import ListState from "../../../components/ListState";
import Button from "../../../components/Button";
import TextField from "../../../components/TextField";
import ErrorBanner from "../../../components/ErrorBanner";
import ExpenseCard from "../../expenses/components/ExpenseCard";
import ConfirmSheet from "../../../components/ConfirmSheet";
import { markExpensePaidBack } from "../../money/api/moneyApi";
import { categoryName, formatAmount } from "../../expenses/expenses.utils";
import { approveExpense, rejectExpense } from "../../expenses/api/expenseApi";
import { messageFromError } from "../../../utils/apiError.utils";
import { spacing, typography } from "../../../theme";
import { t } from "../../../i18n";
import { confirmDone } from "../../../feedback/feedback";

/**
 * The team's expense claims (2026-12-07), waiting ones first: look at the
 * receipt, then Approve, or Reject with a reason (required — the person needs
 * to know what to fix). `canApprove` is expenses.approve; the server still
 * checks the claim is from the caller's own team and not their own.
 *
 * 2026-12-10 (app redesign phase D): money actions confirm first — Approve
 * shows the amount and the person in a sheet before anything is sent — and
 * with expenses.record (`canRecord`) an approved claim can be marked paid
 * back, confirmed the same way.
 *
 * 2026-12-11 (app parity B4): optional `canDecide(expense)` narrows Approve /
 * Reject per claim, as the web does (never on your own claim, unless admin).
 */
function TeamClaimsSection({ claims, canApprove = false, canRecord = false, isOnline = true, canDecide }) {
  const [busy, setBusy] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState(null); // { id, message }
  const [asking, setAsking] = useState(null); // { kind: "approve" | "paidBack", expense }

  const items = [...(claims.data?.items || [])].sort((a, b) => (a.status === "pending" ? 0 : 1) - (b.status === "pending" ? 0 : 1));

  async function decide(key, id, action, doneMessage) {
    setAsking(null);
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

  // Empty for each claim: a reason typed for another person never carries over.
  function startReject(id) {
    setReason("");
    setRejecting(id);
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
            {pending && canApprove && (!canDecide || canDecide(expense)) && rejecting !== expense._id ? (
              <View style={styles.actions}>
                <Button
                  title={t("Approve")}
                  icon="checkmark-circle-outline"
                  onPress={() => setAsking({ kind: "approve", expense })}
                  loading={busy === `approve-${expense._id}`}
                  disabled={!isOnline || Boolean(busy)}
                  style={styles.approve}
                  testID={`team-claim-${expense._id}-approve`}
                />
                <Button
                  title={t("Reject")}
                  variant="secondary"
                  onPress={() => startReject(expense._id)}
                  style={styles.approve}
                  testID={`team-claim-${expense._id}-reject`}
                />
              </View>
            ) : null}
            {canRecord && expense.kind === "claim" && expense.status === "approved" && !expense.paidBackAt ? (
              <View style={styles.actions}>
                <Button
                  title={t("Mark paid back")}
                  icon="cash-outline"
                  onPress={() => setAsking({ kind: "paidBack", expense })}
                  loading={busy === `paid-${expense._id}`}
                  disabled={!isOnline || Boolean(busy)}
                  style={styles.approve}
                  testID={`team-claim-${expense._id}-paid-back`}
                />
              </View>
            ) : null}
            {rejecting === expense._id ? (
              <View style={styles.reject}>
                <Text style={styles.rejectHint}>
                  {expense.employeeId?.name
                    ? t("Say why, so {name} knows what to fix.", { name: expense.employeeId.name })
                    : t("Say why, so they know what to fix.")}
                </Text>
                <TextField value={reason} onChangeText={setReason} placeholder={t("e.g. The receipt is not readable")} testID={`team-claim-${expense._id}-reason`} />
                <View style={styles.actions}>
                  <Button
                    title={t("Reject claim")}
                    icon="close-circle-outline"
                    variant="danger"
                    onPress={() => decide(`reject-${expense._id}`, expense._id, () => rejectExpense(expense._id, reason.trim()), t("Rejected"))}
                    loading={busy === `reject-${expense._id}`}
                    disabled={!isOnline || !reason.trim() || Boolean(busy)}
                    style={styles.approve}
                    testID={`team-claim-${expense._id}-reject-confirm`}
                  />
                  <Button title={t("Cancel")} variant="secondary" onPress={() => setRejecting(null)} style={styles.approve} />
                </View>
              </View>
            ) : null}
          </ExpenseCard>
        );
      })}
      <ConfirmSheet
        visible={Boolean(asking)}
        title={asking?.kind === "paidBack" ? t("Mark this claim paid back?") : t("Approve this claim?")}
        amount={asking ? formatAmount(asking.expense.amount) : null}
        lines={
          asking
            ? [
                asking.expense.employeeId?.name,
                categoryName(asking.expense.category, asking.expense.categoryLabel),
                asking.kind === "paidBack" ? t("Only when the money has been handed back.") : null,
              ]
            : []
        }
        confirmTitle={asking?.kind === "paidBack" ? t("Yes, paid back") : t("Yes, approve")}
        busy={Boolean(busy)}
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          const { kind, expense } = asking;
          if (kind === "paidBack") {
            decide(`paid-${expense._id}`, expense._id, () => markExpensePaidBack(expense._id), t("Marked paid back"));
          } else {
            decide(`approve-${expense._id}`, expense._id, () => approveExpense(expense._id), t("Approved"));
          }
        }}
        testID="team-claim-confirm"
      />
    </>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.md },
  approve: { flex: 1 },
  reject: { marginTop: spacing.md },
  rejectHint: { ...typography.small, marginBottom: spacing.sm },
});

export default TeamClaimsSection;
