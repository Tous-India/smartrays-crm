import { Router } from "express";
import authenticate from "../../middlewares/authenticate.middleware.js";
import idempotency from "../../middlewares/idempotency.middleware.js";
import { authorize, requireAdmin } from "../../middlewares/authorize.middleware.js";
import { verifyMachineToken } from "../../middlewares/machineToken.middleware.js";
import { list, getOne, updateTeam, create, update, receipt, expense, byCustomer, dueReminders, remove, listDeleted, restore } from "./project.controller.js";
import { receiveProof } from "../payment/paymentProof.js";
import { validateTeamUpdateInput } from "./project.validation.js";

const projectRouter = Router();

// Daily cron (vercel.json): payment-due reminders. Same machine token as the
// other crons. Before "/:id" so it is never read as a project id.
const verifyProjectCronToken = verifyMachineToken({
  notConfiguredMessage: "Project reminders are not configured",
  invalidMessage: "Invalid or missing cron token",
});
projectRouter.get("/due-reminders/run", verifyProjectCronToken, dueReminders);
projectRouter.post("/due-reminders/run", verifyProjectCronToken, dueReminders);

// Sign-in only (18 Dec 2026): resolveProjectVisibilityFilter keeps anyone
// without wider rights to the projects they are on, so a person made project
// manager, sales person or team member can always find and open it.
projectRouter.get("/", authenticate, list);
projectRouter.post("/", authenticate, authorize("projects", "create"), create);
// Payments, customer-wise (owner, Part 3): money people only.
projectRouter.get("/customer-money", authenticate, authorize("payments", "view"), byCustomer);
// Soft delete (owner, 15 Dec 2026): the admin only. Before "/:id".
projectRouter.get("/deleted", authenticate, requireAdmin, listDeleted);
projectRouter.post("/:id/restore", authenticate, requireAdmin, restore);
projectRouter.delete("/:id", authenticate, requireAdmin, remove);
projectRouter.get("/:id", authenticate, getOne);
projectRouter.patch("/:id", authenticate, authorize("projects", "edit"), update);
// Idempotency (audit 15 Dec 2026): one key per entry, kept across Save taps, so
// a lost answer on a weak connection never records the money twice.
projectRouter.post("/:id/receipts", authenticate, authorize("payments", "create"), idempotency, receiveProof, receipt);
projectRouter.post("/:id/expenses", authenticate, authorize("expenses", "record"), idempotency, expense);
projectRouter.post(
  "/:id/team",
  authenticate,
  authorize("projects", "assign_team"),
  validateTeamUpdateInput,
  updateTeam
);

export default projectRouter;
