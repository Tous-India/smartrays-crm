import mongoose from "mongoose";
import softDeletePlugin from "../../utils/softDelete.plugin.js";
import { BUILT_IN_DEPARTMENT_VALUES } from "../orgOption/orgOption.constants.js";

// Role and permission shape follow .context/final-plan.md §5/§6.1.
// "Executive" is intentionally not a separate role — see final-plan.md §11.1.
// "accountant" added 2026-12-11 (owner, Part 3): payments, project money and
// expenses, payroll. No leads, no tracking, no user admin.
const USER_ROLES = ["admin", "manager", "sales_associate", "employee", "customer", "accountant"];

// Owner, 2026-12-11: every staff member belongs to one department and works
// either at the OFFICE or in the FIELD. The built-in departments come from
// the one shared list (orgOption.constants.js; 2026-12-14 added Finance). The
// admin can add more, so the schema no longer pins an enum: the service
// checks the value (orgOption.service.js#ensureValidDepartment).
const USER_DEPARTMENTS = BUILT_IN_DEPARTMENT_VALUES;
const WORK_TYPES = ["office", "field"];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    // Job title, shown beside the name on the today's-roster table (§7.4g,
    // 2026-08-09). Admin-only (`PRIVILEGED_FIELDS` in `user.service.js`), not
    // self-editable: it is an HR attribute that appears on a payroll-adjacent
    // screen, so people should not be able to retitle themselves. Optional —
    // every existing user predates it and renders with a plain dash.
    designation: {
      type: String,
      trim: true,
      default: "",
    },
    // HR profile fields (§7.48, 2026-08-11). All admin-only via
    // PRIVILEGED_FIELDS — an employee must not set their own joining date or
    // salary-adjacent record. All optional: every existing user predates them
    // and must keep loading and saving without one.
    //
    // Identity documents and bank details are deliberately NOT here — they
    // need authenticated Cloudinary delivery and AES-256-GCM respectively, and
    // are part two.
    dateOfBirth: {
      type: Date,
      default: null,
    },
    joiningDate: {
      type: Date,
      default: null,
    },
    address: {
      type: String,
      trim: true,
      default: "",
    },
    emergencyContactName: {
      type: String,
      trim: true,
      default: "",
    },
    emergencyContactPhone: {
      type: String,
      trim: true,
      default: "",
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    // The password was typed or reset by an admin, so the person must set their
    // own before anything else opens (owner, 2026-12-15: the office gives
    // everyone the same first password). Checked on every request in
    // authenticate.middleware.js. Accounts from before this have no such field
    // and are never asked.
    mustChangePassword: {
      type: Boolean,
      default: false,
    },
    // When that began: a session from before it is over, so whoever was already
    // signed in cannot be the one to choose the new password.
    mustChangePasswordSince: {
      type: Date,
      default: null,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      required: true,
    },
    // Per-module action grants for non-admin roles, e.g. { leads: { view: true } }.
    // Checked through src/helpers/permission.helper.js.
    permissions: {
      type: Object,
      default: {},
    },
    // Self-reference to the user's manager. Used to compute "own team" scoping
    // instead of a separate Team collection — see final-plan.md §6.1/§6.7/§11.9.
    managerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    // The person's team (client, 17 Dec 2026). No default on purpose: a record
    // without this key predates it and is in its manager's team — see
    // team/membership.js, the one place that decides who is in which team.
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
    },
    // Self-service profile photo (§7.39, 2026-08-05) — a Cloudinary URL,
    // same storage approach as attendance photos. Always self-editable via
    // `PATCH /users/me`: a photo carries no authorisation meaning, unlike
    // name/phone which identify someone in the org chart.
    photo: {
      type: String,
      default: null,
    },
    // Whether this user may edit their OWN name/phone (§7.39). Default false:
    // in most orgs those fields are HR-controlled, and letting anyone rename
    // themselves freely makes an org chart untrustworthy. Set by that user's
    // manager or by an admin — never by the user themselves, which would
    // make the flag meaningless.
    canEditOwnProfile: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // A support login, not a member of staff (owner, 2026-12-15): signs in and
    // works with its role's full access, but is left out of every staff list,
    // count, picker, attendance, leave, payroll and the live map — see
    // STAFF_ONLY in ./staffOnly.js. Set only by a script through createUser;
    // no endpoint accepts it.
    isInternal: {
      type: Boolean,
      default: false,
    },
    // MONTHLY GROSS. Not annual, not net — every consumer divides this by the
    // number of days in ONE month to get a per-day rate
    // (`salaryCalculation.service.js#perDayRate` and
    // `payroll.service.js`'s own `dailyRate`), so an annual figure stored here
    // produces a Net Payable roughly 12× too high with no error anywhere. The
    // basis was implicit in the arithmetic and stated nowhere until 2026-08-12;
    // it is now on the form label, the report's column headers, and here.
    //
    // Added 2026-07-13 for Payroll (§7.7) — nothing before this tracked a
    // salary figure, and Payroll can't compute gross/net without one.
    // `select: false` (same defense-in-depth pattern as `passwordHash`):
    // list/dropdown views never leak it, only an explicit `.select("+baseSalary")`
    // (payroll.service.js) or the update flow itself (which sets it directly
    // in memory, unaffected by select:false) sees the actual value.
    baseSalary: {
      type: Number,
      min: 0,
      default: null,
      select: false,
    },
    // Added for Customer Portal self-signup (§7.8/§6.1) — only ever set for
    // `role: "customer"` accounts, linking a portal user to the Customer
    // company they belong to. Resolved automatically at self-signup via an
    // email-domain match against known Contact/Customer emails (see
    // customer.service.js#resolveCustomerIdByEmailDomain); can also be set
    // directly by an admin via the existing POST /auth/register flow as a
    // manual fallback.
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
    },
    // Added for the Notification module (§6.7/§7.11-Platform, Phase 9) — one
    // entry per browser/device the user has enabled Web Push on.
    // `notification.service.js#subscribe`/`unsubscribe` keep this in sync
    // with the `PushSubscription` collection itself, which stays the
    // authoritative source (its own `isActive` flag, not this array's
    // membership, is what `createNotification` actually checks before
    // sending) — this array exists so a user's active subscriptions are
    // reachable from their own document too, without a separate query.
    pushSubscriptions: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "PushSubscription" }],
      default: [],
    },
    // --- Attendance rules (owner, 2026-12-11) ---
    // Department and work type are set by the admin on the user form. Both are
    // optional with safe defaults, so existing users work without a re-save:
    // no department yet, and FIELD (check in from anywhere with a photo).
    // OFFICE staff are expected at the office; a check-in outside the office
    // fence is flagged, never blocked.
    department: {
      type: String,
      trim: true,
      default: null,
    },
    workType: {
      type: String,
      enum: WORK_TYPES,
      default: "field",
    },
    // One phone per employee: the first app check-in binds the phone's id; a
    // check-in from another phone is flagged for the admin, who can reset it.
    boundDeviceId: {
      type: String,
      default: null,
    },
    boundDeviceAt: {
      type: Date,
      default: null,
    },
    // Added for the self-service forgot/reset-password flow (§7.17). Only
    // ever the SHA-256 hash of the token emailed to the user, never the raw
    // token itself — same "never store the real secret" reasoning as
    // `passwordHash`, so a database leak alone can't be used to reset a
    // user's password. `select: false` for the same defense-in-depth reason
    // as `passwordHash`/`baseSalary`: no ordinary find() should ever return
    // this, only auth.service.js's explicit `.select("+passwordResetToken
    // +passwordResetExpiresAt")` during the reset itself.
    passwordResetToken: {
      type: String,
      default: null,
      select: false,
    },
    // Short-lived (~1 hour, set alongside the token) — checked against
    // `Date.now()` at reset time; an expired-but-still-present token is
    // treated exactly like no token at all.
    passwordResetExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },

    // --- Two-factor authentication (§7.38, 2026-08-05) ---
    //
    // EVERY field below is `select: false`. A 2FA secret that leaked through
    // an ordinary `find()` would defeat the entire feature, so the only way
    // to read them is an explicit `.select("+twoFactorSecretEncrypted ...")`
    // inside the 2FA service itself.
    twoFactorEnabled: {
      type: Boolean,
      default: false,
    },
    // The TOTP shared secret, AES-256-GCM encrypted at rest by the EXISTING
    // `credentialEncryption.service.js` (CREDENTIALS_ENCRYPTION_KEY) — the
    // same crypto path the Credentials Vault uses, deliberately not a second
    // implementation. Stored as the ciphertext + IV pair that service
    // returns; the plaintext secret exists only in memory, and is returned
    // to the client exactly once, during enrolment.
    twoFactorSecretEncrypted: {
      type: String,
      default: null,
      select: false,
    },
    twoFactorSecretIv: {
      type: String,
      default: null,
      select: false,
    },
    // BCRYPT hashes of the 10 single-use recovery codes — never the codes
    // themselves, for the same reason `passwordHash` isn't the password. A
    // code is consumed by removing its hash from this array, which makes
    // reuse impossible by construction rather than by a flag someone could
    // forget to check.
    twoFactorRecoveryCodeHashes: {
      type: [String],
      default: [],
      select: false,
    },
    // Consecutive failed verification attempts. Reset to 0 on success.
    // See `twoFactor.service.js` for the lockout threshold.
    // Devices the user has chosen to trust, letting them skip the SECOND
    // factor on subsequent logins (§7.40, 2026-08-05). Never the first — the
    // password is always required.
    //
    // This array is a set of CREDENTIALS, so it stores bcrypt hashes of the
    // device tokens, never the tokens themselves — same reasoning as
    // `passwordHash` and the 2FA recovery codes. `select: false` like every
    // other secret on this model.
    trustedDevices: {
      type: [
        {
          tokenHash: { type: String, required: true },
          // A user-agent summary, so the revoke UI can say "Chrome on
          // Windows" rather than showing an opaque id.
          label: { type: String, default: "Unknown device" },
          createdAt: { type: Date, default: Date.now },
          expiresAt: { type: Date, required: true },
        },
      ],
      default: [],
      select: false,
    },
    twoFactorFailedAttempts: {
      type: Number,
      default: 0,
      select: false,
    },
  },
  {
    timestamps: true,
    // Mongoose's default `minimize: true` silently strips empty nested objects
    // (including `permissions` itself once it's empty) from both what's saved
    // and what's returned. For a field whose entire meaning is "which grants
    // does this user have," an empty object and a missing field are not the
    // same thing — `permissions: {}` (no grants at all) must stay visibly
    // present, not vanish, especially once §7.12's permissions-management UI
    // exists and needs to show/edit the real stored state.
    minimize: false,
    toJSON: {
      transform: (_doc, returnedObject) => {
        delete returnedObject.passwordHash;
        return returnedObject;
      },
    },
  }
);

// Soft delete (14 Dec 2026): "Delete user" now keeps the document, marked
// isDeleted with deletedAt/deletedBy, instead of removing it (§7.28's hard
// delete). The plugin hides a deleted user from every query and aggregate —
// so sign-in, /auth/me, mobile refresh, every list and every picker treat
// them exactly as the old hard delete did — unless a query names isDeleted
// itself (user.service.js#listDeletedUsers/#restoreUser and the deleted-email
// check). The unique email index still covers deleted users on purpose: the
// way to reuse an email is to restore its owner. See utils/softDelete.plugin.js.
userSchema.plugin(softDeletePlugin);

const User = mongoose.model("User", userSchema);

export default User;
export { USER_ROLES, USER_DEPARTMENTS, WORK_TYPES };
