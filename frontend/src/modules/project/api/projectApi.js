import apiClient from "../../../services/apiClient";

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

export function addProjectReceipt(projectId, payload) {
  return apiClient.post(`/projects/${projectId}/receipts`, payload);
}

export function addProjectExpense(projectId, payload) {
  return apiClient.post(`/projects/${projectId}/expenses`, payload);
}

export function getCustomerMoney(filters = {}) {
  return apiClient.get("/projects/customer-money", { params: filters });
}
