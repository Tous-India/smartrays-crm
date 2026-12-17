/**
 * The team a person is in, from the teams list — or null (client, 17 Dec 2026:
 * the user page, Edit, Attendance and Leave must all name the same team).
 * The server sends `teamId` with every user; it is missing only from a record
 * that did not come from there, which falls back to the manager's team.
 */
export function teamOf(user, teams) {
  if (!user) return null;
  if (user.teamId !== undefined) {
    return teams.find((team) => String(team._id) === String(user.teamId)) ?? null;
  }
  return (user.managerId && teams.find((team) => String(team.headManagerId) === String(user.managerId))) || null;
}

export default teamOf;
