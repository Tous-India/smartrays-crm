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
import { withProofs } from "./paymentProof.js";
import { customerNamesById } from "../customer/deletedCustomerLabel.js";

export const create = asyncWrapper(async (req, res) => {
  const payment = await createPayment(req.body, req.user, req.file);

  const [sent] = await withProofs([payment], req.user);
  res.status(201).json(new ApiResponse(201, sent, "Payment recorded successfully"));
});

export const list = asyncWrapper(async (req, res) => {
  const { from, to, page, limit } = req.query;
  const result = await listPayments({ from, to, page, limit });
  // The customer's name rides along, a deleted one marked (18 Dec 2026): the
  // web's customer list no longer holds it.
  const names = await customerNamesById(result.items.map((payment) => payment.customerId));
  const items = (await withProofs(result.items, req.user)).map((payment) => ({ ...payment, customerName: payment.customerId ? names.get(String(payment.customerId)) ?? null : null }));

  res.status(200).json(new ApiResponse(200, { ...result, items }, "Payments fetched successfully"));
});

export const update = asyncWrapper(async (req, res) => {
  const payment = await updatePayment(req.params.id, req.body, req.user);

  const [sent] = await withProofs([payment], req.user);
  res.status(200).json(new ApiResponse(200, sent, "Payment updated successfully"));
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

  res.status(200).json(new ApiResponse(200, await withProofs(payments, req.user), "Deleted payments fetched successfully"));
});

export const restore = asyncWrapper(async (req, res) => {
  const payment = await restorePayment(req.params.id, req.body?.reason, req.user);

  const [sent] = await withProofs([payment], req.user);
  res.status(200).json(new ApiResponse(200, sent, "Payment restored successfully"));
});
