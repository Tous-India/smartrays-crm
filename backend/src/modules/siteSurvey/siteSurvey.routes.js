import { Router } from "express";
import multer from "multer";
import authenticate from "../../middlewares/authenticate.middleware.js";
import idempotency from "../../middlewares/idempotency.middleware.js";
import ApiError from "../../utils/ApiError.js";
import { list, getOne, create, update, removeRoofPhoto } from "./siteSurvey.controller.js";

/**
 * Site surveys (11 Dec 2026) — /api/v1/site-surveys. No permission keys of
 * their own: a survey follows its lead or customer (leads.view /
 * customers.view and that module's scope), plus the field staff who did a
 * visit there — all decided in siteSurvey.service.js, which knows the record.
 *
 * POST and PATCH take JSON, or multipart/form-data with an optional
 * `roofPhoto` file (the app sends one request). POST honours the
 * Idempotency-Key header, so the app can retry it safely.
 */
const siteSurveyRouter = Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1 } }).single("roofPhoto");
function receiveRoofPhoto(req, res, next) {
  upload(req, res, (error) => {
    if (!error) return next();
    if (error.code === "LIMIT_FILE_SIZE") return next(new ApiError(400, "That photo is too large."));
    return next(new ApiError(400, "The roof photo could not be read. Please take it again."));
  });
}

siteSurveyRouter.get("/", authenticate, list);
siteSurveyRouter.post("/", authenticate, idempotency, receiveRoofPhoto, create);
siteSurveyRouter.get("/:id", authenticate, getOne);
siteSurveyRouter.patch("/:id", authenticate, receiveRoofPhoto, update);
siteSurveyRouter.delete("/:id/roof-photo", authenticate, removeRoofPhoto);

export default siteSurveyRouter;
