import asyncWrapper from "../../utils/asyncWrapper.js";
import ApiResponse from "../../utils/ApiResponse.js";
import {
  createPayment,
  listPayments,
  updatePayment,
  softDeletePayment,
  getPaymentAuditLog,
  restorePayment,
  listDeletedPayments,
} from "./payment.service.js";
import { withProof } from "./paymentProof.js";

export const create = asyncWrapper(async (req, res) => {
  const payment = await createPayment(req.body, req.user, req.file);

  res.status(201).json(new ApiResponse(201, withProof(payment), "Payment recorded successfully"));
});

export const list = asyncWrapper(async (req, res) => {
  const { from, to, page, limit } = req.query;
  const result = await listPayments({ from, to, page, limit });

  res.status(200).json(new ApiResponse(200, { ...result, items: result.items.map(withProof) }, "Payments fetched successfully"));
});

export const update = asyncWrapper(async (req, res) => {
  const payment = await updatePayment(req.params.id, req.body, req.user);

  res.status(200).json(new ApiResponse(200, withProof(payment), "Payment updated successfully"));
});

export const remove = asyncWrapper(async (req, res) => {
  await softDeletePayment(req.params.id, req.body.reason, req.user);

  res.status(200).json(new ApiResponse(200, null, "Payment deleted successfully"));
});

export const getAuditLog = asyncWrapper(async (req, res) => {
  const entries = await getPaymentAuditLog(req.params.id);

  res.status(200).json(new ApiResponse(200, entries, "Payment audit log fetched successfully"));
});

export const listDeleted = asyncWrapper(async (req, res) => {
  const payments = await listDeletedPayments();

  res.status(200).json(new ApiResponse(200, payments.map(withProof), "Deleted payments fetched successfully"));
});

export const restore = asyncWrapper(async (req, res) => {
  const payment = await restorePayment(req.params.id, req.body?.reason, req.user);

  res.status(200).json(new ApiResponse(200, withProof(payment), "Payment restored successfully"));
});
