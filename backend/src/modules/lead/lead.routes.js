import { Router } from "express";
import multer from "multer";
import authenticate from "../../middlewares/authenticate.middleware.js";
import idempotency from "../../middlewares/idempotency.middleware.js";
import { authorize, requireAdmin } from "../../middlewares/authorize.middleware.js";
import { env } from "../../config/env.js";
import ApiError from "../../utils/ApiError.js";
import {
  create,
  list,
  count,
  getOne,
  update,
  remove,
  bulkRemove,
  listDeleted,
  restore,
  changeStatus,
  toggleHot,
  logCall,
  getCallHistory,
  convert,
  importLeads,
  exportLeads,
  getSources,
  createFromWebsiteIntake,
} from "./lead.controller.js";
import {
  validateCreateLeadInput,
  validateUpdateLeadInput,
  validateStatusChangeInput,
  validateLogCallInput,
  validateConvertLeadInput,
} from "./lead.validation.js";

const upload = multer({ storage: multer.memoryStorage() });

const leadRouter = Router();

/**
 * Guards `POST /leads/website-intake` (§7.25) — the one deliberately public,
 * unauthenticated route on this router, so it does NOT use `authenticate`.
 * A shared secret is the only gate, accepted from either of two sources
 * (§7.33, 2026-07-31): the `X-Webhook-Token` header (the original method,
 * for any integration that can set custom headers) or a `?token=` query
 * parameter (added because Forminator's built-in Webhook integration only
 * accepts a plain URL, with no way to attach custom headers). The header
 * takes precedence when both are present; either one alone is sufficient.
 * Fails closed on both sides: if `WEBSITE_LEAD_INTAKE_TOKEN` isn't
 * configured at all, the route refuses every request (503) rather than
 * silently accepting unauthenticated writes with no way to lock them down;
 * a present-but-wrong token is a 401, same as a missing one — never
 * distinguished, so a caller can't use the response to learn whether a
 * token was even configured.
 */
function verifyWebsiteIntakeToken(req, res, next) {
  if (!env.websiteLeadIntakeToken) {
    throw new ApiError(503, "Website lead intake is not configured");
  }

  const providedToken = req.headers["x-webhook-token"] || req.query.token;
  if (!providedToken || providedToken !== env.websiteLeadIntakeToken) {
    throw new ApiError(401, "Invalid or missing webhook token");
  }

  next();
}

// Reading needs only a sign-in (18 Dec 2026): resolveOwnershipFilter keeps a
// person without leads.view to the leads they own, so whoever is made a
// lead's owner can find and open it. Export keeps its permission.
leadRouter.get("/", authenticate, list);
// Idempotency (audit 15 Dec 2026): the app sends a key with a new lead and a
// logged call, and retries a logged call on a weak connection. The repeat gets
// the first answer instead of a second record. The website sends no key.
leadRouter.post("/", authenticate, authorize("leads", "create"), idempotency, validateCreateLeadInput, create);

// "/count", "/export" and "/import" are registered before "/:id" so Express
// never matches any of them as a lead id.
leadRouter.get("/count", authenticate, count);
leadRouter.get("/export", authenticate, authorize("leads", "view"), exportLeads);
leadRouter.post(
  "/import",
  authenticate,
  authorize("leads", "create"),
  upload.single("file"),
  importLeads
);

// Public WordPress/Forminator webhook (§7.25) — registered before "/:id" for
// the same reason as "/export"/"/import" above, though it's moot for POST
// today since no "POST /:id" route exists to collide with.
leadRouter.post("/website-intake", verifyWebsiteIntakeToken, createFromWebsiteIntake);

// Lead protection (14 Dec 2026, after every lead was bulk-deleted through
// the web table on 10 Dec). The admin ROLE only — `requireAdmin`, not a
// permission-template check, so no template can hand these to anyone else.
// "/deleted" and "/bulk-delete" are registered before "/:id" for the same
// reason as "/count" above. Bulk delete: at most 20 ids, and `confirmCount`
// must equal the number of ids (lead.service.js#bulkDeleteLeads).
leadRouter.get("/deleted", authenticate, requireAdmin, listDeleted);
leadRouter.post("/bulk-delete", authenticate, requireAdmin, bulkRemove);
leadRouter.post("/:id/restore", authenticate, requireAdmin, restore);

leadRouter.get("/:id", authenticate, getOne);
leadRouter.patch("/:id", authenticate, authorize("leads", "edit"), validateUpdateLeadInput, update);
leadRouter.delete("/:id", authenticate, authorize("leads", "delete"), remove);

leadRouter.patch(
  "/:id/status",
  authenticate,
  authorize("leads", "edit"),
  validateStatusChangeInput,
  changeStatus
);
leadRouter.patch("/:id/hot", authenticate, authorize("leads", "edit"), toggleHot);

leadRouter.post(
  "/:id/calls",
  authenticate,
  authorize("leads", "edit"),
  idempotency,
  validateLogCallInput,
  logCall
);
leadRouter.get("/:id/calls", authenticate, getCallHistory);

leadRouter.post(
  "/:id/convert",
  authenticate,
  authorize("leads", "edit"),
  validateConvertLeadInput,
  convert
);

export default leadRouter;

// Lead sources are a low-sensitivity shared config list (just dropdown labels
// like "Website", "Referral"), so any authenticated user can read them —
// there's no dedicated write endpoint yet, only the lazy first-fetch seed in
// lead.service.js#listLeadSources.
const leadSourceRouter = Router();

leadSourceRouter.get("/", authenticate, getSources);

export { leadSourceRouter };
