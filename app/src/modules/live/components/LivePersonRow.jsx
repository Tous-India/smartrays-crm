import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Card from "../../../components/Card";
import Avatar from "../../../components/Avatar";
import StatusPill from "../../../components/StatusPill";
import { detailLine, liveLabel } from "../live.utils";
import { t } from "../../../i18n";
import { colors, spacing, typography } from "../../../theme";

/**
 * One person in the live list (restyled 2026-12-10; 2026-12-12 app redesign
 * v2): their initials in the soft navy circle every avatar uses, name, the
 * status as the CRM's chip, what it means, a battery warning — one card to
 * tap for the details. The status colour is on the chip only.
 */
function LivePersonRow({ person, meta, onPress }) {
  const status = meta[person.status] ?? { label: person.status, tone: "neutral" };
  const detail = detailLine(person);
  return (
    <Card onPress={onPress} style={styles.card} testID={`live-row-${person.employeeId}`}>
      <View style={styles.row}>
        <Avatar name={person.name} />
        <View style={styles.body}>
          <Text style={styles.name} numberOfLines={1}>
            {person.name}
          </Text>
          <StatusPill label={liveLabel(status.label)} tone={status.tone} style={styles.pill} />
          {detail ? <Text style={styles.detail}>{detail}</Text> : null}
          {person.batteryLow ? (
            <StatusPill
              label={t("Battery low · {battery} %", { battery: person.battery })}
              tone="warning"
              style={styles.pill}
              testID={`live-battery-low-${person.employeeId}`}
            />
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: spacing.md, marginBottom: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  body: { flex: 1, gap: spacing.xs },
  name: { ...typography.bodyStrong },
  pill: { marginTop: 2 },
  detail: { ...typography.small },
});

export default LivePersonRow;
