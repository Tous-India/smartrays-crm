import { StyleSheet, Text, View } from "react-native";
import { formatDayKey } from "../leave.utils";
import { colors, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * The Part 2 balance lines (2026-12-11), as `GET /leave/balance` sends them:
 * comp-offs available (+ waiting), the day they lapse, and this month's short
 * leaves. Nothing at all from an older server that does not send
 * `compOffAvailable`. Used by the leave screen and the field app's leave.
 * `large` is the field app's bigger type.
 */
function LeaveBalanceExtras({ balance, large = false, style }) {
  if (!balance || balance.compOffAvailable === undefined || balance.compOffAvailable === null) {
    return null;
  }

  const lineStyle = large ? styles.large : [typography.body, styles.strong];

  return (
    <View style={style} testID="leave-balance-part2">
      <Text style={lineStyle} testID="leave-balance-comp-off">
        {balance.compOffPending
          ? t("Comp-offs: {count} available (+{pending} waiting)", { count: balance.compOffAvailable, pending: balance.compOffPending })
          : t("Comp-offs: {count} available", { count: balance.compOffAvailable })}
      </Text>
      {balance.compOffLapsesOn ? (
        <Text style={[typography.small, styles.line, large && styles.largeSmall]} testID="leave-balance-comp-off-lapses">
          {t("Lapses on {date}", { date: formatDayKey(balance.compOffLapsesOn) })}
        </Text>
      ) : null}
      <Text style={[lineStyle, styles.line]} testID="leave-balance-short">
        {t("Short leaves this month: {used} of {limit} used", { used: balance.shortLeavesUsed ?? 0, limit: balance.shortLeaveLimit ?? 2 })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  strong: { fontWeight: "600" },
  line: { marginTop: spacing.xs },
  large: { fontSize: 18, fontWeight: "700", color: colors.textPrimary },
  largeSmall: { fontSize: 15 },
});

export default LeaveBalanceExtras;
