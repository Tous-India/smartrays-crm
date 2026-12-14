import asyncWrapper from "../../utils/asyncWrapper.js";
import ApiResponse from "../../utils/ApiResponse.js";
import ApiError from "../../utils/ApiError.js";
import {
  createLead,
  listLeads,
  getLeadCount,
  getLeadDetail,
  updateLead,
  deleteLead,
  bulkDeleteLeads,
  listDeletedLeads,
  restoreLead,
  changeLeadStatus,
  toggleHotFlag,
  logLeadCall,
  getLeadCallHistory,
  convertLeadToCustomer,
  listLeadSources,
  importLeadsFromFile,
  exportLeadsToExcel,
  createLeadFromWebsiteIntake,
} from "./lead.service.js";

export const create = asyncWrapper(async (req, res) => {
  const lead = await createLead(req.body, req.user);

  res.status(201).json(new ApiResponse(201, lead, "Lead created successfully"));
});

export const list = asyncWrapper(async (req, res) => {
  const leads = await listLeads(req.query, req.user);

  res.status(200).json(new ApiResponse(200, leads, "Leads fetched successfully"));
});

export const count = asyncWrapper(async (req, res) => {
  const total = await getLeadCount(req.query, req.user);

  res.status(200).json(new ApiResponse(200, { count: total }, "Lead count fetched successfully"));
});

export const getOne = asyncWrapper(async (req, res) => {
  const lead = await getLeadDetail(req.params.id, req.user);

  res.status(200).json(new ApiResponse(200, lead, "Lead fetched successfully"));
});

export const update = asyncWrapper(async (req, res) => {
  const lead = await updateLead(req.params.id, req.body, req.user);

  res.status(200).json(new ApiResponse(200, lead, "Lead updated successfully"));
});

export const remove = asyncWrapper(async (req, res) => {
  await deleteLead(req.params.id, req.user);

  res.status(200).json(new ApiResponse(200, null, "Lead deleted successfully"));
});

export const bulkRemove = asyncWrapper(async (req, res) => {
  const result = await bulkDeleteLeads(req.body, req.user);

  res.status(200).json(new ApiResponse(200, result, `${result.deletedCount} lead(s) deleted`));
});

export const listDeleted = asyncWrapper(async (req, res) => {
  const leads = await listDeletedLeads();

  res.status(200).json(new ApiResponse(200, leads, "Deleted leads fetched successfully"));
});

export const restore = asyncWrapper(async (req, res) => {
  const lead = await restoreLead(req.params.id, req.user);

  res.status(200).json(new ApiResponse(200, lead, "Lead restored successfully"));
});

export const changeStatus = asyncWrapper(async (req, res) => {
  const lead = await changeLeadStatus(req.params.id, req.body, req.user);

  res.status(200).json(new ApiResponse(200, lead, "Lead status updated successfully"));
});

export const toggleHot = asyncWrapper(async (req, res) => {
  const lead = await toggleHotFlag(req.params.id, req.user);

  res.status(200).json(new ApiResponse(200, lead, "Lead hot flag toggled successfully"));
});

export const logCall = asyncWrapper(async (req, res) => {
  const call = await logLeadCall(req.params.id, req.body, req.user);

  res.status(201).json(new ApiResponse(201, call, "Call logged successfully"));
});

export const getCallHistory = asyncWrapper(async (req, res) => {
  const calls = await getLeadCallHistory(req.params.id, req.user);

  res.status(200).json(new ApiResponse(200, calls, "Call history fetched successfully"));
});

export const convert = asyncWrapper(async (req, res) => {
  const customer = await convertLeadToCustomer(req.params.id, req.body, req.user);

  res.status(201).json(new ApiResponse(201, customer, "Lead converted to customer successfully"));
});

export const importLeads = asyncWrapper(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, "A CSV or Excel file is required");
  }

  const result = await importLeadsFromFile(req.file.buffer, req.file.originalname, req.user);

  res.status(201).json(new ApiResponse(201, result, "Leads imported"));
});

export const exportLeads = asyncWrapper(async (req, res) => {
  const buffer = await exportLeadsToExcel(req.query, req.user);

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader("Content-Disposition", "attachment; filename=leads-export.xlsx");
  res.status(200).send(buffer);
});

export const getSources = asyncWrapper(async (req, res) => {
  const sources = await listLeadSources();

  res.status(200).json(new ApiResponse(200, sources, "Lead sources fetched successfully"));
});

export const createFromWebsiteIntake = asyncWrapper(async (req, res) => {
  const lead = await createLeadFromWebsiteIntake(req.body);

  // 200, not 201, when the enquiry was added to the person's open lead.
  if (lead.$locals?.repeatEnquiry) {
    res.status(200).json(new ApiResponse(200, lead, "Repeat enquiry added to the existing lead"));
    return;
  }

  res.status(201).json(new ApiResponse(201, lead, "Lead created from website submission"));
});
