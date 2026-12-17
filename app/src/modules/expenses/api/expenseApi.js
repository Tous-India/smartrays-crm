import apiClient from "../../../api/apiClient";
import { sendOnce } from "../../../api/sendOnce";
import { API_PATHS } from "../../../constants/api.constants";

/**
 * Expenses (2026-12-07). A claim goes up as multipart with the receipt photo
 * the in-app camera took; everything else is JSON. Every rule (amount, date,
 * who may approve) is the server's, and its refusal is shown as it says it.
 */
const MULTIPART = { headers: { "Content-Type": "multipart/form-data" } };

export function listMyExpenses() {
  return apiClient.get(API_PATHS.EXPENSES, { params: { scope: "own" } });
}

export function listTeamExpenses(status) {
  return apiClient.get(API_PATHS.EXPENSES, { params: { scope: "team", ...(status ? { status } : {}) } });
}

export function getLinkOptions() {
  return apiClient.get(`${API_PATHS.EXPENSES}/link-options`);
}

export function submitClaim({ receiptUri, ...values }, { requestKey } = {}) {
  const buildForm = () => {
    const form = new FormData();
    Object.entries(values).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") form.append(key, String(value));
    });
    form.append("receipt", { uri: receiptUri, name: "receipt.jpg", type: "image/jpeg" });
    return form;
  };
  return sendOnce((config) => apiClient.post(`${API_PATHS.EXPENSES}/claims`, buildForm(), { ...config, headers: { ...config.headers, ...MULTIPART.headers } }), requestKey);
}

export function approveExpense(expenseId) {
  return apiClient.post(`${API_PATHS.EXPENSES}/${expenseId}/approve`);
}

export function rejectExpense(expenseId, reason) {
  return apiClient.post(`${API_PATHS.EXPENSES}/${expenseId}/reject`, { reason });
}

export function withdrawClaim(expenseId) {
  return apiClient.delete(`${API_PATHS.EXPENSES}/${expenseId}`, { data: {} });
}
