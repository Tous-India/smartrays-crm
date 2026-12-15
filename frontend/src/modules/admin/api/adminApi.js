import apiClient from "../../../services/apiClient";

/**
 * The admin's Audit log and Deleted items pages (14 Dec 2026). Every
 * endpoint here is `requireAdmin` on the server.
 */

// { items, total, page, limit } — newest first. Filters: entityType, action,
// actorId, entityId, from, to (YYYY-MM-DD), page, limit.
export function listAuditLog(params = {}) {
  const query = Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ""));
  return apiClient.get("/audit-log", { params: query });
}

export function listDeletedLeads() {
  return apiClient.get("/leads/deleted");
}

export function restoreLead(id) {
  return apiClient.post(`/leads/${id}/restore`);
}

export function listDeletedCustomers() {
  return apiClient.get("/customers/deleted");
}

export function restoreCustomer(id) {
  return apiClient.post(`/customers/${id}/restore`);
}

export function listDeletedProjects() {
  return apiClient.get("/projects/deleted");
}

export function restoreProject(id) {
  return apiClient.post(`/projects/${id}/restore`);
}

export function listDeletedPayments() {
  return apiClient.get("/payments/deleted");
}

export function restorePayment(id) {
  return apiClient.post(`/payments/${id}/restore`);
}

export function listDeletedUsers() {
  return apiClient.get("/users/deleted");
}

export function restoreUser(id) {
  return apiClient.post(`/users/${id}/restore`);
}
