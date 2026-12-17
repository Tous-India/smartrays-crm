import ApiError from "../../utils/ApiError.js";
import { USER_ROLES, WORK_TYPES } from "./user.model.js";

export const MAX_DESIGNATION_LENGTH = 80;

/**
 * Department, work type and designation (owner, 2026-12-11 / 2026-12-14) —
 * all optional; a department may be cleared with null, a work type may not
 * (every person is office or field). Shared by POST /auth/register and
 * PATCH /users/:id.
 *
 * Only the SHAPE is checked here: the admin can add departments, so whether a
 * department exists is checked in the service
 * (orgOption.service.js#ensureValidDepartment). A designation stays free text
 * on the server — existing titles typed before the dropdown must keep saving.
 *
 * Every 400 names its field in `errors[0].field`, so the form can show the
 * message under that field (owner, 2026-12-14: "OK does nothing").
 */
export function assertDepartmentAndWorkType({ department, workType, designation }) {
  if (department !== undefined && department !== null && typeof department !== "string") {
    throw new ApiError(400, "Department must be text or empty", [{ field: "department" }]);
  }

  if (workType !== undefined && !WORK_TYPES.includes(workType)) {
    throw new ApiError(400, `Work type must be one of: ${WORK_TYPES.join(", ")}`, [{ field: "workType" }]);
  }

  if (designation !== undefined && designation !== null) {
    if (typeof designation !== "string") {
      throw new ApiError(400, "Designation must be text", [{ field: "designation" }]);
    }
    if (designation.trim().length > MAX_DESIGNATION_LENGTH) {
      throw new ApiError(400, `Designation must be at most ${MAX_DESIGNATION_LENGTH} characters`, [{ field: "designation" }]);
    }
  }
}
import { PRIVILEGED_FIELDS } from "./user.service.js";

const isEmpty = (value) => value === undefined || value === null || value === "";

/**
 * Dates, address, emergency contact, basic salary and team — all optional,
 * all clearable with null. Shared by POST /auth/register and PATCH /users/:id;
 * every 400 names its field.
 */
export function assertProfileFields(body) {
  for (const [field, label] of [["dateOfBirth", "Date of birth"], ["joiningDate", "Joining date"]]) {
    if (!isEmpty(body[field]) && (typeof body[field] !== "string" || Number.isNaN(Date.parse(body[field])))) {
      throw new ApiError(400, `${label} must be a valid date`, [{ field }]);
    }
  }

  for (const [field, label] of [["address", "Address"], ["emergencyContactName", "Emergency contact name"], ["emergencyContactPhone", "Emergency contact phone"]]) {
    if (!isEmpty(body[field]) && typeof body[field] !== "string") {
      throw new ApiError(400, `${label} must be text`, [{ field }]);
    }
  }

  const { baseSalary, teamId } = body;

  if (baseSalary !== undefined && baseSalary !== null && (typeof baseSalary !== "number" || baseSalary < 0)) {
    throw new ApiError(400, "baseSalary must be a non-negative number or null", [{ field: "baseSalary" }]);
  }

  if (teamId !== undefined && teamId !== null && typeof teamId !== "string") {
    throw new ApiError(400, "teamId must be a string id or null", [{ field: "teamId" }]);
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates the body of PATCH /users/:id, including the self-vs-admin field
 * restriction — deliberately duplicated here alongside the authoritative
 * check in user.service.js#updateUser, as defense in depth: if the service
 * check is ever changed or bypassed in a future refactor, this still blocks
 * the request before it reaches the service at all. Not a replacement for
 * the service-layer check, which remains the source of truth.
 */
export function validateUpdateUserInput(req, res, next) {
  const { name, email, role, isActive, managerId, customerId } = req.body;

  if (name !== undefined && !name.trim()) {
    throw new ApiError(400, "Name cannot be empty", [{ field: "name" }]);
  }

  if (email !== undefined && !EMAIL_PATTERN.test(email)) {
    throw new ApiError(400, "Email must be a valid email address", [{ field: "email" }]);
  }

  if (role !== undefined && !USER_ROLES.includes(role)) {
    throw new ApiError(400, `Role must be one of: ${USER_ROLES.join(", ")}`, [{ field: "role" }]);
  }

  if (isActive !== undefined && typeof isActive !== "boolean") {
    throw new ApiError(400, "isActive must be a boolean");
  }

  if (managerId !== undefined && managerId !== null && typeof managerId !== "string") {
    throw new ApiError(400, "managerId must be a string id or null", [{ field: "managerId" }]);
  }

  if (customerId !== undefined && customerId !== null && typeof customerId !== "string") {
    throw new ApiError(400, "customerId must be a string id or null");
  }

  assertDepartmentAndWorkType(req.body);
  assertProfileFields(req.body);

  const isSelf = String(req.params.id) === String(req.user._id);
  const isAdmin = req.user.role === "admin";

  if (!isSelf && !isAdmin) {
    throw new ApiError(403, "You do not have permission to update this user");
  }

  const attemptedPrivilegedField = PRIVILEGED_FIELDS.find((field) => req.body[field] !== undefined);

  if (attemptedPrivilegedField && !isAdmin) {
    throw new ApiError(403, `Only an admin can update "${attemptedPrivilegedField}"`);
  }

  next();
}

/**
 * Validates the body of PATCH /users/:id/reset-password (§7.17, admin
 * override). `newPassword` is optional — see user.service.js#adminResetPassword
 * for the "supplied vs. generated temp password" behavior; when supplied, it
 * must meet the same minimum-length rule as every other password in the app.
 */
export function validateAdminResetPasswordInput(req, res, next) {
  const { newPassword } = req.body;

  if (newPassword !== undefined && (typeof newPassword !== "string" || newPassword.length < 8)) {
    throw new ApiError(400, "newPassword must be a string of at least 8 characters");
  }

  next();
}

/**
 * Validates the body of PATCH /users/:id/manager.
 */
export function validateAssignManagerInput(req, res, next) {
  const { managerId } = req.body;

  if (managerId !== undefined && managerId !== null && typeof managerId !== "string") {
    throw new ApiError(400, "managerId must be a string id or null");
  }

  next();
}
