import mongoose from "mongoose";
import ApiError from "../../utils/ApiError.js";
import Team from "./team.model.js";

/**
 * Which team a person is in — the ONE answer, used by the user list, the user
 * page, the Edit form and the Teams page (client, 17 Dec 2026).
 *
 * `User.teamId` is the team. It used to be worked out from the reporting
 * manager alone, so a person whose manager does not head the chosen team
 * showed no team at all. Records from before it was stored have no `teamId`
 * key and still count as in their manager's team; nothing rewrites them until
 * an admin saves their team. `null` means "no team", chosen on purpose.
 */

/** Active teams first, then the oldest: a manager heading two teams always resolves to the same one. */
export async function teamsForMembership() {
  const teams = await Team.find().select("name type headManagerId isActive createdAt").sort({ createdAt: 1, _id: 1 }).lean();
  return [...teams.filter((team) => team.isActive !== false), ...teams.filter((team) => team.isActive === false)];
}

function firstTeamHeadedBy(managerId, teams) {
  return (managerId && teams.find((team) => String(team.headManagerId) === String(managerId))) || null;
}

/** The person's team from `teams` (see `teamsForMembership`), or null. */
export function teamOf(user, teams) {
  if (user.teamId === undefined) {
    return firstTeamHeadedBy(user.managerId, teams);
  }
  return teams.find((team) => String(team._id) === String(user.teamId)) || null;
}

/** The Mongo filter for a team's members — the same rule as `teamOf`. */
export function membersFilter(team, teams) {
  const isManagersTeam = String(firstTeamHeadedBy(team.headManagerId, teams)?._id) === String(team._id);
  const stored = { teamId: team._id };
  return isManagersTeam ? { $or: [stored, { teamId: { $exists: false }, managerId: team.headManagerId }] } : stored;
}

/** A user as sent to a client, with the team they are really in. */
export function withTeam(user, teams) {
  const plain = typeof user.toJSON === "function" ? user.toJSON() : { ...user };
  const team = teamOf(user, teams);
  return { ...plain, teamId: team ? String(team._id) : null, teamName: team?.name ?? null };
}

/** Refuses a team that does not exist, naming the field so the form can show it. */
export async function ensureValidTeamId(teamId) {
  if (!teamId) {
    return;
  }
  if (!mongoose.isValidObjectId(teamId) || !(await Team.exists({ _id: teamId }))) {
    throw new ApiError(400, "Team does not match an existing team", [{ field: "teamId" }]);
  }
}
