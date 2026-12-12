import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, radius, spacing, typography } from "../theme";
import { TONES } from "../theme/tones";

/**
 * A numbered checklist (2026-12-12, app redesign v2) for the setup screens:
 * each step is a number in a soft circle — a green tick once done — its
 * title, an optional line under it, and optionally something on the right
 * (a small button). One card, steps split by thin lines.
 *
 *   <Checklist steps={[{ key, title, subtitle, done, right, testID }]} />
 */
function Checklist({ steps, testID, style }) {
  const list = (steps || []).filter(Boolean);

  return (
    <View style={[styles.card, style]} testID={testID}>
      {list.map((step, index) => (
        <View key={step.key || index} style={[styles.step, index > 0 && styles.divider]} testID={step.testID}>
          <View style={[styles.number, step.done && styles.numberDone]}>
            {step.done ? (
              <Ionicons name="checkmark" size={16} color={TONES.success.fg} />
            ) : (
              <Text style={styles.numberText}>{index + 1}</Text>
            )}
          </View>
          <View style={styles.text}>
            <Text style={styles.title}>{step.title}</Text>
            {step.subtitle ? <Text style={styles.subtitle}>{step.subtitle}</Text> : null}
          </View>
          {step.right || null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.cardBorder, marginBottom: spacing.lg },
  step: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg, minHeight: 56 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.cardBorder },
  number: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.navyTint, alignItems: "center", justifyContent: "center" },
  numberDone: { backgroundColor: TONES.success.bg, borderWidth: 1, borderColor: TONES.success.border },
  numberText: { ...typography.caption, color: colors.brandNavy, fontWeight: "700" },
  text: { flex: 1 },
  title: { ...typography.bodyStrong },
  subtitle: { ...typography.small, marginTop: 2 },
});

export default Checklist;
