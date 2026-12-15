import ApiError from "../../utils/ApiError.js";
import Team from "./team.model.js";
import TeamType from "./teamType.model.js";
import User from "../user/user.model.js";
import { STAFF_ONLY } from "../user/staffOnly.js";
import { ensureValidManagerId, assignManager } from "../user/user.service.js";
import { can } from "../../helpers/permission.helper.js";

const DEFAULT_TEAM_TYPES = ["Sales", "Installation", "Technical"];

/**
 * Admin-managed team type list (§7.30, 2026-07-31) — a structural mirror of
 * `lead.service.js#listLeadSources`' lazy-seed-on-first-read behavior:
 * seeds the three defaults once, the first time this is ever called, rather
 * than a separate seed script. Returns every type (active and inactive) —
 * the frontend's admin management screen needs to see inactive ones too,
 * unlike the Team form's dropdown, which filters to active itself.
 */
export async function listTeamTypes() {
  const existingCount = await TeamType.countDocuments();

  if (existingCount === 0) {
    await TeamType.insertMany(DEFAULT_TEAM_TYPES.map((name) => ({ name })));
  }

  return TeamType.find().sort({ name: 1 });
}

export async function createTeamType({ name }) {
  const existing = await TeamType.findOne({ name });

  if (existing) {
    throw new ApiError(409, "A team type with this name already exists");
  }

  return TeamType.create({ name });
}

export async function updateTeamType(teamTypeId, payload) {
  const teamType = await TeamType.findById(teamTypeId);

  if (!teamType) {
    throw new ApiError(404, "Team type not found");
  }

  ["name", "isActive"].forEach((field) => {
    if (payload[field] !== undefined) {
      teamType[field] = payload[field];
    }
  });

  await teamType.save();

  return teamType;
}

/**
 * Validates `Team.type` against the active team type list — the one place
 * this rule lives, called from both `createTeam` and `updateTeam` below, the
 * same "one shared validator, not duplicated ad hoc" reasoning as
 * `ensureValidManagerId`. A no-op for an empty/undefined type — `type`
 * itself stays optional, matching this field's pre-existing behavior before
 * this validation was added.
 */
export async function ensureValidTeamType(type) {
  if (!type) {
    return;
  }

  // Self-seeding: a team creation is a perfectly valid first-ever caller,
  // not just `GET /team-types` — this way the defaults exist regardless of
  // which entry point happens to run first.
  await listTeamTypes();

  const teamType = await TeamType.findOne({ name: type, isActive: true });

  if (!teamType) {
    throw new ApiError(400, "type must match the name of an existing, active team type");
  }
}

/**
 * Derived member list — see team.model.js's own docblock for why this is
 * never a stored array. `select` mirrors `listUsersForDropdown`'s own
 * low-sensitivity field set (id/name/role), plus `email` since the Team
 * Management screen's member list is an admin-facing roster view, not a
 * bare picker.
 */
export async function getTeamMembers(teamId, requestingUser) {
  const team = await findTeamOrThrow(teamId);
  ensureCanReadTeam(team, requestingUser);

  // §7.39 (2026-08-05) — contact details are OMITTED from the query itself
  // when the team hasn't opted in, not stripped afterwards and not merely
  // hidden by the UI. A field that is never selected cannot be leaked by a
  // later serializer change, a debug log, or a client that ignores the flag.
  const contactFields = team.showContactsToMembers ? " email phone" : "";

  return User.find({ managerId: team.headManagerId, ...STAFF_ONLY })
    .select(`_id name role photo${contactFields}`)
    .sort({ name: 1 });
}

/**
 * The caller's OWN team (§7.39, 2026-08-05) — resolved through their
 * `managerId`, the same managerId-derived membership the Team model already
 * uses, so nothing new is stored.
 *
 * A self endpoint is REQUIRED here rather than reusing `GET /teams`: that is
 * gated on `teams.manage`/`teams.view_team`, and an employee holds neither —
 * `view_team` is scoped to teams you HEAD, which an employee never does. So
 * the employee Team page would 403 without this.
 *
 * Returns the head as a named person alongside the members. `getTeamMembers`
 * lists users whose `managerId` IS the head, so the head is by construction
 * not in that list and has to be resolved separately.
 */
export async function getMyTeam(requestingUser) {
  if (!requestingUser.managerId) {
    return null;
  }

  const team = await Team.findOne({ headManagerId: requestingUser.managerId, isActive: true });

  if (!team) {
    return null;
  }

  const contactFields = team.showContactsToMembers ? " email phone" : "";

  const [head, members] = await Promise.all([
    User.findById(team.headManagerId).select(`_id name role photo${contactFields}`),
    User.find({ managerId: team.headManagerId, ...STAFF_ONLY }).select(`_id name role photo${contactFields}`).sort({ name: 1 }),
  ]);

  return {
    _id: team._id,
    name: team.name,
    type: team.type,
    showContactsToMembers: team.showContactsToMembers,
    head,
    members,
  };
}

/**
 * Toggling `showContactsToMembers` is restricted to the team's OWN head or an
 * admin — it is a disclosure decision about that team's members, so a
 * manager of some other team has no business making it.
 */
export async function setShowContactsToMembers(teamId, showContacts, requestingUser) {
  const team = await findTeamOrThrow(teamId);

  const isTeamHead = String(team.headManagerId) === String(requestingUser._id);

  if (requestingUser.role !== "admin" && !isTeamHead) {
    throw new ApiError(403, "Only this team's head or an admin can change this");
  }

  team.showContactsToMembers = Boolean(showContacts);
  await team.save();

  return team;
}

/**
 * Read scope for the `teams.view_team` tier (2026-08-05) — a caller holding
 * only that grant sees exactly the team(s) they personally head, nothing
 * else. `teams.manage` (admin) is unscoped, and `can()` short-circuits to
 * true for admin regardless, so this never narrows an admin.
 *
 * A 404 rather than a 403 for someone else's team: a manager has no
 * legitimate way to learn that a team id exists at all, so "not found" is
 * both the honest answer from their vantage point and avoids confirming the
 * id is real — the same reasoning `findTeamOrThrow` already applies to an id
 * that genuinely doesn't exist.
 */
function ensureCanReadTeam(team, requestingUser) {
  if (!requestingUser || can(requestingUser, "teams", "manage")) {
    return;
  }

  if (String(team.headManagerId) !== String(requestingUser._id)) {
    throw new ApiError(404, "Team not found");
  }
}

async function findTeamOrThrow(teamId) {
  const team = await Team.findById(teamId);

  if (!team) {
    throw new ApiError(404, "Team not found");
  }

  return team;
}

/**
 * `type`/`isActive` filters (§7.28) — plain equality matches, combined with
 * the existing full-listing query, not a replacement of it.
 */
export async function listTeams(filters = {}, requestingUser) {
  const typeFilter = filters.type ? { type: filters.type } : {};
  const isActiveFilter =
    filters.isActive !== undefined ? { isActive: filters.isActive === "true" || filters.isActive === true } : {};

  // `teams.view_team` (2026-08-05) narrows the list to the team(s) this
  // caller personally heads; `teams.manage`/admin is unscoped. See
  // `ensureCanReadTeam` for the same rule applied to a single team.
  const scopeFilter =
    requestingUser && !can(requestingUser, "teams", "manage") ? { headManagerId: requestingUser._id } : {};

  const teams = await Team.find({ ...typeFilter, ...isActiveFilter, ...scopeFilter }).sort({ name: 1 });

  // One extra query per team for its member count — teams are an
  // infrequently-listed, small admin-facing collection (org structure, not
  // a high-volume list like Leads/Payments), so N+1 here isn't the same
  // concern it would be for a customer-facing table.
  return Promise.all(
    teams.map(async (team) => {
      const memberCount = await User.countDocuments({ managerId: team.headManagerId, ...STAFF_ONLY });
      return { ...team.toObject(), memberCount };
    })
  );
}

/**
 * Every active team, for the Team picker in New / Edit User (2026-12-15).
 * Unlike `listTeams` it is never narrowed to the teams the caller heads:
 * whoever creates users must be able to put one in any team.
 */
export async function listTeamOptions() {
  return Team.find({ isActive: { $ne: false } }).select("_id name type headManagerId").sort({ name: 1 }).lean();
}

export async function getTeamById(teamId, requestingUser) {
  const team = await findTeamOrThrow(teamId);
  ensureCanReadTeam(team, requestingUser);
  const members = await getTeamMembers(teamId, requestingUser);

  return { ...team.toObject(), members };
}

export async function createTeam({ name, type, headManagerId }) {
  await ensureValidManagerId(headManagerId);
  await ensureValidTeamType(type);

  return Team.create({ name, type, headManagerId });
}

export async function updateTeam(teamId, payload) {
  const team = await findTeamOrThrow(teamId);

  if (payload.headManagerId !== undefined) {
    await ensureValidManagerId(payload.headManagerId);
    team.headManagerId = payload.headManagerId;
  }

  if (payload.type !== undefined && payload.type !== team.type) {
    await ensureValidTeamType(payload.type);
  }

  ["name", "type", "isActive"].forEach((field) => {
    if (payload[field] !== undefined) {
      team[field] = payload[field];
    }
  });

  await team.save();

  return team;
}

/**
 * Deleting a Team never touches its members' own `User.managerId` — that
 * relationship lives on the User, not on this Team doc (see team.model.js),
 * so removing the Team simply stops it being listed; its former members'
 * `managerId` still points at the same manager/admin until an admin
 * explicitly reassigns them via `removeMemberFromTeam` or User Management
 * directly.
 */
export async function deleteTeam(teamId) {
  const team = await findTeamOrThrow(teamId);

  await team.deleteOne();
}

/**
 * A user can only ever be a "member" of one team at a time — a natural
 * consequence of `managerId` being a single field, not a rule enforced with
 * extra bookkeeping here: adding someone to Team B by setting their
 * managerId to Team B's headManagerId automatically stops them counting as
 * a member of whichever team Team A's headManagerId used to resolve them
 * under, with no explicit "remove from Team A" step needed.
 */
export async function addMemberToTeam(teamId, userId) {
  const team = await findTeamOrThrow(teamId);

  return assignManager(userId, team.headManagerId);
}

/**
 * Clears the member's managerId entirely (keep-simple, per this task's own
 * instruction) rather than prompting for reassignment — an admin can always
 * set a new manager afterward via this same flow or User Management.
 */
export async function removeMemberFromTeam(teamId, userId) {
  await findTeamOrThrow(teamId);

  return assignManager(userId, null);
}
