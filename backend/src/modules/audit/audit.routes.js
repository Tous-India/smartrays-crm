import { Router } from "express";
import authenticate from "../../middlewares/authenticate.middleware.js";
import { requireAdmin } from "../../middlewares/authorize.middleware.js";
import { list } from "./audit.controller.js";

// Who created / edited / deleted / restored what (14 Dec 2026). The admin
// ROLE only — `requireAdmin`, not a permission-template action, so no
// template can hand the log to anyone else.
const auditRouter = Router();

auditRouter.get("/", authenticate, requireAdmin, list);

export default auditRouter;
