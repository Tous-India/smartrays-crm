import { Pressable, StyleSheet, Text, View } from "react-native";
import Card from "../../../components/Card";
import ListState from "../../../components/ListState";
import PrimaryButton from "../../../components/PrimaryButton";
import { FILTER_GROUPS, GROUP_LABELS } from "../live.utils";
import { t } from "../../../i18n";
import { colors, radius, spacing, typography } from "../../../theme";
import { TONES } from "../../../theme/tones";

/**
 * Today at a glance (2026-10-23) — on Home for managers and admins: on
 * shift, need attention, not checked in, checked out, on leave. Each count
 * opens the Team tab's Live list filtered to those people; the button opens
 * the live map with everyone. Counted from GET /location/live-status (the
 * server's statuses; an admin's answer is everyone).
 */
const ORDER = ["on_shift", "attention", "not_checked_in", "checked_out", "on_leave"];
// The CRM's colours for each group (2026-12-10): on shift is "in motion",
// a problem is danger, leave is accent, the rest neutral.
const GROUP_TONES = { on_shift: "info", attention: "danger", not_checked_in: "neutral", checked_out: "neutral", on_leave: "accent" };

export function glanceCounts(people) {
  const counts = Object.fromEntries(ORDER.map((key) => [key, 0]));
  people.forEach((person) => {
    ORDER.forEach((key) => {
      const statuses = FILTER_GROUPS[key] ?? [key];
      if (statuses.includes(person.status)) counts[key] += 1;
    });
  });
  return counts;
}

function TodayGlanceCard({ live, onOpen }) {
  if (live.isLoading || live.error || !live.data) {
    return (
      <Card testID="glance-card">
        <Text style={typography.label}>{t("Today at a glance")}</Text>
        <ListState isLoading={live.isLoading} error={live.error} onRetry={live.refetch} testID="glance" />
      </Card>
    );
  }

  const counts = glanceCounts(live.data.people);

  return (
    <Card testID="glance-card">
      <Text style={typography.label}>{t("Today at a glance")}</Text>
      <View style={styles.grid}>
        {ORDER.map((key) => {
          // A problem count of 0 is nothing to worry about: shown quiet.
          const tone = TONES[key === "attention" && counts[key] === 0 ? "neutral" : GROUP_TONES[key]];
          return (
            <Pressable
              key={key}
              onPress={() => onOpen(key)}
              accessibilityRole="button"
              accessibilityLabel={`${t(GROUP_LABELS[key])}: ${counts[key]}`}
              style={[styles.tile, { backgroundColor: tone.bg, borderColor: tone.border }]}
              testID={`glance-${key}`}
            >
              <Text style={[styles.count, { color: tone.fg }]}>{counts[key]}</Text>
              <Text style={[typography.small, styles.tileLabel, { color: tone.fg }]}>{t(GROUP_LABELS[key])}</Text>
            </Pressable>
          );
        })}
      </View>
      <PrimaryButton title={t("Open live map")} icon="map" onPress={() => onOpen(null)} style={styles.button} testID="glance-open-map" />
    </Card>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.md },
  tile: {
    flexGrow: 1,
    flexBasis: "30%",
    minHeight: 72,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    justifyContent: "center",
  },
  count: { fontSize: 24, fontWeight: "700", color: colors.textPrimary },
  tileLabel: { fontWeight: "600" },
  button: { marginTop: spacing.md },
});

export default TodayGlanceCard;
