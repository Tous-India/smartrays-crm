import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { SkeletonBlock } from "./Skeleton";
import { colors, layout, radius, spacing, typography } from "../theme";
import { TONES } from "../theme/tones";
import { t } from "../i18n";

/**
 * A KPI tile, the app's copy of the web dashboard's KpiCard (2026-12-11,
 * redesign B1): a small tone icon, the label, one big number, and a short
 * line under it (`hint`, red when `hintTone` is "danger"). With `onPress`
 * the whole card opens the related screen. While loading the number is a
 * grey bar; on a failure it says "Could not load" instead of a wrong 0.
 */
function KpiCard({ icon, tone = "info", label, value, hint, hintTone = "neutral", isLoading = false, error = null, onPress, testID }) {
  const palette = TONES[tone] || TONES.info;
  const hintColor = hintTone === "danger" ? TONES.danger.fg : hintTone === "success" ? TONES.success.fg : colors.textSecondary;

  const body = (
    <>
      <View style={styles.top}>
        <View style={[styles.icon, { backgroundColor: palette.bg, borderColor: palette.border }]}>
          <Ionicons name={icon} size={20} color={palette.fg} />
        </View>
        <Text style={styles.label} numberOfLines={2}>
          {label}
        </Text>
      </View>
      {isLoading ? (
        <SkeletonBlock width={72} height={26} style={styles.skeleton} />
      ) : error ? (
        <Text style={styles.error} testID={testID ? `${testID}-error` : undefined}>
          {t("Could not load")}
        </Text>
      ) : (
        <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} testID={testID ? `${testID}-value` : undefined}>
          {value}
        </Text>
      )}
      {!isLoading && !error && hint ? (
        <Text style={[styles.hint, { color: hintColor }]} numberOfLines={2}>
          {hint}
        </Text>
      ) : null}
    </>
  );

  if (!onPress) {
    return (
      <View style={styles.card} testID={testID}>
        {body}
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${isLoading || error ? "" : value}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      testID={testID}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    flexBasis: "45%",
    minHeight: layout.kpiCard,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
    shadowColor: "#101828",
    shadowOpacity: 0.06,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  pressed: { opacity: 0.85 },
  top: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  icon: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  label: { ...typography.small, flex: 1, fontWeight: "600" },
  value: { ...typography.kpi, marginTop: spacing.sm },
  skeleton: { marginTop: spacing.sm },
  error: { ...typography.small, color: TONES.danger.fg, marginTop: spacing.sm },
  hint: { ...typography.caption, marginTop: 2 },
});

export default KpiCard;
