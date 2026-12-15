import { Router } from "express";
import authenticate from "../../middlewares/authenticate.middleware.js";
import idempotency from "../../middlewares/idempotency.middleware.js";
import { authorize, requireAdmin } from "../../middlewares/authorize.middleware.js";
import { create, list, update, remove, getAuditLog, restore, listDeleted } from "./payment.controller.js";
import {
  validateCreatePaymentInput,
  validateUpdatePaymentInput,
  validateDeletePaymentInput,
} from "./payment.validation.js";
import { receiveProof } from "./paymentProof.js";

const paymentRouter = Router();

// Admin-only tab (§7.9/§5) — no ownership scoping exists for this module at
// all, unlike every other feature module; a plain authorize() gate is
// sufficient since there's nothing further to resolve in the service.
paymentRouter.get("/", authenticate, authorize("payments", "view"), list);
// The form sends one Idempotency-Key per entry, so a repeat after a lost answer
// records the money once.
paymentRouter.post("/", authenticate, authorize("payments", "create"), idempotency, receiveProof, validateCreatePaymentInput, create);
// The admin's Deleted items page (14 Dec 2026) — admin only, registered
// before any "/:id" route.
paymentRouter.get("/deleted", authenticate, requireAdmin, listDeleted);

// Edit/delete audit trail (§7.9 extension, 2026-07-30) — same admin-only
// gate as everything else on this router, split into their own `edit`/
// `delete` PERMISSION_REGISTRY actions rather than reusing `create`, even
// though every role's grant today is identical (admin: all four, everyone
// else: none) — matches how `leads`/`customers` keep edit/delete distinct
// from create despite similar overlap, in case a future template ever wants
// to grant one without the others.
paymentRouter.patch("/:id", authenticate, authorize("payments", "edit"), validateUpdatePaymentInput, update);
paymentRouter.delete("/:id", authenticate, authorize("payments", "delete"), validateDeletePaymentInput, remove);
paymentRouter.get("/:id/audit-log", authenticate, authorize("payments", "view"), getAuditLog);
// Undo a delete (14 Dec 2026) — admin only, deliberately not a payments.*
// action (see payment.service.js#restorePayment).
paymentRouter.post("/:id/restore", authenticate, requireAdmin, restore);

export default paymentRouter;
