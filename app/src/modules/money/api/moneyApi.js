import apiClient from "../../../api/apiClient";
import { API_PATHS } from "../../../constants/api.constants";
import { sendOnce } from "../../../api/sendOnce";

/**
 * Money on the phone (2026-12-10, app redesign phase D) — the web's own
 * endpoints. Payments are read here; recording, editing and deleting a
 * payment stay on the web with its audit trail.
 */

/** `GET /payments?from&to` — `{ items, total }`, newest first (payments.view). */
export function listPayments({ from, to } = {}) {
  return apiClient.get(API_PATHS.PAYMENTS, { params: { from, to } });
}

/** `GET /expenses/summary?from&to` — Money In vs Out (expenses.view_all + payments.view). */
export function getMoneySummary({ from, to } = {}) {
  return apiClient.get(`${API_PATHS.EXPENSES}/summary`, { params: { from, to } });
}

/** `GET /expenses?scope&status&from&to` — `{ items, totals }`; scope all / team. */
export function listExpenses({ scope, status, from, to } = {}) {
  const params = Object.fromEntries(Object.entries({ scope, status, from, to }).filter(([, value]) => value));
  return apiClient.get(API_PATHS.EXPENSES, { params });
}

/**
 * `GET /projects?status=ongoing|completed` — projects with their money
 * (total, received, pending, expenses, profit, overdue, dueDate). Read only
 * in the app (2026-12-11); entering money stays on the web.
 */
export function listProjects({ status } = {}) {
  return apiClient.get(API_PATHS.PROJECTS, { params: status ? { status } : {} });
}

/** `GET /projects/:id` — one project with its GST lines, receipts and expenses. */
export function getProject(projectId) {
  return apiClient.get(`${API_PATHS.PROJECTS}/${projectId}`);
}

/** `POST /expenses/:id/paid-back` — an approved claim's money handed back (expenses.record). */
export function markExpensePaidBack(expenseId) {
  return apiClient.post(`${API_PATHS.EXPENSES}/${expenseId}/paid-back`);
}

/**
 * 2026-12-11 (app parity B4): money entered from the phone, on the web's own
 * endpoints and with the same gates. The server works out every figure; the
 * answer is the project again, with its new money. `requestKey` (sendOnce.js):
 * the same entry sent again is recorded once.
 */

/**
 * `POST /projects/:id/receipts` — money received: `{ amount, date, paymentMode,
 * referenceNo, notes }` (payments.create), as a form when a proof photo goes
 * with it.
 */
export function addProjectReceipt(projectId, { amount, date, paymentMode, referenceNo, notes, proofUri }, { requestKey } = {}) {
  const fields = { amount, date, paymentMode, referenceNo, notes };
  const url = `${API_PATHS.PROJECTS}/${projectId}/receipts`;
  if (!proofUri) return sendOnce((config) => apiClient.post(url, fields, config), requestKey);

  const buildForm = () => {
    const form = new FormData();
    Object.entries(fields).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") form.append(key, String(value));
    });
    form.append("proof", { uri: proofUri, name: "proof.jpg", type: "image/jpeg" });
    return form;
  };
  return sendOnce((config) => apiClient.post(url, buildForm(), { ...config, headers: { ...config.headers, "Content-Type": "multipart/form-data" } }), requestKey);
}

/** `POST /projects/:id/expenses` — money spent on the project: `+ category, paidTo` (expenses.record). */
export function addProjectExpense(projectId, { amount, date, paymentMode, category, paidTo, notes }, { requestKey } = {}) {
  return sendOnce((config) => apiClient.post(`${API_PATHS.PROJECTS}/${projectId}/expenses`, { amount, date, paymentMode, category, paidTo, notes }, config), requestKey);
}

/** `GET /projects/customer-money` — every customer with their projects' money added up (payments.view). */
export function getCustomerMoney() {
  return apiClient.get(`${API_PATHS.PROJECTS}/customer-money`);
}
