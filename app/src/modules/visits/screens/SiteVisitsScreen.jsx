import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import TextField from "../../../components/TextField";
import DayBar from "../../../components/DayBar";
import AssignVisitButton from "../components/AssignVisitButton";
import { CallIconButton } from "../../sales/components/ContactButtons";
import useServerData from "../../../hooks/useServerData";
import { listVisitsForDay } from "../api/visitApi";
import { NEW_LEAD_TAG, VISIT_STATUS_TONE, isLeadVisit, visitStatusLabel, visitTargetName, visitTargetPhone } from "../visits.utils";
import { todayKey } from "../../live/live.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { formatTime } from "../../../utils/date.utils";
import { colors, radius, spacing, typography } from "../../../theme";
import { TONES } from "../../../theme/tones";
import { t } from "../../../i18n";

// Problems first, then the ones in progress, then done.
const STATUS_ORDER = ["not_at_site", "left_early", "at_site", "not_started", "verified"];

/**
 * Site visits for a day (2026-12-10, app redesign phase C), for whoever
 * sends people out: each visit with its proof status in the web's colours —
 * Not at site and Left early in red first. Tap a count to see only those;
 * search by person or customer; step through the days.
 */
function SiteVisitsScreen({ navigation }) {
  const today = todayKey();
  const [day, setDay] = useState(today);
  const [status, setStatus] = useState(null);
  const [query, setQuery] = useState("");

  const visits = useServerData(async () => (await listVisitsForDay(day)).data.data, { initialData: [], deps: [day] });
  const all = visits.data || [];
  const counts = Object.fromEntries(STATUS_ORDER.map((key) => [key, all.filter((visit) => visit.status === key).length]));
  const needle = query.trim().toLowerCase();
  const rows = all
    .filter((visit) => !status || visit.status === status)
    .filter((visit) => !needle || [visit.assignee?.name, visitTargetName(visit), visit.purpose].some((text) => String(text || "").toLowerCase().includes(needle)))
    .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status));

  const changeDay = (key) => {
    setStatus(null);
    setDay(key);
  };

  return (
    <Screen onRefresh={visits.refetch} refreshing={visits.isRefreshing} testID="site-visits-screen">
      <ScreenHeader title={t("Site visits")} subtitle={t("Proved by the phone's location")} onBack={() => navigation.goBack()} />
      <DayBar dayKey={day} todayKey={today} onChange={changeDay} testID="visits-day" />
      {/* 2026-12-11 (app parity B2): assign a visit, as on the web page. */}
      <AssignVisitButton navigation={navigation} testID="visits-assign" />

      {all.length ? (
        <View style={styles.counts}>
          {STATUS_ORDER.filter((key) => counts[key] > 0).map((key) => {
            const tone = TONES[VISIT_STATUS_TONE[key]] || TONES.neutral;
            const selected = status === key;
            return (
              <Pressable
                key={key}
                onPress={() => setStatus(selected ? null : key)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${visitStatusLabel(key)}: ${counts[key]}`}
                style={[styles.count, { backgroundColor: tone.bg, borderColor: selected ? tone.fg : tone.border }, selected && styles.countSelected]}
                testID={`visits-count-${key}`}
              >
                <Text style={[typography.title, { color: tone.fg }]}>{counts[key]}</Text>
                <Text style={[typography.small, styles.countLabel, { color: tone.fg }]} numberOfLines={1}>
                  {visitStatusLabel(key)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {all.length > 3 ? (
        <TextField value={query} onChangeText={setQuery} placeholder={t("Search person or customer")} accessibilityLabel={t("Search visits")} testID="visits-search" />
      ) : null}

      <ListState
        isLoading={visits.isLoading}
        error={visits.error}
        onRetry={visits.refetch}
        isEmpty={rows.length === 0}
        emptyText={all.length ? t("None match.") : t("No site visits on this day.")}
        skeleton="service"
        testID="visits-list"
      />

      {rows.map((visit) => (
        <VisitRow key={visit._id} visit={visit} onPress={() => navigation.navigate(SCREENS.SITE_VISIT_DETAIL, { visitId: visit._id })} />
      ))}
    </Screen>
  );
}

function VisitRow({ visit, onPress }) {
  const line = [
    visit.assignee?.name,
    visit.arrival?.at ? t("arrived {time}", { time: formatTime(visit.arrival.at) }) : null,
    visit.minutesOnSite !== null && visit.minutesOnSite !== undefined ? t("{minutes} min on site", { minutes: visit.minutesOnSite }) : null,
    visit.photoCount ? t("{count} photos", { count: visit.photoCount }) : null,
  ].filter(Boolean);

  return (
    <Card onPress={onPress} testID={`visit-row-${visit._id}`}>
      <View style={styles.row}>
        <View style={styles.text}>
          <Text style={[typography.body, styles.name]} numberOfLines={1}>
            {visitTargetName(visit) || t("Customer")}
          </Text>
          <Text style={[typography.small, styles.sub]} numberOfLines={2}>
            {line.join(" · ")}
          </Text>
          <View style={styles.pills}>
            <StatusPill label={visitStatusLabel(visit.status)} tone={VISIT_STATUS_TONE[visit.status]} testID={`visit-status-${visit._id}`} />
            {isLeadVisit(visit) ? <StatusPill label={t(NEW_LEAD_TAG)} tone="info" testID={`visit-lead-${visit._id}`} /> : null}
          </View>
        </View>
        <CallIconButton phone={visitTargetPhone(visit)} testID={`visit-call-${visit._id}`} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  counts: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.md },
  count: { flexGrow: 1, flexBasis: "30%", minHeight: 64, borderRadius: radius.lg, borderWidth: 1, padding: spacing.sm, justifyContent: "center" },
  countSelected: { borderWidth: 2 },
  countLabel: { fontWeight: "600" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  text: { flex: 1 },
  name: { fontWeight: "700" },
  sub: { marginTop: 2, color: colors.textSecondary },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.sm },
});

export default SiteVisitsScreen;
