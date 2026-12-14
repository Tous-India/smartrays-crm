import { Router } from "express";
import authenticate from "../../middlewares/authenticate.middleware.js";
import { requireAdmin } from "../../middlewares/authorize.middleware.js";
import { createDepartment, createDesignation, list } from "./orgOption.controller.js";

/**
 * Designations and departments (owner, 2026-12-14). Reading is open to any
 * signed-in user — it is picker data, like GET /team-types. Adding is the
 * admin's alone, the same plain role gate as account creation.
 */
const orgOptionRouter = Router();

orgOptionRouter.get("/", authenticate, list);
orgOptionRouter.post("/designations", authenticate, requireAdmin, createDesignation);
orgOptionRouter.post("/departments", authenticate, requireAdmin, createDepartment);

export default orgOptionRouter;
