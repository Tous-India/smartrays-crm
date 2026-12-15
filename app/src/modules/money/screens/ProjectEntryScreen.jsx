import { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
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
import LinkText from "../../../components/LinkText";
import ReceiptCamera from "../../expenses/components/ReceiptCamera";
import { useRequestKeys } from "../../../api/sendOnce";
import { addProjectExpense, addProjectReceipt } from "../api/moneyApi";
import { PROJECT_PAYMENT_MODES } from "../projects.utils";
import { EXPENSE_CATEGORIES, categoryName, formatAmount, parseAmount, paymentModeName, translatedOptions } from "../../expenses/expenses.utils";
import { toDateKey } from "../../../utils/date.utils";
import { messageFromError } from "../../../utils/apiError.utils";
import { confirmDone } from "../../../feedback/feedback";
import { colors, radius, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

// The server's limit for a proof (paymentProof.js). The camera's photo is made
// smaller first, so this is only a safety net.
const PROOF_MAX_BYTES = 4 * 1024 * 1024;

function today() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * Money on a project, entered from the phone (2026-12-11, app parity B4) —
 * the web's "Add money received" and "Add project expense" forms, field for
 * field: date, amount, how it was paid, notes; an expense adds what it was
 * for and who was paid; money received adds a reference no. and a proof photo,
 * both optional (15 Dec 2026). Sent once, after a "Sure?" sheet that shows the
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
  const [referenceNo, setReferenceNo] = useState("");
  const [proof, setProof] = useState(null); // { uri }
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [asking, setAsking] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  // One key per entry: the same entry saved again after a lost answer is the
  // same request, so the money is recorded once.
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
        const expense = { ...entry, category, paidTo: paidTo.trim() || undefined };
        await addProjectExpense(projectId, expense, { requestKey: keyFor({ projectId, kind, ...expense }) });
      } else {
        const receipt = { ...entry, referenceNo: referenceNo.trim() || undefined, proofUri: proof?.uri };
        await addProjectReceipt(projectId, receipt, { requestKey: keyFor({ projectId, kind, ...receipt }) });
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

  if (isCameraOpen) {
    return (
      <Screen testID="project-entry-camera">
        <ScreenHeader title={t("Proof of payment")} subtitle={t("The cheque, slip or payment screen")} onBack={() => setIsCameraOpen(false)} />
        <ReceiptCamera
          onTaken={(photo) => {
            const tooBig = photo.sizeBytes > PROOF_MAX_BYTES;
            setProof(tooBig ? null : photo);
            setErrors((current) => ({ ...current, proof: tooBig ? t("The photo is too big (4 MB at most). Take it again.") : undefined }));
            setIsCameraOpen(false);
          }}
          onCancel={() => setIsCameraOpen(false)}
        />
      </Screen>
    );
  }

  return (
    <Screen
      testID="project-entry-screen"
      footer={
        <StickyFooter>
          <ErrorBanner message={serverError} testID="project-entry-error" />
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
        ) : (
          <>
            <TextField
              label={t("Reference no. (optional)")}
              value={referenceNo}
              onChangeText={setReferenceNo}
              placeholder={t("UTR or cheque no.")}
              autoCapitalize="characters"
              maxLength={100}
              editable={!isSaving}
              testID="project-entry-reference"
            />
            <Text style={styles.label}>{t("Proof (optional)")}</Text>
            {proof ? (
              <View style={styles.proof}>
                <Image source={{ uri: proof.uri }} style={styles.thumb} testID="project-entry-proof-image" />
                <LinkText title={t("Take again")} onPress={() => setIsCameraOpen(true)} />
                <LinkText title={t("Remove")} onPress={() => setProof(null)} testID="project-entry-proof-remove" />
              </View>
            ) : (
              <Button title={t("Take a photo of the proof")} icon="camera-outline" variant="secondary" onPress={() => setIsCameraOpen(true)} disabled={isSaving} style={styles.proof} testID="project-entry-proof" />
            )}
            {errors.proof ? <Text style={styles.error}>{errors.proof}</Text> : null}
          </>
        )}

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
          !isExpense && referenceNo.trim() ? referenceNo.trim() : null,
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
  proof: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: spacing.md },
  thumb: { width: 72, height: 96, borderRadius: radius.sm, backgroundColor: colors.page },
  notes: { minHeight: 64, textAlignVertical: "top" },
});

export default ProjectEntryScreen;
