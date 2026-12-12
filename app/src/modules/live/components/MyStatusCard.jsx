import { Linking, StyleSheet, Text, View } from "react-native";
import Card from "../../../components/Card";
import Button from "../../../components/Button";
import { FIX_TEXT, detailLine, liveLabel } from "../live.utils";
import { t } from "../../../i18n";
import { colors, spacing, typography } from "../../../theme";
import { TONES } from "../../../theme/tones";

/**
 * "What the office sees" (2026-10-23): the employee's own live status, as
 * their manager sees it, and — when something is wrong — what to do with a
 * fix-it button: turn location on, check the internet, charge the phone.
 * `status` is GET /location/my-status. Hidden when not on a shift.
 */
const ACTIONS = {
  turn_on_location: () => Linking.sendIntent("android.settings.LOCATION_SOURCE_SETTINGS").catch(() => Linking.openSettings()),
  check_internet: () => Linking.sendIntent("android.settings.WIFI_SETTINGS").catch(() => Linking.openSettings()),
};

function MyStatusCard({ status, meta, onCheckTracking }) {
  if (!status || ["not_checked_in", "checked_out", "on_leave"].includes(status.status)) return null;
  const shown = meta[status.status] ?? { label: status.status, color: colors.textSecondary };
  const fix = status.fix ? FIX_TEXT[status.fix] : null;
  const runFix = status.fix === "open_app" ? onCheckTracking : ACTIONS[status.fix];

  return (
    <Card testID="my-status-card">
      <Text style={typography.heading}>{t("What the office sees")}</Text>
      <View style={styles.row}>
        <View style={[styles.dot, { backgroundColor: shown.color }]} />
        <Text style={styles.status} testID="my-status">
          {liveLabel(shown.label)}
        </Text>
      </View>
      {detailLine(status) ? <Text style={typography.small}>{detailLine(status)}</Text> : null}
      {typeof status.battery === "number" ? (
        <Text style={[typography.small, status.batteryLow && styles.warn]}>{t("Battery {battery} %", { battery: status.battery })}</Text>
      ) : null}
      {fix ? (
        <>
          <Text style={styles.fix} testID="my-status-fix-text">
            {fix.message}
          </Text>
          {fix.action && runFix ? <Button title={t(fix.action)} icon={fix.icon} onPress={runFix} style={styles.button} testID="my-status-fix" /> : null}
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  status: { ...typography.bodyStrong },
  warn: { color: TONES.warning.fg, fontWeight: "600" },
  fix: { ...typography.small, marginTop: spacing.md, color: colors.danger, fontWeight: "500" },
  button: { marginTop: spacing.md },
});

export default MyStatusCard;
