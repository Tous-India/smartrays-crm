import apiClient from "../../../services/apiClient";

/** Verified site visits (2026-10-22) — /visits. Scope is the server's (Services rules). */
export function listVisits(date) {
  return apiClient.get("/visits", { params: { date } });
}

export function getVisit(id) {
  return apiClient.get(`/visits/${id}`);
}

export function createVisit(payload) {
  return apiClient.post("/visits", payload);
}

/** Customers the caller may send someone to (owner or project manager in their team). */
export function listVisitCustomers() {
  return apiClient.get("/visits/customer-options");
}

/** Who the caller may assign work to — the Services picker (services.create). */
export function listVisitAssignees() {
  return apiClient.get("/services/assignees");
}

/** New leads the caller may send someone to (11 Dec 2026): their open, not-yet-converted leads. */
export function listVisitLeads() {
  return apiClient.get("/visits/lead-options");
}
