import asyncWrapper from "../../utils/asyncWrapper.js";
import ApiResponse from "../../utils/ApiResponse.js";
import {
  listProjects,
  getProjectDetail,
  updateProjectTeam,
  createProject,
  updateProject,
  addReceipt,
  addProjectExpense,
  customerMoney,
  runProjectDueReminders,
  deleteProject,
  listDeletedProjects,
  restoreProject,
  forViewer,
} from "./project.service.js";

export const list = asyncWrapper(async (req, res) => {
  const projects = await listProjects(req.user, req.query);

  const shown = projects.map((project) => forViewer(project, req.user));

  res.status(200).json(new ApiResponse(200, shown, "Projects fetched successfully"));
});

export const getOne = asyncWrapper(async (req, res) => {
  const project = await getProjectDetail(req.params.id, req.user);

  res.status(200).json(new ApiResponse(200, forViewer(project, req.user), "Project fetched successfully"));
});

export const updateTeam = asyncWrapper(async (req, res) => {
  const project = await updateProjectTeam(req.params.id, req.body, req.user);

  res.status(200).json(new ApiResponse(200, project, "Project team updated successfully"));
});

export const create = asyncWrapper(async (req, res) => {
  const project = await createProject(req.body || {}, req.user);

  res.status(201).json(new ApiResponse(201, project, "Project created"));
});

export const update = asyncWrapper(async (req, res) => {
  const project = await updateProject(req.params.id, req.body || {}, req.user);

  res.status(200).json(new ApiResponse(200, forViewer(project, req.user), "Project saved"));
});

export const receipt = asyncWrapper(async (req, res) => {
  const project = await addReceipt(req.params.id, req.body || {}, req.user, req.file);

  res.status(201).json(new ApiResponse(201, project, "Payment received added"));
});

export const expense = asyncWrapper(async (req, res) => {
  const project = await addProjectExpense(req.params.id, req.body || {}, req.user);

  res.status(201).json(new ApiResponse(201, project, "Project expense added"));
});

export const byCustomer = asyncWrapper(async (req, res) => {
  const rows = await customerMoney(req.user, req.query);

  res.status(200).json(new ApiResponse(200, rows, "Customer payments fetched"));
});

export const remove = asyncWrapper(async (req, res) => {
  await deleteProject(req.params.id, req.user);

  res.status(200).json(new ApiResponse(200, null, "Project deleted"));
});

export const listDeleted = asyncWrapper(async (req, res) => {
  const projects = await listDeletedProjects();

  res.status(200).json(new ApiResponse(200, projects, "Deleted projects fetched"));
});

export const restore = asyncWrapper(async (req, res) => {
  const project = await restoreProject(req.params.id, req.user);

  res.status(200).json(new ApiResponse(200, project, "Project restored"));
});

export const dueReminders = asyncWrapper(async (req, res) => {
  const result = await runProjectDueReminders();

  res.status(200).json(new ApiResponse(200, result, "Project due reminders run"));
});
