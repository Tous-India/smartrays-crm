import asyncWrapper from "../../utils/asyncWrapper.js";
import ApiResponse from "../../utils/ApiResponse.js";
import {
  submitClaim,
  recordExpense,
  listExpenses,
  getExpense,
  approveExpense,
  rejectExpense,
  markPaidBack,
  deleteExpense,
  moneySummary,
  getLinkOptions,
} from "./expense.service.js";

export const claim = asyncWrapper(async (req, res) => {
  const result = await submitClaim(req.body, req.file, req.user);
  res.status(201).json(new ApiResponse(201, result, "Claim sent for approval"));
});

export const record = asyncWrapper(async (req, res) => {
  const result = await recordExpense(req.body, req.file, req.user);
  res.status(201).json(new ApiResponse(201, result, "Expense recorded"));
});

export const list = asyncWrapper(async (req, res) => {
  const result = await listExpenses(req.query, req.user);
  res.status(200).json(new ApiResponse(200, result, "Expenses fetched successfully"));
});

export const getOne = asyncWrapper(async (req, res) => {
  const result = await getExpense(req.params.id, req.user);
  res.status(200).json(new ApiResponse(200, result, "Expense fetched successfully"));
});

export const approve = asyncWrapper(async (req, res) => {
  const result = await approveExpense(req.params.id, req.user);
  res.status(200).json(new ApiResponse(200, result, "Claim approved"));
});

export const reject = asyncWrapper(async (req, res) => {
  const result = await rejectExpense(req.params.id, req.body, req.user);
  res.status(200).json(new ApiResponse(200, result, "Claim rejected"));
});

export const paidBack = asyncWrapper(async (req, res) => {
  const result = await markPaidBack(req.params.id, req.user);
  res.status(200).json(new ApiResponse(200, result, "Marked as paid back"));
});

export const remove = asyncWrapper(async (req, res) => {
  await deleteExpense(req.params.id, req.body || {}, req.user);
  res.status(200).json(new ApiResponse(200, null, "Expense removed"));
});

export const summary = asyncWrapper(async (req, res) => {
  const result = await moneySummary(req.query, req.user);
  res.status(200).json(new ApiResponse(200, result, "Money In vs Out fetched successfully"));
});

export const linkOptions = asyncWrapper(async (req, res) => {
  const result = await getLinkOptions(req.user);
  res.status(200).json(new ApiResponse(200, result, "Link options fetched successfully"));
});
