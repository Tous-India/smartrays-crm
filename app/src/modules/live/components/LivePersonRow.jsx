import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import { detailLine, liveLabel } from "../live.utils";
import { TONES } from "../../../theme/tones";
import { t } from "../../../i18n";
import { colors, spacing, typography } from "../../../theme";

export function initials(name) {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

/**
 * One person in the live list (restyled 2026-12-10): their initials in their
 * status's colour, name, the status as the CRM's tag, what it means, a
 * battery warning — one big card to tap for the details.
 */
function LivePersonRow({ person, meta, onPress }) {
  const status = meta[person.status] ?? { label: person.status, tone: "neutral" };
  const tone = TONES[status.tone] || TONES.neutral;
  const detail = detailLine(person);
  return (
    <Card onPress={onPress} style={styles.card} testID={`live-row-${person.employeeId}`}>
      <View style={styles.row}>
        <View style={[styles.avatar, { backgroundColor: tone.bg, borderColor: tone.solid }]}>
          <Text style={[styles.initials, { color: tone.fg }]}>{initials(person.name)}</Text>
        </View>
        <View style={styles.body}>
          <Text style={[typography.body, styles.name]} numberOfLines={1}>
            {person.name}
          </Text>
          <StatusPill label={liveLabel(status.label)} tone={status.tone} style={styles.pill} />
          {detail ? <Text style={[typography.small, styles.detail]}>{detail}</Text> : null}
          {person.batteryLow ? (
            <StatusPill
              label={t("Battery low · {battery} %", { battery: person.battery })}
              tone="warning"
              icon="battery-dead"
              style={styles.pill}
              testID={`live-battery-low-${person.employeeId}`}
            />
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={22} color={colors.textSecondary} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: spacing.md },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  avatar: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  initials: { fontSize: 17, fontWeight: "700" },
  body: { flex: 1, gap: 4 },
  name: { fontWeight: "700", fontSize: 17 },
  pill: { marginTop: 2 },
  detail: { color: colors.textLabel },
});

export default LivePersonRow;
