import { Router } from "express";
import authenticate from "../../middlewares/authenticate.middleware.js";
import { authorize, requireAdmin } from "../../middlewares/authorize.middleware.js";
import { verifyMachineToken } from "../../middlewares/machineToken.middleware.js";
import { create, list, update, renew, cleaningStaff, visits, getSettings, putSettings, runDailyJobs } from "./amc.controller.js";
import { validateCreateAMCInput, validateUpdateAMCInput, validateRenewAMCInput } from "./amc.validation.js";

const amcRouter = Router();

// No separate "create" action — §5's matrix lists only "amc.view/edit" as one
// combined row, so creating/managing an AMC record is gated by `edit`, the
// same "manage" reasoning `customers.edit` already uses for its sub-resources.
// Sign-in only (18 Dec 2026): without amc.view a person sees just the AMCs
// they are staff on (amc.service.js#resolveAMCReadFilter).
amcRouter.get("/", authenticate, list);

// AMC tab (2026-12-11). Registered before any "/:id" route.
// - Machine-only daily run (Vercel Cron GET, manual POST): renewal and
//   system-warranty reminders to the admins, and — only when switched on —
//   the cleaning visits. Same credential as the other cron endpoints.
const verifyAmcCronToken = verifyMachineToken({
  notConfiguredMessage: "AMC reminders are not configured",
  invalidMessage: "Invalid or missing cron token",
});
amcRouter.get("/reminders/run", verifyAmcCronToken, runDailyJobs);
amcRouter.post("/reminders/run", verifyAmcCronToken, runDailyJobs);
// - Who can be picked as cleaning staff.
amcRouter.get("/cleaning-staff", authenticate, authorize("amc", "edit"), cleaningStaff);
// - The auto-scheduling switch: anyone who sees AMC can read it, only an
//   admin can change it.
amcRouter.get("/settings", authenticate, authorize("amc", "view"), getSettings);
amcRouter.put("/settings", authenticate, requireAdmin, putSettings);
// - One AMC's visit history, grouped by service (2026-12-15).
amcRouter.get("/:id/visits", authenticate, visits);
amcRouter.post("/", authenticate, authorize("amc", "edit"), validateCreateAMCInput, create);
amcRouter.patch("/:id", authenticate, authorize("amc", "edit"), validateUpdateAMCInput, update);

// Renew (2026-08-05) — same `amc.edit` gate as PATCH above, deliberately not
// a new permission key: renewing is a management action on an AMC record,
// exactly like editing one. Creates a NEW record and expires the old, so it
// responds 201 (a resource was created), not 200.
amcRouter.post("/:id/renew", authenticate, authorize("amc", "edit"), validateRenewAMCInput, renew);

export default amcRouter;
