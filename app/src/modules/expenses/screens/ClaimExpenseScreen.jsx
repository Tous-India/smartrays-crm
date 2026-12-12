import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import DateField from "../../../components/DateField";
import TextField from "../../../components/TextField";
import Button from "../../../components/Button";
import FormSection from "../../../components/FormSection";
import StickyFooter from "../../../components/StickyFooter";
import ErrorBanner from "../../../components/ErrorBanner";
import OfflineNote from "../../../components/OfflineNote";
import LinkText from "../../../components/LinkText";
import useIsOnline from "../../../hooks/useIsOnline";
import useServerData from "../../../hooks/useServerData";
import ChoiceChips from "../components/ChoiceChips";
import ReceiptCamera from "../components/ReceiptCamera";
import { getLinkOptions, submitClaim } from "../api/expenseApi";
import { EXPENSE_CATEGORIES, PAYMENT_MODES, parseAmount, translatedOptions } from "../expenses.utils";
import { t } from "../../../i18n";
import { confirmDone } from "../../../feedback/feedback";
import { toDateKey } from "../../../utils/date.utils";
import { messageFromError } from "../../../utils/apiError.utils";
import { useRequestKeys } from "../../../api/sendOnce";
import { colors, radius, spacing, typography } from "../../../theme";

const MAX_CUSTOMERS_SHOWN = 8;

/**
 * Claim an expense (2026-12-07): "I paid for work — pay me back". Amount,
 * what for, how it was paid, who to, optionally the customer, and the receipt
 * photo taken with the in-app camera (required: it is what the approver
 * checks). The claim then waits for the person's manager or an admin.
 * Offline the button stays, disabled, with the reason: a claim is a server
 * record, not something to queue.
 *
 * Restyled 2026-12-12 (app redesign v2): white sections (Amount, Payment,
 * Receipt), labels above fields, Send in the sticky footer.
 */
function ClaimExpenseScreen({ navigation }) {
  // Safe automatic retry (sendOnce.js): one ID per distinct request.
  const { keyFor } = useRequestKeys();
  const isOnline = useIsOnline();
  const options = useServerData(async () => (await getLinkOptions()).data.data, { initialData: { customers: [], projects: [] } });
  const [date, setDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });
  const [amountText, setAmountText] = useState("");
  const [category, setCategory] = useState(null);
  const [paymentMode, setPaymentMode] = useState("cash");
  const [paidTo, setPaidTo] = useState("");
  const [customerId, setCustomerId] = useState(null);
  const [customerFilter, setCustomerFilter] = useState("");
  const [notes, setNotes] = useState("");
  const [receipt, setReceipt] = useState(null); // { uri }
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function clearFieldError(field) {
    setFieldErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  }

  async function handleSubmit() {
    if (isSubmitting) return;

    const amount = parseAmount(amountText);
    const errors = {};
    if (!amount) errors.amount = t("Enter the amount, e.g. 450");
    if (!category) errors.category = t("Pick what it was for");
    if (!receipt) errors.receipt = t("Take a photo of the receipt");
    setFieldErrors(errors);
    setServerError(null);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      const claim = {
        date: toDateKey(date),
        amount,
        category,
        paymentMode,
        paidTo: paidTo.trim(),
        customerId,
        notes: notes.trim(),
        receiptUri: receipt.uri,
      };
      await submitClaim(claim, { requestKey: keyFor(claim) });
      navigation.goBack();
      confirmDone(t("Claim sent"), { afterLeaving: true });
    } catch (error) {
      setServerError(messageFromError(error));
      setIsSubmitting(false);
    }
  }

  if (isCameraOpen) {
    return (
      <Screen testID="claim-expense-camera">
        <ScreenHeader title={t("Receipt photo")} subtitle={t("The whole receipt, flat and readable")} onBack={() => setIsCameraOpen(false)} />
        <ReceiptCamera
          onTaken={(photo) => {
            setReceipt(photo);
            clearFieldError("receipt");
            setIsCameraOpen(false);
          }}
          onCancel={() => setIsCameraOpen(false)}
        />
      </Screen>
    );
  }

  const filter = customerFilter.trim().toLowerCase();
  const customers = options.data.customers.filter((customer) => !filter || customer.name.toLowerCase().includes(filter));
  const shown = customers.slice(0, MAX_CUSTOMERS_SHOWN);
  const picked = options.data.customers.find((customer) => customer._id === customerId);
  if (picked && !shown.includes(picked)) shown.unshift(picked);

  return (
    <Screen
      testID="claim-expense-screen"
      footer={
        <StickyFooter>
          {!isOnline ? <OfflineNote what={t("claiming an expense")} /> : null}
          <Button
            title={t("Send for approval")}
            icon="send-outline"
            size="lg"
            onPress={handleSubmit}
            loading={isSubmitting}
            disabled={!isOnline}
            testID="claim-expense-submit"
          />
        </StickyFooter>
      }
    >
      <ScreenHeader title={t("Claim an expense")} subtitle={t("Money you paid for work")} onBack={() => navigation.goBack()} />

      <ErrorBanner message={serverError} testID="claim-expense-error" />

      <FormSection title={t("Amount")}>
        <TextField
          label={t("Amount (₹)")}
          value={amountText}
          onChangeText={(text) => {
            setAmountText(text);
            clearFieldError("amount");
          }}
          error={fieldErrors.amount}
          keyboardType="decimal-pad"
          placeholder="0"
          editable={!isSubmitting}
          testID="claim-expense-amount"
        />

        <Text style={[typography.label, styles.label]}>{t("What for")}</Text>
        <ChoiceChips
          options={translatedOptions(EXPENSE_CATEGORIES)}
          value={category}
          onChange={(value) => {
            setCategory(value);
            clearFieldError("category");
          }}
          testID="claim-expense-category"
        />
        {fieldErrors.category ? <Text style={styles.error}>{fieldErrors.category}</Text> : null}

        <DateField label={t("Date")} value={date} onChange={setDate} maximumDate={new Date()} testID="claim-expense-date" />
      </FormSection>

      <FormSection title={t("Payment")}>
        <Text style={[typography.label, styles.label]}>{t("Paid by")}</Text>
        <ChoiceChips options={translatedOptions(PAYMENT_MODES)} value={paymentMode} onChange={setPaymentMode} testID="claim-expense-mode" />

        <TextField
          label={t("Paid to")}
          value={paidTo}
          onChangeText={setPaidTo}
          placeholder={t("Shop, pump or person")}
          autoCapitalize="words"
          editable={!isSubmitting}
          testID="claim-expense-paid-to"
        />

        {options.data.customers.length > 0 ? (
          <>
            <Text style={[typography.label, styles.label]}>{t("Customer (optional)")}</Text>
            {options.data.customers.length > MAX_CUSTOMERS_SHOWN ? (
              <TextField value={customerFilter} onChangeText={setCustomerFilter} placeholder={t("Search customers")} testID="claim-expense-customer-search" />
            ) : null}
            <ChoiceChips
              options={[{ value: null, label: t("None") }, ...shown.map((customer) => ({ value: customer._id, label: customer.name }))]}
              value={customerId}
              onChange={setCustomerId}
              testID="claim-expense-customer"
            />
          </>
        ) : null}

        <TextField
          label={t("Notes")}
          value={notes}
          onChangeText={setNotes}
          placeholder={t("What was it for? (optional)")}
          multiline
          numberOfLines={2}
          autoCapitalize="sentences"
          editable={!isSubmitting}
          style={styles.notes}
          testID="claim-expense-notes"
        />
      </FormSection>

      <FormSection title={t("Receipt photo")}>
        {receipt ? (
          <View style={styles.receiptRow}>
            <Image source={{ uri: receipt.uri }} style={styles.thumb} testID="claim-expense-receipt-preview" />
            <LinkText title={t("Take again")} onPress={() => setIsCameraOpen(true)} testID="claim-expense-retake" />
          </View>
        ) : (
          <Pressable
            onPress={() => setIsCameraOpen(true)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.addReceipt, fieldErrors.receipt && styles.addReceiptError, pressed && styles.pressed]}
            testID="claim-expense-add-receipt"
          >
            <Ionicons name="camera-outline" size={20} color={colors.brandNavy} />
            <Text style={styles.addReceiptText}>{t("Take receipt photo")}</Text>
          </Pressable>
        )}
        {fieldErrors.receipt ? <Text style={styles.error}>{fieldErrors.receipt}</Text> : null}
      </FormSection>
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: spacing.sm },
  error: { ...typography.small, color: colors.danger, marginTop: -spacing.sm, marginBottom: spacing.md },
  notes: { minHeight: 64, textAlignVertical: "top" },
  receiptRow: { flexDirection: "row", alignItems: "center", gap: spacing.lg, marginBottom: spacing.md },
  thumb: { width: 88, height: 110, borderRadius: radius.md, backgroundColor: colors.page, borderWidth: 1, borderColor: colors.cardBorder },
  addReceipt: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    minHeight: 56,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.inputBorder,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    marginBottom: spacing.md,
  },
  addReceiptError: { borderColor: colors.danger },
  pressed: { backgroundColor: colors.pressed },
  addReceiptText: { ...typography.button, color: colors.brandNavy },
});

export default ClaimExpenseScreen;
