import apiClient from "../../../services/apiClient";
import { paymentRequest } from "../../payment/utils/paymentRequest";

/** Projects tab (owner, Part 3, 2026-12-11). Every call resolves to the axios response. */
export function listProjects(filters = {}) {
  return apiClient.get("/projects", { params: filters });
}

export function getProject(projectId) {
  return apiClient.get(`/projects/${projectId}`);
}

export function createProject(payload) {
  return apiClient.post("/projects", payload);
}

export function updateProject(projectId, payload) {
  return apiClient.patch(`/projects/${projectId}`, payload);
}

/** Admin only: hides the project; Deleted items can bring it back. */
export function deleteProject(projectId) {
  return apiClient.delete(`/projects/${projectId}`);
}

export function addProjectReceipt(projectId, payload, { requestKey } = {}) {
  return apiClient.post(`/projects/${projectId}/receipts`, ...paymentRequest(payload, requestKey));
}

export function addProjectExpense(projectId, payload, { requestKey } = {}) {
  return apiClient.post(`/projects/${projectId}/expenses`, ...paymentRequest(payload, requestKey));
}

export function getCustomerMoney(filters = {}) {
  return apiClient.get("/projects/customer-money", { params: filters });
}
