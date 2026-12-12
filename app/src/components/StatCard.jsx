import { Pressable, StyleSheet, Text, View } from "react-native";
import { SkeletonBlock } from "./Skeleton";
import { colors, layout, radius, spacing, typography } from "../theme";
import { TONES } from "../theme/tones";
import { t } from "../i18n";

/**
 * A small KPI card like the web dashboard's (2026-12-12, app redesign v2):
 * one number and its label, and an optional short line under it. Plain:
 * white card, navy-black number, no coloured icon. `hintTone` "danger" /
 * "success" colours only the small line (a status, never decoration).
 * While loading the number is a grey bar; on a failure it says "Could not
 * load" rather than a wrong 0. With `onPress` the card opens the screen.
 *
 *   <StatRow>{cards}</StatRow> lays two or three side by side.
 */
function StatCard({ label, value, hint, hintTone = "neutral", isLoading = false, error = null, onPress, testID }) {
  const hintColor = hintTone === "danger" ? TONES.danger.fg : hintTone === "success" ? TONES.success.fg : colors.textSecondary;

  const body = (
    <>
      {isLoading ? (
        <SkeletonBlock width={56} height={24} style={styles.skeleton} />
      ) : error ? (
        <Text style={styles.error} testID={testID ? `${testID}-error` : undefined}>
          {t("Could not load")}
        </Text>
      ) : (
        <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} testID={testID ? `${testID}-value` : undefined}>
          {value}
        </Text>
      )}
      <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.15}>
        {label}
      </Text>
      {!isLoading && !error && hint ? (
        <Text style={[styles.hint, { color: hintColor }]} numberOfLines={1}>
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

export function StatRow({ children, testID }) {
  return (
    <View style={styles.row} testID={testID}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.xl },
  card: {
    flexGrow: 1,
    flexBasis: "30%",
    minWidth: 96,
    minHeight: layout.kpiCard,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
    shadowColor: "#101828",
    shadowOpacity: 0.05,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  pressed: { backgroundColor: colors.pressed },
  value: { ...typography.kpi },
  skeleton: { marginVertical: 4 },
  error: { ...typography.small, color: TONES.danger.fg, minHeight: 32 },
  label: { ...typography.caption, marginTop: 2 },
  hint: { ...typography.caption, marginTop: 2 },
});

export default StatCard;
