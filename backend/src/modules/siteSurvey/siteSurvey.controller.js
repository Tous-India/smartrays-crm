import asyncWrapper from "../../utils/asyncWrapper.js";
import ApiResponse from "../../utils/ApiResponse.js";
import { listSiteSurveys, getSiteSurvey, createSiteSurvey, updateSiteSurvey, removeSiteSurveyRoofPhoto } from "./siteSurvey.service.js";

export const list = asyncWrapper(async (req, res) => {
  const surveys = await listSiteSurveys(req.query, req.user);
  res.status(200).json(new ApiResponse(200, surveys, "Surveys fetched successfully"));
});

export const getOne = asyncWrapper(async (req, res) => {
  const survey = await getSiteSurvey(req.params.id, req.user);
  res.status(200).json(new ApiResponse(200, survey, "Survey fetched successfully"));
});

export const create = asyncWrapper(async (req, res) => {
  const survey = await createSiteSurvey(req.body || {}, req.file, req.user);
  res.status(201).json(new ApiResponse(201, survey, "Survey saved"));
});

export const update = asyncWrapper(async (req, res) => {
  const survey = await updateSiteSurvey(req.params.id, req.body || {}, req.file, req.user);
  res.status(200).json(new ApiResponse(200, survey, "Survey updated"));
});

export const removeRoofPhoto = asyncWrapper(async (req, res) => {
  const survey = await removeSiteSurveyRoofPhoto(req.params.id, req.user);
  res.status(200).json(new ApiResponse(200, survey, "Roof photo removed"));
});
