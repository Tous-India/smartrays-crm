/**
 * Creates the client's Project, Finance and Service teams with no members
 * (owner, 17 Dec 2026). Writes ONLY to `teams`, and only with --write.
 *
 *   node src/scripts/runDbScriptSafely.js src/scripts/createTeams.mjs --allow-writes \
 *     "Project Team=Head Name" "Finance Team=Head Name" "Service Team=Head Name" [--write]
 *
 * Without --write it only says what it would do. It stops, before writing
 * anything, if a head is missing, unknown or not a Manager/Admin, if a team of
 * that name exists, or if a team would not start empty: a person with no
 * stored team counts as in their manager's team (team/membership.js), so a new
 * team headed by that manager would pick them up.
 */
import mongoose from "mongoose";
import Team from "../modules/team/team.model.js";
import User from "../modules/user/user.model.js";
import { membersFilter, teamsForMembership } from "../modules/team/membership.js";

const TEAMS = ["Project Team", "Finance Team", "Service Team"];
const args = process.argv.slice(2);
const write = args.includes("--write");
const heads = Object.fromEntries(args.filter((arg) => arg.includes("=")).map((arg) => arg.split("=").map((part) => part.trim())));
const same = (text) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");

await mongoose.connect(process.env.DB_URI, { autoIndex: false, autoCreate: false });
const problems = Object.keys(heads).filter((name) => !TEAMS.includes(name)).map((name) => `"${name}" is not one of the approved teams`);
const planned = [];
const existing = await teamsForMembership();

for (const name of TEAMS) {
  if (!heads[name]) {
    problems.push(`${name}: no head given`);
    continue;
  }
  const found = await User.find({ name: same(heads[name]), isActive: true, isInternal: { $ne: true } }).select("name role");
  if (found.length !== 1 || !["manager", "admin"].includes(found[0].role)) {
    problems.push(`${name}: "${heads[name]}" must be exactly one active Manager or Admin (found ${found.map((user) => user.role).join(", ") || "nobody"})`);
    continue;
  }
  if (existing.some((team) => same(name).test(team.name))) {
    problems.push(`${name}: already exists`);
    continue;
  }
  const team = new Team({ name, headManagerId: found[0]._id });
  const members = await User.find(membersFilter(team, [...existing, ...planned, team])).select("name");
  if (members.length) {
    problems.push(`${name}: would not start empty (${members.map((user) => user.name).join(", ")}). Save their team on their user first`);
  }
  planned.push(team);
  console.log(`${name}: head ${found[0].name}, ${members.length} members`);
}

if (problems.length) {
  console.log(`STOPPED, nothing written:\n- ${problems.join("\n- ")}`);
  process.exitCode = 1;
} else if (write) {
  for (const team of planned) {
    await Team.create(team);
  }
  console.log(`Created ${planned.length} teams`);
} else {
  console.log("Dry run: nothing written. Add --write to create them.");
}
await mongoose.disconnect();
