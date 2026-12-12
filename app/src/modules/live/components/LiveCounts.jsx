import { ScrollView, StyleSheet } from "react-native";
import ChoiceChips from "../../../components/ChoiceChips";
import { COUNTED, liveLabel } from "../live.utils";
import { spacing } from "../../../theme";

/**
 * The counts at the top (2026-10-23): Moving · Stationary · At site ·
 * Offline · Location off · Disconnected — tap to show only those people, tap
 * again to show everyone.
 *
 * 2026-12-12 (app redesign v2): neutral filter chips with the count in the
 * words ("Location off · 1"), the chosen one soft navy — no coloured tiles.
 * The status colours stay on the map markers and the people's chips.
 */
function LiveCounts({ counts, meta, filter, onFilter }) {
  const options = COUNTED.map((key) => ({
    value: key,
    label: `${meta[key]?.label ? liveLabel(meta[key].label) : key} · ${counts?.[key] ?? 0}`,
  }));

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} testID="live-counts">
      <ChoiceChips options={options} value={filter} onChange={(key) => onFilter(filter === key ? null : key)} testID="live-count" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: { flexGrow: 0, marginBottom: spacing.xs },
});

export default LiveCounts;
