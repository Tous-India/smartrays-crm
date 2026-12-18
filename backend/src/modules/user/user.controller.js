import asyncWrapper from "../../utils/asyncWrapper.js";
import { getOwnPermissions, updateOwnProfile, setCanEditOwnProfile } from "./user.service.js";
import ApiResponse from "../../utils/ApiResponse.js";
import { resendWelcome } from "./welcomeEmail.service.js";
import { teamsForMembership, withTeam } from "../team/membership.js";
import { sendTestPush } from "../../services/push.service.js";
import { countAssignedTo, notificationsOffFor } from "./assignedWork.js";

/** Admin only: marks the people a push cannot reach (18 Dec 2026). */
async function withNotificationsFlag(users, requestingUser) {
  if (requestingUser.role !== "admin" || users.length === 0) return users;
  const off = await notificationsOffFor(users.map((user) => user._id));
  return users.map((user) => ({ ...user, appNotificationsOff: off.has(String(user._id)) }));
}

export const myAssigned = asyncWrapper(async (req, res) => {
  res.status(200).json(new ApiResponse(200, await countAssignedTo(req.user), "Assigned work counted"));
});
import {
  listUsers,
  getUserById,
  listUsersForDropdown,
  updateUser,
  setUserActiveStatus,
  getDeactivationImpact,
  assignManager,
  adminResetPassword,
  softDeleteUser,
  listDeletedUsers,
  restoreUser,
} from "./user.service.js";

export const list = asyncWrapper(async (req, res) => {
  const teams = await teamsForMembership();
  const users = await withNotificationsFlag((await listUsers(req.query, req.user)).map((user) => withTeam(user, teams)), req.user);

  res.status(200).json(new ApiResponse(200, users, "Users fetched successfully"));
});

export const dropdown = asyncWrapper(async (req, res) => {
  const users = await listUsersForDropdown();

  res.status(200).json(new ApiResponse(200, users, "User picker list fetched successfully"));
});

export const getOne = asyncWrapper(async (req, res) => {
  const found = withTeam(await getUserById(req.params.id, req.user), await teamsForMembership());
  const [user] = String(found._id) === String(req.user._id) ? [found] : await withNotificationsFlag([found], req.user);

  res.status(200).json(new ApiResponse(200, user, "User fetched successfully"));
});

export const update = asyncWrapper(async (req, res) => {
  const user = withTeam(await updateUser(req.params.id, req.body, req.user), await teamsForMembership());

  res.status(200).json(new ApiResponse(200, user, "User updated successfully"));
});

export const deactivate = asyncWrapper(async (req, res) => {
  const user = await setUserActiveStatus(req.params.id, false, req.body, req.user);

  res.status(200).json(new ApiResponse(200, user, "User deactivated successfully"));
});

export const deactivationImpact = asyncWrapper(async (req, res) => {
  const impact = await getDeactivationImpact(req.params.id);

  res.status(200).json(new ApiResponse(200, impact, "Deactivation impact fetched successfully"));
});

export const reactivate = asyncWrapper(async (req, res) => {
  const user = await setUserActiveStatus(req.params.id, true, {}, req.user);

  res.status(200).json(new ApiResponse(200, user, "User reactivated successfully"));
});

export const changeManager = asyncWrapper(async (req, res) => {
  const user = await assignManager(req.params.id, req.body.managerId, req.user);

  res.status(200).json(new ApiResponse(200, user, "Manager assigned successfully"));
});

// Soft delete since 14 Dec 2026 (user.service.js#softDeleteUser) — same
// endpoint, same body, so the web "Delete user" flow is unchanged.
export const remove = asyncWrapper(async (req, res) => {
  await softDeleteUser(req.params.id, req.body?.reason, req.user);

  res.status(200).json(new ApiResponse(200, null, "User deleted — an admin can restore them from Deleted users"));
});

export const listDeleted = asyncWrapper(async (req, res) => {
  const users = await listDeletedUsers();

  res.status(200).json(new ApiResponse(200, users, "Deleted users fetched successfully"));
});

export const restore = asyncWrapper(async (req, res) => {
  const user = await restoreUser(req.params.id, req.user);

  res.status(200).json(new ApiResponse(200, user, "User restored as inactive — reactivate them to let them sign in"));
});

/** "Resend welcome email" (2026-12-10): { sent } — a failed send is not an error page. */
export const resendWelcomeEmail = asyncWrapper(async (req, res) => {
  const result = await resendWelcome(req.params.id, req.user?.name);

  res.status(200).json(new ApiResponse(200, result, result.sent ? "Welcome email sent" : "Email could not be sent"));
});

/** "Send test notification" (admin): { sent, reason, message }. */
export const testNotification = asyncWrapper(async (req, res) => {
  const user = await getUserById(req.params.id, req.user);
  const result = await sendTestPush(user._id);

  res.status(200).json(new ApiResponse(200, result, result.message));
});

export const resetPassword = asyncWrapper(async (req, res) => {
  const { user, tempPassword } = await adminResetPassword(req.params.id, req.body.newPassword, req.user);

  res
    .status(200)
    .json(new ApiResponse(200, { user, tempPassword }, "Password reset successfully"));
});

// --- Employee self-service (§7.39, 2026-08-05) ---

export const getMyPermissions = asyncWrapper(async (req, res) => {
  const result = await getOwnPermissions(req.user._id);

  res.status(200).json(new ApiResponse(200, result, "Your permissions fetched successfully"));
});

export const updateMe = asyncWrapper(async (req, res) => {
  const user = await updateOwnProfile(req.user._id, req.body);

  res.status(200).json(new ApiResponse(200, user, "Profile updated successfully"));
});

export const toggleCanEditOwnProfile = asyncWrapper(async (req, res) => {
  const user = await setCanEditOwnProfile(req.params.id, req.body.canEditOwnProfile, req.user);

  res.status(200).json(new ApiResponse(200, user, "Profile-editing permission updated"));
});
