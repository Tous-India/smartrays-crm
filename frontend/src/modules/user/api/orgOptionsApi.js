import apiClient from "../../../services/apiClient";

/** `GET /org-options` — `{ designations, departments }`: built-ins first, then the admin's additions. */
export function getOrgOptions() {
  return apiClient.get("/org-options");
}

/** Admin: `POST /org-options/designations` — `{ name, suggestedRole? }`. */
export function addDesignation(payload) {
  return apiClient.post("/org-options/designations", payload);
}

/** Admin: `POST /org-options/departments` — `{ name }`. */
export function addDepartment(payload) {
  return apiClient.post("/org-options/departments", payload);
}
