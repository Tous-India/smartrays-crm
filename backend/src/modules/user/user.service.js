import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import crypto from "crypto";
import ApiError from "../../utils/ApiError.js";
import { can } from "../../helpers/permission.helper.js";
import { getTemplatePermissionsForRole } from "../permission/permission.service.js";
import { resolveCustomerIdByEmailDomain } from "../customer/customer.service.js";
import User from "./user.model.js";
import { STAFF_ONLY } from "./staffOnly.js";
import Team from "../team/team.model.js";
import { ensureValidTeamId, membersFilter, teamOf, teamsForMembership } from "../team/membership.js";
import Lead, { LEAD_NOT_DELETED } from "../lead/lead.model.js";
import DeletedUserAuditLog from "./deletedUserAuditLog.model.js";
import Attendance from "../attendance/attendance.model.js";
import { revokeAllRefreshTokens } from "../auth/mobileSession.service.js";
import { ensureValidDepartment } from "../orgOption/orgOption.service.js";
import { recordAudit, diffFields, snapshot, userLabel } from "../audit/audit.service.js";

function auditUser(user, action, actor, changes) {
  return recordAudit({ actor, action, entityType: "user", entityId: user._id, entityLabel: userLabel(user), changes });
}

// Leads in either of these statuses are historically closed — they don't
// need reassignment before their owner can be deactivated, only leads still
// actually open do. Shared by both `getDeactivationImpact` and
// `setUserActiveStatus` below so the two can never disagree on what counts.
const CLOSED_LEAD_STATUSES = ["won", "lost"];

const SALT_ROUNDS = 10;

/**
 * The HR fields of the user form (§7.48). ONE list for create and edit: create
 * used to name its fields by hand and left all of these out, so what the admin
 * typed was lost without an error (client, 17 Dec 2026).
 */
export const HR_PROFILE_FIELDS = [
  "dateOfBirth",
  "joiningDate",
  "address",
  "emergencyContactName",
  "emergencyContactPhone",
  "baseSalary",
];

function normaliseEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

/** Digits only, last 10 — so "+91 98765-43210" and "9876543210" are the same number. */
function phoneKey(phone) {
  return typeof phone === "string" || typeof phone === "number" ? String(phone).replace(/\D/g, "").slice(-10) : "";
}

/**
 * A stored phone is free text ("98765 43210", "+91-9876543210"), so it is
 * matched by its digits: the key's digits in order, any non-digits between,
 * at the END of the value (last 10 digits). A key shorter than 10 digits must
 * be the whole number.
 */
function phoneKeyPattern(key) {
  const digits = key.split("").join("\\D*");
  return new RegExp(`${key.length < 10 ? "^\\D*" : ""}${digits}\\D*$`);
}

/**
 * Owner, 2026-12-12: "New User with an email that already exists does
 * nothing." The 409 now names who has the email or phone — active or not —
 * so the form can say so under the field and offer to open that person.
 * `errors[0]` carries ONLY `{ field, existingUser: { _id, name, isActive } }`:
 * nothing else of the other person's record leaves the server.
 *
 * Phone has no unique index (and gets none — existing data may already hold
 * duplicates); this is only a lookup before saving. `excludeUserId` is the
 * user being edited, who may of course keep their own email and phone.
 */
async function ensureEmailAndPhoneAreFree({ email, phone, excludeUserId = null }) {
  const notSelf = excludeUserId ? { _id: { $ne: excludeUserId } } : {};

  const emailValue = normaliseEmail(email);
  if (emailValue) {
    await ensureEmailNotHeldByDeletedUser(emailValue, excludeUserId);

    const owner = await User.findOne({ ...notSelf, email: emailValue }).select("name isActive");
    if (owner) {
      throw duplicateUserError("email", owner);
    }
  }

  const key = phoneKey(phone);
  if (key) {
    const owner = await User.findOne({ ...notSelf, phone: phoneKeyPattern(key) }).select("name isActive");
    if (owner) {
      throw duplicateUserError("phone", owner);
    }
  }
}

/**
 * Soft delete (14 Dec 2026): a deleted user keeps their email — the unique
 * index still covers them, and the soft-delete plugin hides them from the
 * ordinary lookups. Without this check, re-using a deleted user's email would
 * pass the 409 check above and then fail on the index as a bare 500. A 400
 * that says what to do instead: restore that person (POST /users/:id/restore).
 * Phone is not checked: it has no unique index, and a deleted person's old
 * number may legitimately be reissued.
 */
async function ensureEmailNotHeldByDeletedUser(emailValue, excludeUserId = null) {
  const notSelf = excludeUserId ? { _id: { $ne: excludeUserId } } : {};
  const deletedOwner = await User.findOne({ ...notSelf, email: emailValue, isDeleted: true }).select("name");

  if (deletedOwner) {
    throw new ApiError(
      400,
      `This email belongs to a deleted user (${deletedOwner.name}). Restore that user from Deleted users instead of creating a new one.`,
      [{ code: "EMAIL_HELD_BY_DELETED_USER", field: "email", deletedUserId: String(deletedOwner._id) }]
    );
  }
}

function duplicateUserError(field, owner) {
  const what = field === "email" ? "email" : "phone number";
  const status = owner.isActive ? "" : " (inactive)";
  return new ApiError(409, `This ${what} already belongs to ${owner.name}${status}.`, [
    {
      code: "DUPLICATE_USER",
      field,
      existingUser: { _id: String(owner._id), name: owner.name, isActive: Boolean(owner.isActive) },
    },
  ]);
}

/**
 * Creates a new user account — the one place this logic lives. Called from
 * the admin-gated POST /auth/register route (auth.controller.js); there is no
 * separate copy of this logic in the auth module. Permissions are always
 * seeded from the role's CURRENT template (§7.12), never from a caller-
 * supplied value. `customerId` is only meaningful for `role: "customer"` —
 * normally set automatically via self-signup (`createCustomerSelfSignupUser`
 * below), this admin-facing path just lets an admin set/fix it manually too.
 */
export async function createUser({
  name,
  email,
  phone,
  password,
  role,
  managerId,
  teamId,
  customerId,
  department,
  workType,
  designation,
  profile = {},
  isInternal = false,
  mustChangePassword = false,
}) {
  await ensureEmailAndPhoneAreFree({ email, phone });

  // The Reporting Manager on the New User form (owner, 2026-12-14) — same
  // rule as editing: a manager or an admin.
  if (managerId) {
    await ensureValidManagerId(managerId);
  }

  await ensureValidTeamId(teamId);
  await ensureValidDepartment(department);

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const permissions = await getTemplatePermissionsForRole(role);

  const user = await User.create({
    name,
    email,
    phone,
    passwordHash,
    role,
    managerId: managerId || null,
    // Left out → the manager's team (membership.js); null → no team.
    ...(teamId !== undefined ? { teamId: teamId || null } : {}),
    customerId: customerId || null,
    permissions,
    ...Object.fromEntries(HR_PROFILE_FIELDS.filter((field) => profile[field] !== undefined).map((field) => [field, profile[field]])),
    // Optional (2026-12-11): omitted → no department yet, FIELD work.
    ...(department !== undefined ? { department: department || null } : {}),
    ...(workType ? { workType } : {}),
    // Job title (2026-12-14) — optional, empty until the admin picks one.
    ...(typeof designation === "string" ? { designation: designation.trim() } : {}),
    // A support login, not staff (2026-12-15) — scripts only; the register
    // route never passes it.
    ...(isInternal === true ? { isInternal: true } : {}),
    // An admin typed this password: the person sets their own at first sign-in.
    ...(mustChangePassword === true ? { mustChangePassword: true, mustChangePasswordSince: new Date() } : {}),
  });

  return user;
}

/**
 * Customer Portal self-signup (§7.8) — the ONLY way a `role: "customer"`
 * account normally gets created (as opposed to every other role, which is
 * always admin-created via `createUser` above). Verified by an email-domain
 * match against an existing `Customer`/`Contact` record
 * (customer.service.js#resolveCustomerIdByEmailDomain) rather than an admin
 * grant — anyone whose email domain matches a known client company can
 * create their own portal account. Rejected (400, matching this codebase's
 * existing validation-error convention — no endpoint here uses 422) with a
 * clear message when no match is found, rather than creating an unlinked
 * `customer` account with a null `customerId` that could never see anything.
 */
export async function createCustomerSelfSignupUser({ name, email, password }) {
  await ensureEmailNotHeldByDeletedUser(normaliseEmail(email));

  const existingUser = await User.findOne({ email });

  if (existingUser) {
    throw new ApiError(409, "A user with this email already exists");
  }

  const customerId = await resolveCustomerIdByEmailDomain(email);

  if (!customerId) {
    throw new ApiError(
      400,
      "We could not find your company from this email. Please contact the Smartrays office."
    );
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const permissions = await getTemplatePermissionsForRole("customer");

  const user = await User.create({
    name,
    email,
    passwordHash,
    role: "customer",
    customerId,
    permissions,
  });

  return user;
}

/**
 * A manager can only ever be someone with role "manager" or "admin" —
 * enforced both here (create) and in updateUser/assignManager. Exported so
 * team.service.js can enforce the exact same rule for a Team's
 * `headManagerId` rather than a second copy of this check.
 */
export async function ensureValidManagerId(managerId, { forUserId = null } = {}) {
  // Audit, 2026-12-14: a manager set as their own reporting manager could
  // approve their own leave and see themselves as their own team.
  if (forUserId && String(managerId) === String(forUserId)) {
    throw new ApiError(400, "A person cannot be their own reporting manager", [{ field: "managerId" }]);
  }

  const manager = await User.findById(managerId);

  if (!manager) {
    throw new ApiError(400, "managerId does not match an existing user", [{ field: "managerId" }]);
  }

  if (manager.isInternal) {
    throw new ApiError(400, "This account cannot be a reporting manager", [{ field: "managerId" }]);
  }

  if (manager.role !== "manager" && manager.role !== "admin") {
    throw new ApiError(400, "managerId must belong to a user with role manager or admin", [{ field: "managerId" }]);
  }
}

/**
 * Resolves which users the requesting user is allowed to see, the same
 * union-of-held-grants approach as location.service.js#resolveVisibleEmployeeIds:
 * view_all → everyone; view_team → direct reports (+ self); neither → depends
 * on the caller. There is no plain "view" tier in the permission registry
 * (unlike location) — but every caller can always see at least themselves.
 *
 * `fallbackToSelf` controls what happens with no view_team/view_all grant:
 * - listUsers passes `true` — a roster listing with no grant still returns a
 *   1-item list containing just the caller, mirroring GET /auth/me's
 *   unconditional self-visibility rather than erroring on an otherwise
 *   ordinary "list my stuff" request.
 * - getUserById passes `false` (the default) — looking up a *specific other*
 *   person's id with no grant at all is a 403, not silently narrowed to self;
 *   getUserById already short-circuits the caller's own id before this is
 *   ever called, so this branch only fires for someone else's id.
 */
async function resolveVisibleUserFilter(requestingUser, { fallbackToSelf = false } = {}) {
  if (can(requestingUser, "users", "view_all")) {
    return {};
  }

  if (can(requestingUser, "users", "view_team")) {
    const teamMembers = await User.find({ managerId: requestingUser._id }).select("_id");
    const visibleIds = teamMembers.map((member) => member._id);
    visibleIds.push(requestingUser._id);
    return { _id: { $in: visibleIds } };
  }

  if (fallbackToSelf) {
    return { _id: requestingUser._id };
  }

  throw new ApiError(403, "You do not have permission to view users");
}

/**
 * Full roster listing with optional filters. `scope=team` (or any manager
 * without view_all) naturally resolves to "my direct reports" via the same
 * managerId scoping used everywhere else (§11.9) — no separate team concept.
 * No route-level permission gate (see user.routes.js) — a caller with no
 * users.* grant still gets a valid, if minimal, list back (see
 * resolveVisibleUserFilter's fallbackToSelf above).
 */
export async function listUsers(filters, requestingUser) {
  const scopeFilter = await resolveVisibleUserFilter(requestingUser, { fallbackToSelf: true });
  const roleFilter = filters.role ? { role: filters.role } : {};
  const isActiveFilter =
    filters.isActive !== undefined ? { isActive: filters.isActive === "true" || filters.isActive === true } : {};
  const managerIdFilter = filters.managerId ? { managerId: filters.managerId } : {};
  // The real Department (2026-12-14), as on the user form — a plain string
  // match, so a value nobody has simply matches no one.
  const departmentFilter = typeof filters.department === "string" && filters.department ? { department: filters.department } : {};

  // `teamId` (§7.28): the same members the Teams page shows. A
  // nonexistent teamId matches nothing rather than throwing, the same
  // forgiving-filter convention `status`/`role` filters elsewhere already
  // follow.
  let teamFilter = {};
  if (filters.teamId) {
    const teams = await teamsForMembership();
    const team = teams.find((candidate) => String(candidate._id) === String(filters.teamId));
    teamFilter = team ? membersFilter(team, teams) : { _id: null };
  }

  // Support logins are left out (2026-12-15) unless an admin asks, as the
  // Users page does — that is where one is deactivated.
  const showInternal = requestingUser.role === "admin" && String(filters.includeInternal) === "true";
  const staffFilter = showInternal ? {} : STAFF_ONLY;

  const combinedFilter = {
    $and: [scopeFilter, roleFilter, isActiveFilter, managerIdFilter, teamFilter, departmentFilter, staffFilter],
  };

  return User.find(combinedFilter).sort({ name: 1 });
}

/**
 * A user can always fetch their own record, regardless of any users.* grant
 * (matching GET /auth/me's unconditional self-access). Anyone else is scoped
 * by resolveVisibleUserFilter — 403 with no grant at all, 404 if the target
 * simply isn't in scope (matching the Leads/Location precedent for not
 * leaking whether an out-of-scope record exists).
 */
export async function getUserById(targetId, requestingUser) {
  // `baseSalary` is `select: false`, so nothing returned it and the admin edit
  // form rendered an EMPTY box for a user who has a real salary (§7.55,
  // 2026-08-12). Saving happened not to wipe it — AntD omits untouched fields
  // from the payload — but that is a property of the payload shape, not a
  // guarantee: anything that later submits full form state would zero a real
  // salary with no error.
  //
  // Selected HERE and only here, and only for an admin or an accountant (who
  // runs payroll). `select: false` stays
  // on the model: removing it would leak salary into every list, every
  // dropdown and every user payload in the app, which is the whole reason it
  // is there. This is the single-user fetch the edit form uses, nothing else.
  const seesSalary = requestingUser.role === "admin" || requestingUser.role === "accountant";

  if (String(targetId) === String(requestingUser._id)) {
    // The self branch normally short-circuits to the already-loaded document,
    // which also lacks baseSalary — an admin editing their OWN record would
    // hit the same blank box, so re-read it for them.
    return seesSalary ? User.findById(targetId).select("+baseSalary") : requestingUser;
  }

  const scopeFilter = await resolveVisibleUserFilter(requestingUser);

  // $and, not a plain spread: scopeFilter can itself be keyed on `_id`
  // (the view_team branch is `{ _id: { $in: [...] } }`), and a spread would
  // silently let that key clobber the explicit `_id: targetId` constraint —
  // unlike Leads' ownership filter, which scopes by a separate `ownerId`
  // field and never collides with `_id` this way.
  const query = User.findOne({ $and: [{ _id: targetId }, scopeFilter] });

  if (seesSalary) {
    query.select("+baseSalary");
  }

  const user = await query;

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  return user;
}

/**
 * Lightweight picker list for other modules' "assign to" dropdowns (Leads
 * owner, Customer project manager, etc.) — id/name/role only, active users
 * only. Deliberately not gated by users.* — this is low-sensitivity reference
 * data needed broadly, the same reasoning as GET /lead-sources (§7.1).
 */
export async function listUsersForDropdown() {
  // `department` and `designation` (2026-12-14): the Teams page counts people
  // per department, and pickers can show a job title. Neither is sensitive —
  // both already show on the attendance roster.
  return User.find({ isActive: true, ...STAFF_ONLY }).select("_id name role department designation").sort({ name: 1 });
}

// Exported so user.validation.js can enforce the same restriction at the
// validation layer too — a deliberate duplication (defense in depth), not an
// accidental one; see the comment there. `baseSalary` (added 2026-07-13,
// §7.7 Payroll) is treated the same as role/managerId/isActive — admin-only,
// not self-editable, for the obvious reason that letting anyone set their
// own salary would defeat the entire point of the field. `customerId`
// (§7.8, Customer Portal) is admin-only for the same reason a customer
// portal user relinking themselves to a different company would be a
// security hole, not a convenience — it's normally set once, automatically,
// at self-signup (createCustomerSelfSignupUser), never edited by the user.
// `designation` is here rather than in SELF_EDITABLE_FIELDS (§7.4g,
// 2026-08-09): a job title is an HR attribute that shows up on the
// payroll-adjacent today's roster, so people should not be able to retitle
// themselves.
export const PRIVILEGED_FIELDS = [
  "role",
  "managerId",
  "teamId",
  "isActive",
  "customerId",
  "designation",
  // §7.48 — HR profile fields. Admin-only for the same reason as baseSalary:
  // a joining date and an emergency contact are HR records about a person, not
  // preferences that person sets. Being in this list is what makes
  // `PATCH /users/me` reject them (403) rather than silently accepting.
  ...HR_PROFILE_FIELDS,
  // Owner, 2026-12-11 — set by the admin on the user form; they decide the
  // attendance rules applied to this person (office fence, field photo).
  "department",
  "workType",
];
const SELF_EDITABLE_FIELDS = ["name", "email", "phone"];

/**
 * A user may always update their own name/email/phone. role/managerId/
 * isActive are admin-only, even on your own record — those aren't part of
 * the "edit your own basic info" carve-out. This is an ownership check, not
 * a can() permission tier (the same reasoning as Leads' ownerId scoping),
 * which is why it's resolved here in the service rather than via a route
 * middleware that can't express "self OR admin."
 */
export async function updateUser(targetId, payload, requestingUser) {
  const isSelf = String(targetId) === String(requestingUser._id);
  const isAdmin = requestingUser.role === "admin";

  if (!isSelf && !isAdmin) {
    throw new ApiError(403, "You do not have permission to update this user");
  }

  const attemptedPrivilegedField = PRIVILEGED_FIELDS.find((field) => payload[field] !== undefined);

  if (attemptedPrivilegedField && !isAdmin) {
    throw new ApiError(403, `Only an admin can update "${attemptedPrivilegedField}"`);
  }

  const user = await User.findById(targetId);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  if (isAdmin && payload.managerId) {
    await ensureValidManagerId(payload.managerId, { forUserId: targetId });
  }

  if (isAdmin && payload.teamId) {
    await ensureValidTeamId(payload.teamId);
  }

  // A built-in or an admin-added department (2026-12-14). Only a CHANGED one
  // is checked, so re-saving a record whose department is unchanged always works.
  if (isAdmin && payload.department !== undefined && payload.department !== user.department) {
    await ensureValidDepartment(payload.department);
  }

  // Only a CHANGED email/phone is checked: the form sends every field, and an
  // older record may already share a phone with someone — re-saving it
  // unchanged must keep working.
  const emailChanged = payload.email !== undefined && normaliseEmail(payload.email) !== normaliseEmail(user.email);
  const phoneChanged = payload.phone !== undefined && phoneKey(payload.phone) !== phoneKey(user.phone);
  if (emailChanged || phoneChanged) {
    await ensureEmailAndPhoneAreFree({
      email: emailChanged ? payload.email : undefined,
      phone: phoneChanged ? payload.phone : undefined,
      excludeUserId: user._id,
    });
  }

  const editableFields = isAdmin ? [...SELF_EDITABLE_FIELDS, ...PRIVILEGED_FIELDS] : SELF_EDITABLE_FIELDS;
  const before = snapshot(user);

  // Owner, 2026-12-12: a real role change brings the new role's CURRENT
  // template, so nobody keeps the screens of a role they no longer have. The
  // admin can customise again afterwards. Same role, or no role sent: the
  // person's permissions are not touched.
  if (isAdmin && payload.role !== undefined && payload.role !== user.role) {
    user.permissions = await getTemplatePermissionsForRole(payload.role);
    user.markModified("permissions");
  }

  editableFields.forEach((field) => {
    if (payload[field] !== undefined) {
      user[field] = payload[field];
    }
  });

  await user.save();

  await auditUser(user, "updated", requestingUser, diffFields(before, snapshot(user), [...editableFields, "permissions"]));

  return user;
}

/**
 * What needs reassigning before `targetId` can be deactivated (§7.31,
 * 2026-07-31) — `GET /users/:id/deactivation-impact`. Two independent
 * things can block a clean deactivation: leading one or more active Teams,
 * and owning one or more still-open Leads (`CLOSED_LEAD_STATUSES` excluded
 * — a won/lost lead is historically closed, nobody needs to "take over" it).
 * `memberCount` per team mirrors `team.service.js#listTeams`'s own derived
 * count exactly, so this never disagrees with what the Teams screen itself
 * would show.
 */
export async function getDeactivationImpact(targetId) {
  const user = await User.findById(targetId);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const teams = await teamsForMembership();
  const ledTeams = teams.filter((team) => team.isActive && String(team.headManagerId) === String(targetId));
  const teamsLed = await Promise.all(
    ledTeams.map(async (team) => ({
      _id: team._id,
      name: team.name,
      memberCount: await User.countDocuments({ ...membersFilter(team, teams), ...STAFF_ONLY }),
    }))
  );

  const ownedLeadsCount = await Lead.countDocuments({
    ownerId: targetId,
    status: { $nin: CLOSED_LEAD_STATUSES },
    // A deleted lead needs no new owner (14 Dec 2026 soft delete).
    ...LEAD_NOT_DELETED,
  });

  return { teamsLed, ownedLeadsCount };
}

/**
 * Deactivating (not reactivating — that's always safe, no guard below) a
 * user who currently leads one or more active Teams or owns one or more
 * still-open Leads no longer hard-blocks the way it used to (§7.28) — a
 * deliberate reversal (§7.31, 2026-07-31): instead of forcing the admin to
 * go reassign things elsewhere first, this same call can carry
 * `reassignments.reassignTeamsTo` (`{ teamId: newHeadUserId, ... }`, one
 * entry per led team) and `reassignments.reassignLeadsTo` (a single userId
 * every still-open lead's `ownerId` moves to), and does the reassignment
 * itself before deactivating.
 *
 * With nothing to reassign (no led teams, no open leads), this behaves
 * exactly as before — no reassignment info needed, straight to deactivated.
 *
 * When something DOES need reassigning: every led team must have an entry
 * in `reassignTeamsTo`, and if there's at least one open lead,
 * `reassignLeadsTo` must be supplied — anything missing is rejected (400)
 * naming exactly what's still unresolved, the same clear-error-naming-
 * specifics principle the old hard-block guard used. Only once everything
 * required is present is each new head validated (`ensureValidManagerId`)
 * and the new lead owner confirmed to exist — ALL validation happens before
 * ANY write, so an invalid id can never leave a half-applied reassignment.
 *
 * Order of writes once validated: team-head reassignment, then lead-owner
 * reassignment, then the deactivation itself — chosen so a failure partway
 * through (an infrastructure error, not a validation one, since validation
 * already happened) never leaves the user deactivated without their
 * teams/leads actually having been reassigned first. **Not wrapped in a
 * Mongo transaction** — checked first: this app's dev/test database
 * (`mongodb-memory-server`, standalone, no replica set — see
 * `tests/helpers/testDb.js`) does not support multi-document transactions
 * at all, only the production Atlas cluster does, so wrapping this in
 * `session.withTransaction()` would break the entire test suite for this
 * feature while working fine in production — an inconsistency worse than
 * the (small, validated-before-write) risk this ordered-writes approach
 * accepts instead.
 */
export async function setUserActiveStatus(targetId, isActive, reassignments = {}, actor = null) {
  const user = await User.findById(targetId);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  if (!isActive) {
    const { reassignTeamsTo = {}, reassignLeadsTo } = reassignments;

    const ledTeams = await Team.find({ headManagerId: targetId, isActive: true }).select("name");
    const ownedLeadsCount = await Lead.countDocuments({
      ownerId: targetId,
      status: { $nin: CLOSED_LEAD_STATUSES },
      ...LEAD_NOT_DELETED,
    });

    const unresolvedTeams = ledTeams.filter((team) => !reassignTeamsTo[String(team._id)]);
    const needsLeadReassignment = ownedLeadsCount > 0 && !reassignLeadsTo;

    if (unresolvedTeams.length > 0 || needsLeadReassignment) {
      const parts = [];

      if (unresolvedTeams.length > 0) {
        parts.push(
          `leads the following team(s) needing a new head: ${unresolvedTeams.map((team) => team.name).join(", ")}`
        );
      }

      if (needsLeadReassignment) {
        parts.push(`owns ${ownedLeadsCount} active lead(s) needing a new owner`);
      }

      throw new ApiError(
        400,
        `Cannot deactivate: this person ${parts.join("; and ")}. Provide reassignment info to continue.`
      );
    }

    // Everything required is present — validate it's all actually valid
    // before writing anything.
    for (const team of ledTeams) {
      await ensureValidManagerId(reassignTeamsTo[String(team._id)]);
    }

    let newLeadOwner = null;

    if (ownedLeadsCount > 0) {
      newLeadOwner = await User.findById(reassignLeadsTo);

      if (!newLeadOwner) {
        throw new ApiError(400, "reassignLeadsTo does not match an existing user");
      }
    }

    // Validated — now apply, in the order described above.
    for (const team of ledTeams) {
      await keepMembersOnHeadChange(team._id);
      await Team.updateOne({ _id: team._id }, { headManagerId: reassignTeamsTo[String(team._id)] });
    }

    if (newLeadOwner) {
      await Lead.updateMany(
        { ownerId: targetId, status: { $nin: CLOSED_LEAD_STATUSES }, ...LEAD_NOT_DELETED },
        { ownerId: newLeadOwner._id }
      );
    }
  }

  const wasActive = user.isActive;
  user.isActive = isActive;
  await user.save();

  if (actor) {
    await auditUser(user, "updated", actor, diffFields({ isActive: wasActive }, { isActive }, ["isActive"]));
  }

  // A deactivated account's mobile sessions end with it (mobile-backend-
  // plan.md §1.3c). Reactivation does not bring them back — signing in again
  // does. A no-op for a user who has never signed in on the app.
  if (!isActive) {
    await revokeAllRefreshTokens(user._id);
    // A deactivated account can never check out again (2026-12-11): close any
    // open shift at the last moment the phone was heard from, so it does not
    // stay "checked in" for ever.
    await closeOpenShiftOnDeactivation(user._id);
  }

  return user;
}

/** Closes a deactivated person's still-open shift, with a note saying why. */
export async function closeOpenShiftOnDeactivation(employeeId, now = new Date()) {
  const open = await Attendance.findOne({ employeeId, "checkIn.time": { $ne: null }, "checkOut.time": null });

  if (!open) {
    return null;
  }

  const checkInMs = new Date(open.checkIn.time).getTime();
  const lastHeard = open.lastHeartbeatAt ? new Date(open.lastHeartbeatAt).getTime() : now.getTime();
  // The schema refuses a check-out at or before the check-in.
  open.checkOut = { time: new Date(Math.max(lastHeard, checkInMs + 60 * 1000)), coords: undefined, photoUrl: null };
  open.adjustmentReason = "Shift closed automatically: the account was deactivated while checked in.";
  await open.save();

  return open;
}

/**
 * Guarded delete — SOFT since 14 Dec 2026. Until then this permanently
 * removed the User document (§7.28, 2026-07-30) and the snapshot in
 * `DeletedUserAuditLog` was the only trace left. After the 10 Dec production
 * incident (every lead bulk-deleted through the web UI, unrecoverable), a
 * user delete keeps the document too: `isDeleted`, `deletedAt`, `deletedBy`,
 * plus `isActive: false`. The soft-delete plugin (user.model.js) then hides
 * the user from every query, so sign-in, `/auth/me`, mobile refresh, every
 * list and every picker behave exactly as they did after a hard delete — but
 * an admin can list deleted users and restore one (`restoreUser`).
 *
 * The web flow is unchanged — same button, same reason prompt, same guards,
 * in this exact order:
 *   1. Reject outright if the user is still `isActive: true` — delete is only
 *      ever a step AFTER deactivation, never a shortcut around it.
 *   2. Reject if the user is currently a Team's `headManagerId` (defence in
 *      depth: the deactivate guard should already make this unreachable).
 *   3. Require a non-empty `reason`.
 * Then the full snapshot still goes to `DeletedUserAuditLog` (action
 * "deleted"), the user is marked deleted, and every refresh token they hold is
 * revoked — deactivation already does that, but a token minted in between
 * (or by an older build) must not outlive the account.
 *
 * Still no cascade or fix-up of this user's id elsewhere (Lead.ownerId,
 * Attendance, Payment.collectedBy, …): those records keep the id, and every
 * reader already resolves a user it cannot find to "—" / "[Deleted User]".
 */
export async function softDeleteUser(targetId, reason, requestingUser) {
  const user = await User.findById(targetId);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  if (user.isActive) {
    throw new ApiError(400, "Cannot delete an active user — deactivate this user first");
  }

  const ledTeams = await Team.find({ headManagerId: targetId, isActive: true }).select("name");

  if (ledTeams.length > 0) {
    const teamNames = ledTeams.map((team) => team.name).join(", ");
    throw new ApiError(
      400,
      `Cannot delete: this person leads the following team(s): ${teamNames}. Reassign the team's head first.`
    );
  }

  if (!reason || !reason.trim()) {
    throw new ApiError(400, "A reason is required to delete a user");
  }

  await DeletedUserAuditLog.create({
    deletedUserId: user._id,
    action: "deleted",
    deletedBy: requestingUser._id,
    reason: reason.trim(),
    snapshot: user.toObject(),
  });

  user.isDeleted = true;
  user.deletedAt = new Date();
  user.deletedBy = requestingUser._id;
  user.isActive = false;
  await user.save();

  await revokeAllRefreshTokens(user._id);

  await auditUser(user, "deleted", requestingUser);
}

/** `GET /users/deleted` — admin only (route). Most recently deleted first. */
export async function listDeletedUsers() {
  return User.find({ isDeleted: true }).sort({ deletedAt: -1 }).populate("deletedBy", "name email");
}

/**
 * `POST /users/:id/restore` — admin only (route). 404 unless the user exists
 * AND is deleted. Restored as INACTIVE on purpose: the admin re-activates
 * through the normal Reactivate action once they have checked the account
 * (role, manager, permissions) is still right. A "restored" row goes into
 * `DeletedUserAuditLog` so that log stays one history per person.
 */
export async function restoreUser(targetId, requestingUser) {
  if (!mongoose.isValidObjectId(targetId)) {
    throw new ApiError(404, "Deleted user not found");
  }

  const user = await User.findOne({ _id: targetId, isDeleted: true });

  if (!user) {
    throw new ApiError(404, "Deleted user not found");
  }

  await DeletedUserAuditLog.create({
    deletedUserId: user._id,
    action: "restored",
    deletedBy: requestingUser._id,
    reason: "Restored by an admin",
    snapshot: user.toObject(),
  });

  user.isDeleted = false;
  user.isActive = false;
  user.restoredAt = new Date();
  user.restoredBy = requestingUser._id;
  await user.save();

  await auditUser(user, "restored", requestingUser);

  return user;
}

/**
 * Admin override for a user's password (§7.17) — route-level `requireAdmin`
 * is the only permission gate, same as deactivate/reactivate above. Two
 * modes, both admin-initiated (unlike the self-service forgot/reset-password
 * flow in auth.service.js, which is token-based and never touches this
 * function):
 *
 * - `newPassword` supplied: the admin sets the exact password directly.
 * - omitted: the backend generates a random one-time temp password and
 *   returns it in the response, the ONLY time it's ever visible in plaintext
 *   — nothing persists it anywhere outside this one response. Chosen as the
 *   default-friendly path (e.g. "reset this locked-out user's password" from
 *   the User Management screen with a single click) over forcing the admin
 *   to invent and type a password themselves every time; an admin who wants
 *   to set a specific password still can via `newPassword`.
 */
export async function adminResetPassword(targetId, newPassword, actor = null) {
  const user = await User.findById(targetId);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const tempPassword = newPassword || crypto.randomBytes(9).toString("base64url");

  user.passwordHash = await bcrypt.hash(tempPassword, SALT_ROUNDS);
  user.passwordResetToken = null;
  user.passwordResetExpiresAt = null;
  // The next sign-in asks for a password of their own (2026-12-15) — except
  // for an admin who reset their own, and chose it themselves.
  const isOwn = Boolean(actor) && String(actor._id) === String(user._id);
  user.mustChangePassword = !isOwn;
  user.mustChangePasswordSince = isOwn ? null : new Date();
  await user.save();

  // Same rule as changeOwnPassword: mobile sessions issued against the old
  // password end here (mobile-backend-plan.md §1.3c).
  await revokeAllRefreshTokens(user._id);

  // The field NAME only — never the password or its hash.
  if (actor) {
    await auditUser(user, "updated", actor, [{ field: "password" }]);
  }

  return { user, tempPassword: newPassword ? null : tempPassword };
}

/**
 * Records the team on members who are only in it through its head (older
 * records), so they stay in it when the head changes.
 */
export async function keepMembersOnHeadChange(teamId) {
  const teams = await teamsForMembership();
  const team = teams.find((candidate) => String(candidate._id) === String(teamId));
  await User.updateMany({ $and: [membersFilter(team, teams), { teamId: { $exists: false } }] }, { teamId: team._id });
}

/**
 * Puts a user in a team, or in none (`team` = null) — the Teams page's add
 * and remove. Their reporting manager follows only when it came with the team:
 * none set, or the old team's head. Someone else as manager is kept.
 */
export async function setUserTeam(targetId, team, actor = null) {
  const user = await User.findById(targetId);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const before = snapshot(user);
  const previous = teamOf(user, await teamsForMembership());

  if (!user.managerId || String(user.managerId) === String(previous?.headManagerId)) {
    if (team) {
      await ensureValidManagerId(team.headManagerId, { forUserId: targetId });
    }
    user.managerId = team ? team.headManagerId : null;
  }
  user.teamId = team ? team._id : null;
  await user.save();

  if (actor) {
    await auditUser(user, "updated", actor, diffFields(before, snapshot(user), ["teamId", "managerId"]));
  }

  return user;
}

/**
 * Sets or clears (managerId = null) a user's manager. A non-null managerId
 * must belong to a manager or admin — same rule as createUser.
 */
export async function assignManager(targetId, managerId, actor = null) {
  const user = await User.findById(targetId);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const previousManagerId = user.managerId;

  if (managerId === null || managerId === undefined) {
    user.managerId = null;
  } else {
    await ensureValidManagerId(managerId, { forUserId: targetId });
    user.managerId = managerId;
  }

  await user.save();

  if (actor) {
    await auditUser(user, "updated", actor, diffFields({ managerId: previousManagerId }, user, ["managerId"]));
  }

  return user;
}

// --- Employee self-service (§7.39, 2026-08-05) ---

// Always self-editable: a photo asserts nothing about who someone IS in the
// org chart, so it needs no gate.
const ALWAYS_SELF_EDITABLE = ["photo"];

// Self-editable ONLY when the user's manager/admin has granted
// `canEditOwnProfile`. These identify a person to everyone else, so they are
// HR-controlled by default.
const GATED_SELF_EDITABLE = ["name", "phone"];

/**
 * Fields this endpoint must NEVER write, under any condition. Listed
 * explicitly rather than relying on "not in the allow-list" alone, so the
 * rejection message can name them and so the intent survives someone later
 * widening the allow-list without thinking.
 *
 * `password` is absent deliberately: it is changed through
 * `POST /auth/change-password`, which requires the CURRENT password. Routing
 * it through here would let anyone with a live session change the password
 * without proving they know the old one.
 */
const NEVER_SELF_EDITABLE = [
  "email",
  "role",
  "permissions",
  "managerId",
  "isActive",
  "teamId",
  "passwordHash",
  "password",
  "canEditOwnProfile",
  "baseSalary",
  "customerId",
];

/**
 * `PATCH /users/me` — self-update behind a SERVER-SIDE whitelist.
 *
 * Rejects loudly (400/403) rather than silently dropping disallowed fields.
 * A silent drop returns 200 and looks like success, which hides both an
 * honest client bug and a deliberate privilege-escalation attempt — and an
 * employee PATCHing their own `role` or `managerId` is the obvious attack
 * here, so it must fail visibly and be attributable.
 */
export async function updateOwnProfile(userId, payload = {}) {
  const submittedFields = Object.keys(payload);

  const forbidden = submittedFields.filter((field) => NEVER_SELF_EDITABLE.includes(field));

  if (forbidden.length > 0) {
    throw new ApiError(403, `These fields cannot be changed here: ${forbidden.join(", ")}`);
  }

  const unknown = submittedFields.filter(
    (field) => ![...ALWAYS_SELF_EDITABLE, ...GATED_SELF_EDITABLE].includes(field)
  );

  if (unknown.length > 0) {
    throw new ApiError(400, `Unrecognised field(s): ${unknown.join(", ")}`);
  }

  const user = await User.findById(userId);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const gatedAttempts = submittedFields.filter((field) => GATED_SELF_EDITABLE.includes(field));

  if (gatedAttempts.length > 0 && !user.canEditOwnProfile) {
    throw new ApiError(
      403,
      "Your profile name and phone are managed by your manager. Ask them to enable self-editing."
    );
  }

  const before = snapshot(user);
  submittedFields.forEach((field) => {
    user[field] = payload[field];
  });

  await user.save();

  // Self-service edit: the person is their own actor.
  await auditUser(user, "updated", user, diffFields(before, snapshot(user), submittedFields));

  return user;
}

/** The caller's OWN role and permissions — never anyone else's. */
export async function getOwnPermissions(userId) {
  const user = await User.findById(userId).select("role permissions");

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  return { role: user.role, permissions: user.permissions || {} };
}

/**
 * Only the target user's own manager, or an admin, may toggle
 * `canEditOwnProfile` — the point of the flag is that it is granted TO
 * someone BY someone else.
 */
export async function setCanEditOwnProfile(targetUserId, canEdit, requestingUser) {
  const target = await User.findById(targetUserId);

  if (!target) {
    throw new ApiError(404, "User not found");
  }

  const isOwnManager = String(target.managerId) === String(requestingUser._id);

  if (requestingUser.role !== "admin" && !isOwnManager) {
    throw new ApiError(403, "Only this person's manager or an admin can change this");
  }

  const couldEdit = Boolean(target.canEditOwnProfile);
  target.canEditOwnProfile = Boolean(canEdit);
  await target.save();

  await auditUser(target, "updated", requestingUser, diffFields({ canEditOwnProfile: couldEdit }, target, ["canEditOwnProfile"]));

  return target;
}

export { ALWAYS_SELF_EDITABLE, GATED_SELF_EDITABLE, NEVER_SELF_EDITABLE };
