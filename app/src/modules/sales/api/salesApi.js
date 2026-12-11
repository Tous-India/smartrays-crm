import apiClient from "../../../api/apiClient";
import { sendOnce } from "../../../api/sendOnce";
import { API_PATHS } from "../../../constants/api.constants";

/**
 * Leads and customers (2026-12-10, app redesign phase B) — the web's own
 * endpoints over Bearer auth. Which records come back, and who may change
 * them, is the server's decision (leads.* / customers.* permissions and the
 * owner/team scope); the app only hides buttons the server would refuse.
 */

/** `GET /leads` — newest first; filters: search, status, followUp, clientType. */
export function listLeads(filters = {}) {
  const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
  return apiClient.get(API_PATHS.LEADS, { params });
}

/** `GET /leads/:id` — 404 when out of scope. */
export function getLead(leadId) {
  return apiClient.get(`${API_PATHS.LEADS}/${leadId}`);
}

/** `POST /leads` — name and clientType are required; the owner is the caller. */
export function createLead(payload, { requestKey } = {}) {
  return sendOnce((config) => apiClient.post(API_PATHS.LEADS, payload, config), requestKey);
}

/** `PATCH /leads/:id/status` — lostReason is required for "lost". */
export function changeLeadStatus(leadId, status, lostReason) {
  return apiClient.patch(`${API_PATHS.LEADS}/${leadId}/status`, status === "lost" ? { status, lostReason } : { status });
}

/** `PATCH /leads/:id/hot` — flips the hot flag. */
export function toggleLeadHot(leadId) {
  return apiClient.patch(`${API_PATHS.LEADS}/${leadId}/hot`);
}

/** `GET /leads/:id/calls` — newest first. */
export function listLeadCalls(leadId) {
  return apiClient.get(`${API_PATHS.LEADS}/${leadId}/calls`);
}

/** `POST /leads/:id/calls` — outcome is connected / no_answer / voicemail / callback. */
export function logLeadCall(leadId, { outcome, notes, calledAt = new Date().toISOString() }, { requestKey } = {}) {
  return sendOnce((config) => apiClient.post(`${API_PATHS.LEADS}/${leadId}/calls`, { calledAt, outcome, notes: notes || undefined }, config), requestKey);
}

/** `GET /customers` — newest first, each with its primary contact; filters: search, status. */
export function listCustomers(filters = {}) {
  const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
  return apiClient.get(API_PATHS.CUSTOMERS, { params });
}

/** `GET /customers/:id`. */
export function getCustomer(customerId) {
  return apiClient.get(`${API_PATHS.CUSTOMERS}/${customerId}`);
}

/** `GET /customers/:id/contacts` — primary first. */
export function listCustomerContacts(customerId) {
  return apiClient.get(`${API_PATHS.CUSTOMERS}/${customerId}/contacts`);
}

/** `GET /customers/:id/payments` — `{ items, total }`, newest first (read only here). */
export function listCustomerPayments(customerId) {
  return apiClient.get(`${API_PATHS.CUSTOMERS}/${customerId}/payments`);
}

// --- Leads, the rest of the web's actions (2026-12-11, app parity B2) ---------

/**
 * `PATCH /leads/:id` — any of the web form's fields (edit, follow-up, notes,
 * owner). The server ignores `ownerId` from a sales associate, as on the web.
 * One plain attempt: this route has no repeat guard on the server.
 */
export function updateLead(leadId, payload) {
  return apiClient.patch(`${API_PATHS.LEADS}/${leadId}`, payload);
}

/** `POST /leads/:id/convert` — makes the customer; projectManagerId is required. */
export function convertLead(leadId, payload) {
  return apiClient.post(`${API_PATHS.LEADS}/${leadId}/convert`, payload);
}

/** `POST /customers/:id/contracts` — the web's first contract after a conversion. */
export function createCustomerContract(customerId, payload) {
  return apiClient.post(`${API_PATHS.CUSTOMERS}/${customerId}/contracts`, payload);
}

/** `GET /lead-sources` — `[{ _id, name }]`, the web's Source list. */
export function listLeadSources() {
  return apiClient.get(API_PATHS.LEAD_SOURCES);
}
