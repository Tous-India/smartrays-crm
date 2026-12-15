import asyncWrapper from "../../utils/asyncWrapper.js";
import ApiResponse from "../../utils/ApiResponse.js";
import ApiError from "../../utils/ApiError.js";
import { createAMC, listAMC, updateAMC, renewAMC, listCleaningStaffOptions, getAMCVisits } from "./amc.service.js";
import { getAmcSettings, saveAmcSettings } from "./amcSettings.model.js";
import { runAmcDailyJobs } from "./amcReminders.service.js";

export const create = asyncWrapper(async (req, res) => {
  const amc = await createAMC(req.body, req.user);

  res.status(201).json(new ApiResponse(201, amc, "AMC record created successfully"));
});

export const list = asyncWrapper(async (req, res) => {
  const records = await listAMC(req.user, {
    customerId: req.query.customerId,
    // Any truthy string except "false" — the frontend sends `true`.
    expiringSoon: req.query.expiringSoon === "true" || req.query.expiringSoon === true,
    // AMC tab (2026-12-11): ?status=active|expired; anything else = all.
    status: ["active", "expired"].includes(req.query.status) ? req.query.status : undefined,
  });

  res.status(200).json(new ApiResponse(200, records, "AMC records fetched successfully"));
});

export const update = asyncWrapper(async (req, res) => {
  const amc = await updateAMC(req.params.id, req.body, req.user);

  res.status(200).json(new ApiResponse(200, amc, "AMC record updated successfully"));
});

export const renew = asyncWrapper(async (req, res) => {
  const amc = await renewAMC(req.params.id, req.body, req.user);

  res.status(201).json(new ApiResponse(201, amc, "AMC renewed successfully"));
});

export const visits = asyncWrapper(async (req, res) => {
  const history = await getAMCVisits(req.params.id, req.user);

  res.status(200).json(new ApiResponse(200, history, "AMC visits fetched successfully"));
});

export const cleaningStaff = asyncWrapper(async (req, res) => {
  const people = await listCleaningStaffOptions();

  res.status(200).json(new ApiResponse(200, people, "Staff fetched successfully"));
});

export const getSettings = asyncWrapper(async (req, res) => {
  res.status(200).json(new ApiResponse(200, await getAmcSettings(), "AMC settings fetched successfully"));
});

export const putSettings = asyncWrapper(async (req, res) => {
  if (typeof req.body?.autoScheduleCleaning !== "boolean") {
    throw new ApiError(400, "autoScheduleCleaning must be true or false");
  }
  const settings = await saveAmcSettings({ autoScheduleCleaning: req.body.autoScheduleCleaning }, req.user._id);

  res.status(200).json(new ApiResponse(200, settings, "AMC settings saved"));
});

export const runDailyJobs = asyncWrapper(async (req, res) => {
  const summary = await runAmcDailyJobs();

  res.status(200).json(new ApiResponse(200, summary, "AMC reminders checked"));
});
