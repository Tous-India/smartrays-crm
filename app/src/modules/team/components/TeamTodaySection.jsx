import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import ListGroup from "../../../components/ListGroup";
import ListRow from "../../../components/ListRow";
import { TEAM_STATUS, formatAgo, teamStatusLabel } from "../team.utils";
import { markT, t } from "../../../i18n";
import { formatClockTime } from "../../attendance/attendance.utils";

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

function TeamTodaySection({ team, onOpenPerson, emptyText }) {
  return (
    <>
      <ListState
        isLoading={team.isLoading}
        error={team.error}
        isEmpty={Boolean(team.data) && team.data.reports.length === 0}
        emptyText={emptyText || t("No one reports to you yet.")}
        onRetry={team.refetch}
        skeleton="team"
        testID="team-today"
      />
      {team.data && !team.error ? (
        <ListGroup>
          {team.data.roster.map((row) => (
            <ListRow
              key={row.person._id}
              icon="person-outline"
              title={row.person.name}
              subtitle={detailLine(row) || t("Nothing recorded today")}
              right={<StatusPill label={teamStatusLabel(row.status)} tone={TONES[row.status]} testID={`team-status-${row.person._id}`} />}
              onPress={() => onOpenPerson(row)}
              testID={`team-row-${row.person._id}`}
            />
          ))}
        </ListGroup>
      ) : null}
    </>
  );
}

export default TeamTodaySection;
