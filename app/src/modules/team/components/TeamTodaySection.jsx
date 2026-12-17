import { StyleSheet, Text, View } from "react-native";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import { TEAM_STATUS, formatAgo, teamStatusLabel } from "../team.utils";
import { markT, t } from "../../../i18n";
import { formatClockTime } from "../../attendance/attendance.utils";
import { colors, spacing, typography } from "../../../theme";

/**
 * Team Today (app-plan.md §2): one row per direct report — silent first,
 * then checked in, checked out, on leave, not checked in — with the
 * check-in time and how long since the last position. Tap a row for the
 * person's day.
 */
const TONES = {
  [TEAM_STATUS.SILENT]: "danger",
  [TEAM_STATUS.CHECKED_IN]: "success",
  [TEAM_STATUS.CHECKED_OUT]: "neutral",
  [TEAM_STATUS.ON_LEAVE]: "warning",
  [TEAM_STATUS.NOT_CHECKED_IN]: "neutral",
};

const LEAVE_WORDS = { paid: markT("paid leave"), unpaid: markT("unpaid leave") };

function detailLine(row) {
  const parts = [];

  if (row.record?.checkIn?.time) {
    parts.push(t("In {time}", { time: formatClockTime(row.record.checkIn.time) }));
  }

  if (row.record?.checkOut?.time) {
    parts.push(t("Out {time}", { time: formatClockTime(row.record.checkOut.time) }));
  }

  if (row.status === TEAM_STATUS.SILENT) {
    parts.push(row.lastSeenAt ? t("last position {ago} ago", { ago: formatAgo(row.lastSeenAt) }) : t("no position yet"));
  } else if (row.status === TEAM_STATUS.CHECKED_IN && row.lastSeenAt) {
    parts.push(t("position {ago} ago", { ago: formatAgo(row.lastSeenAt) }));
  }

  if (row.status === TEAM_STATUS.ON_LEAVE && row.leave) {
    parts.push(LEAVE_WORDS[row.leave.type] ? t(LEAVE_WORDS[row.leave.type]) : `${row.leave.type} leave`);
  }

  return parts.join(" · ");
}

function TeamTodaySection({ team, onOpenPerson }) {
  return (
    <>
      <ListState
        isLoading={team.isLoading}
        error={team.error}
        isEmpty={Boolean(team.data) && team.data.reports.length === 0}
        emptyText={t("No one reports to you yet.")}
        onRetry={team.refetch}
        skeleton="team"
        testID="team-today"
      />
      {team.data && !team.error
        ? team.data.roster.map((row) => (
            <Card key={row.person._id} onPress={() => onOpenPerson(row)} testID={`team-row-${row.person._id}`}>
              <View style={styles.rowHeader}>
                <Text style={[typography.body, styles.name]}>{row.person.name}</Text>
                <StatusPill label={teamStatusLabel(row.status)} tone={TONES[row.status]} testID={`team-status-${row.person._id}`} />
              </View>
              <Text style={[typography.small, styles.line]}>{detailLine(row) || t("Nothing recorded today")}</Text>
            </Card>
          ))
        : null}
    </>
  );
}

const styles = StyleSheet.create({
  rowHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  name: { fontWeight: "600", color: colors.textPrimary, flex: 1 },
  line: { marginTop: spacing.xs },
});

export default TeamTodaySection;
