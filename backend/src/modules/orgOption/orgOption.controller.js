import asyncWrapper from "../../utils/asyncWrapper.js";
import ApiResponse from "../../utils/ApiResponse.js";
import { addDepartment, addDesignation, listOrgOptions } from "./orgOption.service.js";

export const list = asyncWrapper(async (req, res) => {
  const options = await listOrgOptions();

  res.status(200).json(new ApiResponse(200, options, "Designations and departments fetched successfully"));
});

export const createDesignation = asyncWrapper(async (req, res) => {
  const option = await addDesignation(req.body || {}, req.user);

  res.status(201).json(new ApiResponse(201, option, "Designation added"));
});

export const createDepartment = asyncWrapper(async (req, res) => {
  const option = await addDepartment(req.body || {}, req.user);

  res.status(201).json(new ApiResponse(201, option, "Department added"));
});
