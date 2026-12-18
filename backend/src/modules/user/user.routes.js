import { Router } from "express";
import authenticate from "../../middlewares/authenticate.middleware.js";
import { requireAdmin } from "../../middlewares/authorize.middleware.js";
import { resetUserDevice } from "../attendance/attendanceReview.controller.js";
import {
  list,
  dropdown,
  getOne,
  update,
  deactivate,
  deactivationImpact,
  reactivate,
  changeManager,
  resetPassword,
  resendWelcomeEmail,
  testNotification,
  remove,
  listDeleted,
  restore,
  getMyPermissions,
  myAssigned,
  updateMe,
  toggleCanEditOwnProfile,
} from "./user.controller.js";
import {
  validateUpdateUserInput,
  validateAssignManagerInput,
  validateAdminResetPasswordInput,
} from "./user.validation.js";

const userRouter = Router();

// Registered before "/:id" so "dropdown" is never matched as a user id.
// Not permission-gated — low-sensitivity picker data, same reasoning as
// GET /lead-sources (§7.1).
userRouter.get("/dropdown", authenticate, dropdown);

// Soft delete (14 Dec 2026): the admin's list of deleted users. Before
// "/:id" so "deleted" is never read as a user id.
userRouter.get("/deleted", authenticate, requireAdmin, listDeleted);

// No route-level permission gate on the list either — a caller with no
// users.* grant still gets a valid list back, scoped down to just themselves
// by user.service.js#resolveVisibleUserFilter's fallbackToSelf. Broader
// scoping (view_team/view_all) is still resolved entirely in the service.
// §7.39 — registered BEFORE "/:id" so Express never matches "me" as a user
// id. Self-service only: these never widen the admin-only endpoints below.
userRouter.get("/me/permissions", authenticate, getMyPermissions);
userRouter.patch("/me", authenticate, updateMe);
// Counts of the work assigned to me, per kind (18 Dec 2026).
userRouter.get("/me/assigned", authenticate, myAssigned);

userRouter.get("/", authenticate, list);

// No route-level permission gate — self-access is always allowed regardless
// of any users.* grant (service resolves self vs. scoped vs. denied).
userRouter.get("/:id", authenticate, getOne);
userRouter.patch("/:id", authenticate, validateUpdateUserInput, update);

// Account-lifecycle actions are requireAdmin, matching how account creation
// (POST /auth/register) is gated — a plain role check, not a can() module
// permission, since these aren't "view" tiers a manager could partially hold.
//
// Checked before the deactivate itself (§7.31) — the frontend calls this
// first to know whether to show the reassignment modal at all, but nothing
// stops an admin calling `PATCH /:id/deactivate` directly without ever
// checking impact first; the deactivate endpoint re-validates everything
// itself regardless (`setUserActiveStatus`), this is purely informational.
userRouter.get("/:id/deactivation-impact", authenticate, requireAdmin, deactivationImpact);
userRouter.patch("/:id/deactivate", authenticate, requireAdmin, deactivate);
userRouter.patch("/:id/reactivate", authenticate, requireAdmin, reactivate);
// The welcome email again (2026-12-10), with a fresh set-password link.
userRouter.post("/:id/welcome-email", authenticate, requireAdmin, resendWelcomeEmail);
// One test push to the person's phones (owner, 15 Dec 2026); no record is created.
userRouter.post("/:id/test-notification", authenticate, requireAdmin, testNotification);
// One phone per employee (2026-12-11): clears the registered phone so the
// next check-in registers a new one.
userRouter.post("/:id/reset-device", authenticate, requireAdmin, resetUserDevice);
userRouter.patch("/:id/manager", authenticate, requireAdmin, validateAssignManagerInput, changeManager);
userRouter.patch(
  "/:id/reset-password",
  authenticate,
  requireAdmin,
  validateAdminResetPasswordInput,
  resetPassword
);

// Guarded delete (§7.28; soft since 14 Dec 2026) — admin only, same gate as
// the other account-lifecycle actions above. All the real guards (active-
// status, team-head, reason-required) live in user.service.js#softDeleteUser so
// their rejection order is exact and unit-testable, not split across a
// validation middleware and the service.
// Granting a user the right to edit their own name/phone — their manager or
// an admin, enforced in the service since it needs the target's managerId.
userRouter.patch("/:id/can-edit-own-profile", authenticate, toggleCanEditOwnProfile);

userRouter.delete("/:id", authenticate, requireAdmin, remove);
userRouter.post("/:id/restore", authenticate, requireAdmin, restore);

export default userRouter;
