import useServerData from "../../../hooks/useServerData";
import useSessionStore from "../../../store/sessionStore";
import { getLiveLocations, getTeamAttendance, listAllLeaves, listAllStaff, listDirectReports, listTeamLeaves } from "../api/teamApi";
import { ROLES } from "../../../constants/roles.constants";
import { getLocationConfig } from "../../tracking/locationApi";
import { monthKey } from "../../attendance/attendance.utils";
import { buildRoster } from "../team.utils";

/**
 * Everything Team Today and the Team Map read, fetched together: the direct
 * reports, this month's team attendance, the team's leave, the live
 * positions, and the server's stale threshold. One request lifecycle
 * (loading / error / refetch) for the whole tab, because the roster is a
 * combination of all of them and a half-loaded roster would be wrong.
 *
 * An admin (review 12 Dec) has no direct reports: their Team is every
 * active member of staff — not admins, not customers — with everyone's
 * leave. A manager's is still their own reports.
 */
const NOT_STAFF = [ROLES.ADMIN, ROLES.CUSTOMER];

function useTeamToday() {
  const managerId = useSessionStore((state) => state.user?._id);
  const isAdmin = useSessionStore((state) => state.user?.role) === ROLES.ADMIN;

  return useServerData(
    async () => {
      const [reports, attendance, leaves, live, config] = await Promise.all([
        isAdmin ? listAllStaff() : listDirectReports(managerId),
        getTeamAttendance(monthKey()),
        isAdmin ? listAllLeaves() : listTeamLeaves(),
        getLiveLocations(),
        getLocationConfig(),
      ]);
      const staleAfterMinutes = Number(config.data.data.staleAfterMinutes) || 10;
      // GET /users includes the caller themselves in a manager's scope; the
      // managerId filter already narrows to the reports, but never list me.
      const people = reports.data.data.filter((person) => String(person._id) !== String(managerId) && !(isAdmin && NOT_STAFF.includes(person.role)));

      return {
        reports: people,
        records: attendance.data.data,
        leaves: leaves.data.data,
        live: live.data.data,
        staleAfterMinutes,
        roster: buildRoster({ reports: people, records: attendance.data.data, leaves: leaves.data.data, live: live.data.data, staleAfterMinutes }),
      };
    },
    { deps: [managerId, isAdmin] }
  );
}

export default useTeamToday;
