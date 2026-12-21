import { useCallback, useEffect, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Card from "../../../components/Card";
import Avatar from "../../../components/Avatar";
import { getWhoIsOff } from "../../leave/api/leaveApi";
import { addDays, indiaToday, rangeText, splitWhoIsOff, todayLabel } from "../whoIsOff.utils";
import { colors, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

const KIND = { half: "Half day", short: "Short leave" };

function Person({ person, label, testID }) {
  return (
    <View style={styles.row} testID={testID}>
      {person.photo ? <Image source={{ uri: person.photo }} style={styles.photo} /> : <Avatar name={person.name} size={36} />}
      <View style={styles.who}>
        <Text style={typography.body} numberOfLines={1}>{person.name}</Text>
        {person.designation || person.department ? <Text style={typography.small} numberOfLines={1}>{person.designation || person.department}</Text> : null}
      </View>
      <Text style={[typography.small, styles.label]} testID={`${testID}-label`}>{label}</Text>
    </View>
  );
}

/**
 * "On leave today" on Home (client request, 21 Dec 2026) — everyone sees who
 * is off today and later this week; the same card as the web dashboard.
 * Renders nothing while loading, on an error, or when nobody is off.
 * `refreshKey` changes on pull-to-refresh.
 */
function WhoIsOffCard({ refreshKey = 0 }) {
  const [state, setState] = useState(null);

  const load = useCallback(async () => {
    const today = indiaToday();
    try {
      const response = await getWhoIsOff(today, addDays(today, 6));
      setState({ todayKey: today, ...splitWhoIsOff(response.data?.data?.people || [], today) });
    } catch {
      setState(null);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  if (!state || (!state.today.length && !state.later.length)) return null;

  return (
    <Card testID="who-is-off-card">
      <Text style={typography.label}>{t("On leave today")}</Text>
      {state.today.length ? (
        state.today.map((p) => {
          const label = todayLabel(p, state.todayKey);
          return <Person key={`${p.userId}-${p.from}`} person={p} label={t(label.text, label.params)} testID={`who-is-off-today-${p.userId}`} />;
        })
      ) : (
        <Text style={[typography.subtitle, styles.line]} testID="who-is-off-nobody-today">{t("Everyone is in today.")}</Text>
      )}
      {state.later.length ? (
        <View style={styles.week} testID="who-is-off-week">
          <Text style={typography.caption}>{t("This week")}</Text>
          {state.later.map((p) => (
            <Person
              key={`${p.userId}-${p.from}`}
              person={p}
              label={KIND[p.kind] ? `${rangeText(p)} · ${t(KIND[p.kind])}` : rangeText(p)}
              testID={`who-is-off-week-${p.userId}`}
            />
          ))}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: spacing.sm },
  photo: { width: 36, height: 36, borderRadius: 18 },
  who: { flex: 1, minWidth: 0 },
  label: { color: colors.brandNavy, fontWeight: "600" },
  line: { marginTop: spacing.sm },
  week: { marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.cardBorder },
});

export default WhoIsOffCard;
