import { Router } from "express";
import multer from "multer";
import authenticate from "../../middlewares/authenticate.middleware.js";
import idempotency from "../../middlewares/idempotency.middleware.js";
import { authorize, authorizeAny } from "../../middlewares/authorize.middleware.js";
import ApiError from "../../utils/ApiError.js";
import { RECEIPT_MAX_BYTES } from "./expense.constants.js";
import { claim, record, list, getOne, approve, reject, paidBack, remove, summary, linkOptions } from "./expense.controller.js";
import { validateExpenseInput, validateListQuery, validateRejectInput } from "./expense.validation.js";

/**
 * Expenses (2026-12-07) — /api/v1/expenses. Permission keys in
 * PERMISSION_REGISTRY.expenses; the scope rules (own / team / all, a manager
 * deciding only for their own team) live in expense.service.js.
 */
const expenseRouter = Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: RECEIPT_MAX_BYTES, files: 1 } }).single("receipt");
function receiveReceipt(req, res, next) {
  upload(req, res, (error) => {
    if (!error) return next();
    if (error.code === "LIMIT_FILE_SIZE") return next(new ApiError(400, "That photo is too large."));
    return next(new ApiError(400, "The receipt photo could not be read. Please take it again."));
  });
}

const anyView = authorizeAny("expenses", ["view", "view_team", "view_all"]);

expenseRouter.get("/", authenticate, anyView, validateListQuery, list);
// Before "/:id", so these paths are never read as an expense id.
expenseRouter.get("/summary", authenticate, authorize("expenses", "view_all"), validateListQuery, summary);
expenseRouter.get("/link-options", authenticate, authorizeAny("expenses", ["create", "record"]), linkOptions);
expenseRouter.post("/claims", authenticate, authorize("expenses", "create"), idempotency, receiveReceipt, validateExpenseInput, claim);
expenseRouter.post("/", authenticate, authorize("expenses", "record"), receiveReceipt, validateExpenseInput, record);
expenseRouter.get("/:id", authenticate, anyView, getOne);
expenseRouter.post("/:id/approve", authenticate, authorize("expenses", "approve"), approve);
expenseRouter.post("/:id/reject", authenticate, authorize("expenses", "approve"), validateRejectInput, reject);
expenseRouter.post("/:id/paid-back", authenticate, authorize("expenses", "record"), paidBack);
// The claimant may withdraw their own waiting claim; the rest needs
// expenses.delete — decided in the service, which knows whose claim it is.
expenseRouter.delete("/:id", authenticate, authorizeAny("expenses", ["create", "delete"]), remove);

export default expenseRouter;
