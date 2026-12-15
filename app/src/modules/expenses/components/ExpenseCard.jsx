import { useState } from "react";
import { Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import { categoryName, claimStatus, formatAmount, paymentModeName } from "../expenses.utils";
import { t } from "../../../i18n";
import { formatDate } from "../../../utils/date.utils";
import { colors, radius, spacing, typography } from "../../../theme";

/**
 * One claim (2026-12-07): amount, status, what for, when, and the receipt —
 * a small picture that opens full width on a tap, so a manager can read it
 * before deciding. `showName` for the team list; `children` are the actions.
 */
function ExpenseCard({ expense, showName = false, children, testID }) {
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const status = claimStatus(expense);
  const link = [expense.customerId?.companyName, expense.projectId?.name].filter(Boolean).join(" · ");

  return (
    <Card testID={testID}>
      <View style={styles.header}>
        <Text style={typography.heading}>{formatAmount(expense.amount)}</Text>
        <StatusPill label={status.label} tone={status.tone} />
      </View>
      {showName ? <Text style={typography.bodyStrong}>{expense.employeeId?.name}</Text> : null}
      <Text style={typography.body}>
        {categoryName(expense.category, expense.categoryLabel)}
        {expense.paidTo ? ` · ${expense.paidTo}` : ""}
      </Text>
      <Text style={typography.small}>
        {formatDate(expense.date)} · {paymentModeName(expense.paymentMode, expense.paymentModeLabel)}
        {link ? ` · ${link}` : ""}
      </Text>
      {expense.notes ? <Text style={[typography.small, styles.line]}>{expense.notes}</Text> : null}
      {expense.status === "rejected" && expense.rejectionReason ? (
        <Text style={[typography.small, styles.line, styles.danger]}>{t("Why: {reason}", { reason: expense.rejectionReason })}</Text>
      ) : null}
      {expense.receiptUrl ? (
        <Pressable
          onPress={() => setIsReceiptOpen((open) => !open)}
          accessibilityRole="imagebutton"
          accessibilityLabel={isReceiptOpen ? t("Make the receipt small") : t("Open the receipt")}
          testID={testID ? `${testID}-receipt` : undefined}
        >
          <Image source={{ uri: expense.receiptUrl }} style={isReceiptOpen ? styles.receiptOpen : styles.receipt} resizeMode="contain" />
        </Pressable>
      ) : null}
      {expense.receiptPdfUrl ? (
        <Pressable onPress={() => Linking.openURL(expense.receiptPdfUrl)} accessibilityRole="link" testID={testID ? `${testID}-receipt-pdf` : undefined}>
          <Text style={[typography.bodyStrong, styles.line, styles.link]}>{t("Open the receipt (PDF)")}</Text>
        </Pressable>
      ) : null}
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm, marginBottom: spacing.xs },
  line: { marginTop: spacing.xs },
  danger: { color: colors.danger },
  link: { color: colors.action },
  receipt: { width: 72, height: 96, marginTop: spacing.sm, borderRadius: radius.sm, backgroundColor: colors.page },
  receiptOpen: { width: "100%", aspectRatio: 3 / 4, marginTop: spacing.sm, borderRadius: radius.sm, backgroundColor: colors.page },
});

export default ExpenseCard;
