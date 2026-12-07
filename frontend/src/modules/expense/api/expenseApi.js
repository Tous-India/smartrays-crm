import apiClient from "../../../services/apiClient";

/** Expenses (2026-12-07) — /api/v1/expenses. */

export function listExpenses(filters) {
  return apiClient.get("/expenses", { params: filters });
}

export function getExpense(expenseId) {
  return apiClient.get(`/expenses/${expenseId}`);
}

export function getLinkOptions() {
  return apiClient.get("/expenses/link-options");
}

export function getMoneySummary(range) {
  return apiClient.get("/expenses/summary", { params: range });
}

/** A claim (receipt required) or a company expense, as multipart. */
function toFormData(values, receiptFile) {
  const form = new FormData();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") form.append(key, value);
  });
  if (receiptFile) form.append("receipt", receiptFile);
  return form;
}

export function submitClaim(values, receiptFile) {
  return apiClient.post("/expenses/claims", toFormData(values, receiptFile));
}

export function recordExpense(values, receiptFile) {
  return apiClient.post("/expenses", toFormData(values, receiptFile));
}

export function approveExpense(expenseId) {
  return apiClient.post(`/expenses/${expenseId}/approve`);
}

export function rejectExpense(expenseId, reason) {
  return apiClient.post(`/expenses/${expenseId}/reject`, { reason });
}

export function markPaidBack(expenseId) {
  return apiClient.post(`/expenses/${expenseId}/paid-back`);
}

export function deleteExpense(expenseId, reason) {
  return apiClient.delete(`/expenses/${expenseId}`, { data: { reason } });
}
