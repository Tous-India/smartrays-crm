import { StyleSheet, Text, View } from "react-native";
import { roleLabel } from "../../../constants/roles.constants";
import { colors, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";
import { formatShortDate } from "../../../utils/date.utils";

/** "Good morning" before 12, "Good afternoon" until 5 pm, then "Good evening". */
export function greetingFor(date, name) {
  const hour = date.getHours();
  if (hour < 12) return t("Good morning, {name}", { name });
  if (hour < 17) return t("Good afternoon, {name}", { name });
  return t("Good evening, {name}", { name });
}

/** "employee" → "Employee" (the role reads on its own line here, not mid-sentence). */
function capitalize(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
}

/** The first word of a person's name: "Deepak Yadav" → "Deepak". */
export function firstName(name) {
  return String(name || "").trim().split(/\s+/)[0] || "";
}

/**
 * The top of Home (2026-12-12, app redesign v2, owner's spec), under the
 * logo header: "Good afternoon, <first name>" in navy (20sp), and today's
 * date with the person's role under it (12sp, grey).
 */
function HomeGreeting({ user, now = new Date(), testID = "home-greeting" }) {
  return (
    <View style={styles.wrap} testID={testID}>
      <Text style={styles.name} numberOfLines={1}>
        {greetingFor(now, firstName(user?.name))}
      </Text>
      <Text style={styles.meta} numberOfLines={1}>
        {formatShortDate(now.toISOString())} · {capitalize(roleLabel(user?.role))}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  name: { ...typography.title, color: colors.brandNavy },
  meta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
});

export default HomeGreeting;
