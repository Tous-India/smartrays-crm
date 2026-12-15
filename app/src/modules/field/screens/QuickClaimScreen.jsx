import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import FormSection from "../../../components/FormSection";
import StickyFooter from "../../../components/StickyFooter";
import Button from "../../../components/Button";
import PictureChoice from "../components/PictureChoice";
import NumberPad from "../components/NumberPad";
import useRevealNext from "../useRevealNext";
import TapCamera from "../components/TapCamera";
import useIsOnline from "../../../hooks/useIsOnline";
import { submitClaim } from "../../expenses/api/expenseApi";
import { EXPENSE_CATEGORIES, PAYMENT_MODES } from "../../expenses/expenses.utils";
import { FIXES, confirmDone, showProblem } from "../../../feedback/feedback";
import { messageFromError } from "../../../utils/apiError.utils";
import { isRetryable, useRequestKeys } from "../../../api/sendOnce";
import { toDateKey } from "../../../utils/date.utils";
import { t } from "../../../i18n";
import { colors, layout, radius, spacing, typography } from "../../../theme";

/**
 * An expense claim without typing (2026-12-08, tap-only app):
 *   the camera opens → one tap photographs the bill → tap what it was for →
 *   tap how it was paid → the amount on the number pad → Send.
 * The date is today. "How it was paid" is required by the server; it starts
 * on Cash (owner, 2026-12-08) and the page skips past it to the amount — the
 * chosen mode shows beside the amount, and a tap on it goes back to change it. Who was paid and the notes are
 * optional on the server and left out here; the web form still has them.
 *
 * Restyled 2026-12-12 (app redesign v2): a screen header with the bill's
 * photo, three white sections numbered 1-2-3 (navy number on navy tint),
 * and Send as the one navy button in the sticky footer.
 */
const CATEGORY_ICONS = {
  fuel_travel: "car-outline",
  material: "cube-outline",
  labour: "hammer-outline",
  tools: "construct-outline",
  office: "business-outline",
  salary_advance: "wallet-outline",
  other: "ellipsis-horizontal-circle-outline",
};
const PAYMENT_ICONS = {
  cash: "cash-outline",
  upi: "phone-portrait-outline",
  card: "card-outline",
  bank_transfer: "swap-horizontal-outline",
  other: "ellipsis-horizontal-circle-outline",
};

function QuickClaimScreen({ navigation }) {
  const isOnline = useIsOnline();
  const [receipt, setReceipt] = useState(null);
  const [category, setCategory] = useState(null);
  const [paymentMode, setPaymentMode] = useState("cash");
  const [amount, setAmount] = useState("");
  const [isSending, setIsSending] = useState(false);
  const { scrollRef, place, goTo } = useRevealNext();
  const { keyFor, forget } = useRequestKeys();

  if (!receipt) {
    return (
      <TapCamera
        facing="back"
        title={t("Photo of the bill")}
        icon="receipt-outline"
        onPhoto={async (photo) => setReceipt(photo)}
        onClose={() => navigation.goBack()}
        testID="quick-claim-camera"
      />
    );
  }

  async function send() {
    setIsSending(true);
    try {
      const claim = { date: toDateKey(new Date()), amount, category, paymentMode, receiptUri: receipt.uri };
      await submitClaim(claim, { requestKey: keyFor(claim) });
      forget();
      navigation.goBack();
      confirmDone(t("Claim sent"), { spoken: t("Your expense claim has been sent"), afterLeaving: true });
    } catch (error) {
      setIsSending(false);
      showProblem({ message: messageFromError(error), fix: isRetryable(error) ? FIXES.retry(send) : FIXES.ok() });
    }
  }

  const paidLabel = t(PAYMENT_MODES.find((option) => option.value === paymentMode)?.label || "Other");

  return (
    <Screen
      scrollRef={scrollRef}
      testID="quick-claim-screen"
      footer={
        <StickyFooter>
          <Button
            title={t("Send")}
            icon="checkmark"
            size="lg"
            onPress={send}
            loading={isSending}
            disabled={!category || !paymentMode || !amount || !isOnline}
            testID="quick-claim-send"
          />
        </StickyFooter>
      }
    >
      <ScreenHeader
        title={t("Claim")}
        onBack={() => navigation.goBack()}
        right={
          <Pressable onPress={() => setReceipt(null)} accessibilityRole="button" accessibilityLabel={t("Take again")} testID="quick-claim-retake">
            <Image source={{ uri: receipt.uri }} style={styles.thumb} />
            <View style={styles.retake}>
              <Ionicons name="camera-reverse-outline" size={16} color={colors.textOnBrand} />
            </View>
          </Pressable>
        }
      />

      <FormSection>
        <Step number={1} icon="pricetag-outline" />
        <PictureChoice
          options={EXPENSE_CATEGORIES.map((option) => ({ value: option.value, icon: CATEGORY_ICONS[option.value], label: t(option.label) }))}
          value={category}
          onChange={(value) => {
            setCategory(value);
            // On to the amount (how it was paid is already Cash), unless it is in.
            if (!amount) goTo("amount");
          }}
          columns={3}
          testID="quick-claim-category"
        />
      </FormSection>

      {/* The whole card is placed: a line inside it would measure from the card's top, not the page's. */}
      <FormSection onLayout={place("payment")} testID="quick-claim-payment-section">
        <Step number={2} icon="wallet-outline" />
        <PictureChoice
          options={PAYMENT_MODES.map((option) => ({ value: option.value, icon: PAYMENT_ICONS[option.value], label: t(option.label) }))}
          value={paymentMode}
          onChange={(value) => {
            setPaymentMode(value);
            if (!amount) goTo("amount");
          }}
          columns={3}
          testID="quick-claim-payment"
        />
      </FormSection>

      <FormSection onLayout={place("amount")} testID="quick-claim-amount-section">
        <Step number={3} icon="calculator-outline">
          <Pressable onPress={() => goTo("payment")} style={styles.paidChip} accessibilityRole="button" accessibilityLabel={paidLabel} testID="quick-claim-paid-chip">
            <Ionicons name={PAYMENT_ICONS[paymentMode]} size={20} color={colors.brandNavy} />
            <Text style={styles.paidChipText}>{paidLabel}</Text>
          </Pressable>
        </Step>
        <NumberPad value={amount} onChange={setAmount} testID="quick-claim-amount" />
      </FormSection>
    </Screen>
  );
}

/** A numbered step at the top of a section — "1 🏷", "2 👛", "3 🧮" — instead of a heading to read. */
function Step({ number, icon, children }) {
  return (
    <View style={styles.step}>
      <View style={styles.stepNumber}>
        <Text style={styles.stepNumberText}>{number}</Text>
      </View>
      <Ionicons name={icon} size={20} color={colors.brandNavy} />
      <View style={styles.stepLine} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  thumb: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.page, borderWidth: 1, borderColor: colors.cardBorder },
  retake: { position: "absolute", right: -4, bottom: -4, backgroundColor: colors.brandNavy, borderRadius: radius.full, padding: 3 },
  step: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.md },
  stepNumber: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.navyTint, alignItems: "center", justifyContent: "center" },
  stepNumberText: { ...typography.caption, color: colors.brandNavy, fontWeight: "700" },
  stepLine: { flex: 1, height: 1, backgroundColor: colors.cardBorder },
  paidChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    minHeight: layout.minTap,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.brandNavy,
    backgroundColor: colors.navyTint,
  },
  paidChipText: { ...typography.small, fontWeight: "600", color: colors.brandNavy },
});

export default QuickClaimScreen;
