import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import TeamMap from "../../team/components/TeamMap";
import ListState from "../../../components/ListState";
import PrimaryButton from "../../../components/PrimaryButton";
import StatusPill from "../../../components/StatusPill";
import TextField from "../../../components/TextField";
import BottomSheet from "../../../components/BottomSheet";
import LiveCounts from "./LiveCounts";
import LivePersonRow from "./LivePersonRow";
import { GROUP_LABELS, detailLine, liveLabel, matchesFilter } from "../live.utils";
import { t } from "../../../i18n";
import { formatTime } from "../../../utils/date.utils";
import { colors, spacing, typography } from "../../../theme";

/**
 * Everyone live (2026-10-23) — the main purpose of the app: the counts at the
 * top (tap to filter), everyone with a position on one map in their status's
 * colour, the list with problems first, and a tapped person's details.
 *
 * Restyled 2026-12-10 (app redesign phase A): the CRM's status colours, a
 * name search, person cards, and the tapped person's details in a bottom
 * sheet — status since when, battery, last update, "Open their day".
 *
 * `live` is GET /location/live-status through useServerData; for an admin it
 * is everyone, for a manager their team (the server decides).
 */
const ON_MAP = ["moving", "stationary", "at_site", "offline", "location_off", "disconnected"];

export function markersFromLive(people, meta) {
  return people
    .filter((person) => person.coords && ON_MAP.includes(person.status))
    .map((person) => ({
      id: String(person.employeeId),
      name: person.name,
      coords: person.coords,
      capturedAt: person.lastPingAt,
      color: meta[person.status]?.color,
      stale: person.status === "offline" || person.status === "disconnected",
    }));
}

function matchesName(person, query) {
  const wanted = query.trim().toLowerCase();
  return !wanted || String(person.name || "").toLowerCase().includes(wanted);
}

function TeamLiveSection({ live, meta, onOpenPerson, initialFilter = null }) {
  const [filter, setFilter] = useState(initialFilter);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(null);

  if (live.isLoading || live.error || !live.data) {
    return <ListState isLoading={live.isLoading} error={live.error} onRetry={live.refetch} testID="team-live" />;
  }

  const people = live.data.people;
  const shown = people.filter((person) => matchesFilter(person, filter) && matchesName(person, query));
  const markers = markersFromLive(shown, meta);
  const selected = people.find((person) => String(person.employeeId) === selectedId) ?? null;
  const selectedStatus = selected ? meta[selected.status] ?? { label: selected.status, tone: "neutral" } : null;

  return (
    <View testID="team-live">
      <LiveCounts counts={live.data.counts} meta={meta} filter={filter} onFilter={setFilter} />
      <TeamMap markers={markers} selectedId={selectedId} onSelect={(marker) => setSelectedId(marker.id)} style={styles.map} />

      <TextField
        value={query}
        onChangeText={setQuery}
        placeholder={t("Search by name")}
        accessibilityLabel={t("Search by name")}
        containerStyle={styles.search}
        testID="team-live-search"
      />

      <Text style={[typography.label, styles.section]}>{filter ? liveLabel(meta[filter]?.label ?? GROUP_LABELS[filter]) : t("Everyone — problems first")}</Text>
      {shown.length === 0 ? (
        <Text style={[typography.subtitle, styles.empty]} testID="team-live-empty">
          {filter || query ? t("Nobody in this state right now.") : t("No one on the team yet.")}
        </Text>
      ) : (
        shown.map((person) => (
          <LivePersonRow key={String(person.employeeId)} person={person} meta={meta} onPress={() => setSelectedId(String(person.employeeId))} />
        ))
      )}

      <BottomSheet
        visible={Boolean(selected)}
        title={selected?.name ?? ""}
        onClose={() => setSelectedId(null)}
        testID="team-live-selected"
        footer={
          selected ? (
            <PrimaryButton
              title={t("Open their day")}
              icon="time-outline"
              onPress={() => {
                const person = selected;
                setSelectedId(null);
                onOpenPerson(person);
              }}
              testID="team-live-open-day"
            />
          ) : null
        }
      >
        {selected ? (
          <View style={styles.details}>
            <StatusPill
              label={`${liveLabel(selectedStatus.label)}${selected.since ? ` · ${t("since {time}", { time: formatTime(selected.since) })}` : ""}`}
              tone={selectedStatus.tone}
            />
            {detailLine(selected) ? <Text style={typography.body}>{detailLine(selected)}</Text> : null}
            {typeof selected.battery === "number" ? (
              <Text style={[typography.body, selected.batteryLow && styles.warn]}>
                {t("Battery {battery} %", { battery: selected.battery })}
                {selected.charging ? ` ${t("(charging)")}` : ""}
              </Text>
            ) : null}
            {selected.lastPingAt ? <Text style={typography.small}>{t("Last update {time}", { time: formatTime(selected.lastPingAt) })}</Text> : null}
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  map: { minHeight: 300, marginTop: spacing.md },
  search: { marginTop: spacing.md },
  details: { gap: spacing.sm },
  warn: { color: "#b54708", fontWeight: "700" },
  section: { marginTop: spacing.lg, marginBottom: spacing.sm },
  empty: { textAlign: "center", marginVertical: spacing.lg, color: colors.textSecondary },
});

export default TeamLiveSection;
