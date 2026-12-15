import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Button from "../../../components/Button";
import TextField from "../../../components/TextField";
import DateField from "../../../components/DateField";
import ChoiceChips from "../../../components/ChoiceChips";
import ErrorBanner from "../../../components/ErrorBanner";
import OfflineNote from "../../../components/OfflineNote";
import ConfirmSheet from "../../../components/ConfirmSheet";
import FormSection from "../../../components/FormSection";
import StickyFooter from "../../../components/StickyFooter";
import useIsOnline from "../../../hooks/useIsOnline";
import { useRequestKeys } from "../../../api/sendOnce";
import { addProjectExpense, addProjectReceipt } from "../api/moneyApi";
import { PROJECT_PAYMENT_MODES } from "../projects.utils";
import { EXPENSE_CATEGORIES, categoryName, formatAmount, parseAmount, paymentModeName, translatedOptions } from "../../expenses/expenses.utils";
import { toDateKey } from "../../../utils/date.utils";
import { messageFromError } from "../../../utils/apiError.utils";
import { confirmDone } from "../../../feedback/feedback";
import { colors, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

function today() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * Money on a project, entered from the phone (2026-12-11, app parity B4) —
 * the web's "Add money received" and "Add project expense" forms, field for
 * field: date, amount, how it was paid, notes; an expense adds what it was
 * for and who was paid. Sent once, after a "Sure?" sheet that shows the
 * amount large. The server records it and works out the project's money
 * again (GST, received, pending, profit) — nothing is added up here.
 *
 *   route.params: { projectId, kind: "receipt" | "expense", projectName }
 *
 * Who reaches it: payments.create (money received) or expenses.record (an
 * expense) — the detail screen shows each button only then, and the server
 * checks the same grants.
 */
function ProjectEntryScreen({ route, navigation }) {
  const { projectId, kind = "receipt", projectName } = route?.params || {};
  const isExpense = kind === "expense";
  const isOnline = useIsOnline();
  const [date, setDate] = useState(today);
  const [amountText, setAmountText] = useState("");
  const [paymentMode, setPaymentMode] = useState(null);
  const [category, setCategory] = useState(null);
  const [paidTo, setPaidTo] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [asking, setAsking] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  // One key per entry (audit 15 Dec 2026): the same entry saved again after a
  // lost answer is the same request, so the money is recorded once.
  const { keyFor } = useRequestKeys();
  const amount = parseAmount(amountText);

  function clearError(field) {
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  }

  function handleCheck() {
    const found = {};
    if (!amount) found.amount = t("Enter the amount, e.g. 450");
    if (!paymentMode) found.paymentMode = t("Pick how it was paid");
    if (isExpense && !category) found.category = t("Pick what it was for");
    setErrors(found);
    setServerError(null);
    if (Object.keys(found).length === 0) setAsking(true);
  }

  async function handleSave() {
    if (isSaving) return;
    setIsSaving(true);
    const entry = { amount, date: toDateKey(date), paymentMode, notes: notes.trim() || undefined };
    try {
      if (isExpense) {
        const body = { ...entry, category, paidTo: paidTo.trim() || undefined };
        await addProjectExpense(projectId, body, { requestKey: keyFor({ kind: "expense", projectId, ...body }) });
      } else {
        await addProjectReceipt(projectId, entry, { requestKey: keyFor({ kind: "receipt", projectId, ...entry }) });
      }
      setAsking(false);
      navigation.goBack();
      confirmDone(isExpense ? t("Expense added") : t("Payment added"), { afterLeaving: true });
    } catch (error) {
      setAsking(false);
      setServerError(messageFromError(error));
      setIsSaving(false);
    }
  }

  return (
    <Screen
      testID="project-entry-screen"
      footer={
        <StickyFooter>
          <Button
            title={isExpense ? t("Add expense") : t("Record receipt")}
            icon={isExpense ? "remove-circle-outline" : "add-circle-outline"}
            size="lg"
            onPress={handleCheck}
            loading={isSaving}
            disabled={!isOnline}
            testID="project-entry-submit"
          />
          {!isOnline ? <OfflineNote what={isExpense ? t("adding an expense") : t("recording a receipt")} /> : null}
        </StickyFooter>
      }
    >
      <ScreenHeader
        title={isExpense ? t("Add expense") : t("Record receipt")}
        subtitle={projectName || (isExpense ? t("Money spent on this project") : t("Money received for this project"))}
        onBack={() => navigation.goBack()}
      />

      <ErrorBanner message={serverError} testID="project-entry-error" />

      <FormSection>
        <TextField
          label={t("Amount (₹)")}
          value={amountText}
          onChangeText={(text) => {
            setAmountText(text);
            clearError("amount");
          }}
          error={errors.amount}
          keyboardType="decimal-pad"
          placeholder="0"
          editable={!isSaving}
          testID="project-entry-amount"
        />

        <DateField label={t("Date")} value={date} onChange={setDate} maximumDate={new Date()} testID="project-entry-date" />

        <Text style={styles.label}>{isExpense ? t("Paid by") : t("How it came")}</Text>
        <ChoiceChips
          options={translatedOptions(PROJECT_PAYMENT_MODES)}
          value={paymentMode}
          onChange={(value) => {
            setPaymentMode(value);
            clearError("paymentMode");
          }}
          testID="project-entry-mode"
        />
        {errors.paymentMode ? <Text style={styles.error}>{errors.paymentMode}</Text> : null}
      </FormSection>

      <FormSection>
        {isExpense ? (
          <>
            <Text style={styles.label}>{t("What for")}</Text>
            <ChoiceChips
              options={translatedOptions(EXPENSE_CATEGORIES)}
              value={category}
              onChange={(value) => {
                setCategory(value);
                clearError("category");
              }}
              testID="project-entry-category"
            />
            {errors.category ? <Text style={styles.error}>{errors.category}</Text> : null}

            <TextField
              label={t("Paid to")}
              value={paidTo}
              onChangeText={setPaidTo}
              placeholder={t("Shop, pump or person")}
              autoCapitalize="words"
              editable={!isSaving}
              testID="project-entry-paid-to"
            />
          </>
        ) : null}

        <TextField
          label={t("Notes (optional)")}
          value={notes}
          onChangeText={setNotes}
          multiline
          style={styles.notes}
          editable={!isSaving}
          testID="project-entry-notes"
        />
      </FormSection>

      <ConfirmSheet
        visible={asking}
        title={isExpense ? t("Add this expense?") : t("Record this receipt?")}
        amount={amount ? formatAmount(amount) : null}
        lines={[
          projectName,
          paymentMode ? paymentModeName(paymentMode) : null,
          isExpense && category ? categoryName(category) : null,
          isExpense && paidTo.trim() ? paidTo.trim() : null,
        ]}
        confirmTitle={isExpense ? t("Yes, add") : t("Yes, record")}
        busy={isSaving}
        onCancel={() => setAsking(false)}
        onConfirm={handleSave}
        testID="project-entry-confirm"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { ...typography.label, marginBottom: spacing.sm },
  error: { ...typography.small, color: colors.danger, marginTop: -spacing.sm, marginBottom: spacing.md },
  notes: { minHeight: 64, textAlignVertical: "top" },
});

export default ProjectEntryScreen;
