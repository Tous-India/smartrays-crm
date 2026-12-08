import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import FieldHeader from "../components/FieldHeader";
import PictureChoice from "../components/PictureChoice";
import NumberPad from "../components/NumberPad";
import TickButton from "../components/TickButton";
import useRevealNext from "../useRevealNext";
import TapCamera from "../components/TapCamera";
import useIsOnline from "../../../hooks/useIsOnline";
import { submitClaim } from "../../expenses/api/expenseApi";
import { EXPENSE_CATEGORIES, PAYMENT_MODES } from "../../expenses/expenses.utils";
import { FIXES, confirmDone, showProblem } from "../../../feedback/feedback";
import { messageFromError } from "../../../utils/apiError.utils";
import { toDateKey } from "../../../utils/date.utils";
import { t } from "../../../i18n";
import { colors, spacing } from "../../../theme";

/**
 * An expense claim without typing (2026-12-08, tap-only app):
 *   the camera opens → one tap photographs the bill → tap what it was for →
 *   tap how it was paid → the amount on the big number pad → the green tick.
 * The date is today. "How it was paid" is one more tap than the brief
 * asked for because the server requires it (cash / UPI / card / bank);
 * nothing is guessed for the person. Who was paid and the notes are
 * optional on the server and left out here; the web form still has them.
 */
const CATEGORY_ICONS = {
  fuel_travel: "car",
  material: "cube",
  labour: "hammer",
  tools: "construct",
  office: "business",
  salary_advance: "wallet",
  other: "ellipsis-horizontal-circle",
};
const PAYMENT_ICONS = { cash: "cash", upi: "phone-portrait", card: "card", bank_transfer: "swap-horizontal", other: "ellipsis-horizontal-circle" };

function QuickClaimScreen({ navigation }) {
  const isOnline = useIsOnline();
  const [receipt, setReceipt] = useState(null);
  const [category, setCategory] = useState(null);
  const [paymentMode, setPaymentMode] = useState(null);
  const [amount, setAmount] = useState("");
  const [isSending, setIsSending] = useState(false);
  const { scrollRef, place, goTo } = useRevealNext();

  if (!receipt) {
    return (
      <TapCamera
        facing="back"
        title={t("Photo of the bill")}
        icon="receipt"
        onPhoto={async (photo) => setReceipt(photo)}
        onClose={() => navigation.goBack()}
        testID="quick-claim-camera"
      />
    );
  }

  async function send() {
    setIsSending(true);
    try {
      await submitClaim({ date: toDateKey(new Date()), amount, category, paymentMode, receiptUri: receipt.uri });
      navigation.goBack();
      confirmDone(t("Claim sent"), { spoken: t("Your expense claim has been sent"), afterLeaving: true });
    } catch (error) {
      setIsSending(false);
      showProblem({ message: messageFromError(error), fix: error.response ? FIXES.ok() : FIXES.retry(send) });
    }
  }

  return (
    <Screen scrollRef={scrollRef} testID="quick-claim-screen">
      <FieldHeader
        icon="receipt"
        title={t("Expense")}
        color="#6a1b9a"
        onBack={() => navigation.goBack()}
        right={
          <Pressable onPress={() => setReceipt(null)} accessibilityRole="button" accessibilityLabel={t("Take again")} testID="quick-claim-retake">
            <Image source={{ uri: receipt.uri }} style={styles.thumb} />
            <View style={styles.retake}>
              <Ionicons name="camera-reverse" size={18} color={colors.textOnBrand} />
            </View>
          </Pressable>
        }
      />

      <Step number={1} icon="pricetag" />
      <PictureChoice
        options={EXPENSE_CATEGORIES.map((option) => ({ value: option.value, icon: CATEGORY_ICONS[option.value], label: t(option.label) }))}
        value={category}
        onChange={(value) => {
          setCategory(value);
          // On to the next picture, unless it was already chosen.
          if (!paymentMode) goTo("payment");
        }}
        columns={3}
        color="#6a1b9a"
        testID="quick-claim-category"
      />

      <Step number={2} icon="wallet" onLayout={place("payment")} />
      <PictureChoice
        options={PAYMENT_MODES.map((option) => ({ value: option.value, icon: PAYMENT_ICONS[option.value], label: t(option.label) }))}
        value={paymentMode}
        onChange={(value) => {
          setPaymentMode(value);
          if (!amount) goTo("amount");
        }}
        columns={3}
        color="#6a1b9a"
        testID="quick-claim-payment"
      />

      <Step number={3} icon="calculator" onLayout={place("amount")} />
      <NumberPad value={amount} onChange={setAmount} testID="quick-claim-amount" />

      <TickButton
        label={t("Send")}
        onPress={send}
        busy={isSending}
        disabled={!category || !paymentMode || !amount || !isOnline}
        testID="quick-claim-send"
      />
    </Screen>
  );
}

/** A numbered picture between sections — "1 🏷", "2 👛", "3 🧮" — instead of a heading to read. */
function Step({ number, icon, onLayout }) {
  return (
    <View style={styles.step} onLayout={onLayout}>
      <View style={styles.stepNumber}>
        <Text style={styles.stepNumberText}>{number}</Text>
      </View>
      <Ionicons name={icon} size={30} color="#6a1b9a" />
      <View style={styles.stepLine} />
    </View>
  );
}

const styles = StyleSheet.create({
  thumb: { width: 56, height: 56, borderRadius: 10, backgroundColor: colors.brandPanelAlt },
  retake: { position: "absolute", right: -4, bottom: -4, backgroundColor: colors.brandNavy, borderRadius: 12, padding: 3 },
  step: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.xl, marginBottom: spacing.md },
  stepNumber: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#6a1b9a", alignItems: "center", justifyContent: "center" },
  stepNumberText: { fontSize: 20, fontWeight: "800", color: colors.textOnBrand },
  stepLine: { flex: 1, height: 2, backgroundColor: colors.inputBorder },
});

export default QuickClaimScreen;
