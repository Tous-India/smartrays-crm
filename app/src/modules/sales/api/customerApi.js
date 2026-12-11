import apiClient from "../../../api/apiClient";
import { API_PATHS } from "../../../constants/api.constants";

/**
 * Changing a customer (2026-12-11, app B3) — the web's own endpoints, gated
 * by customers.edit on the server (and the owner/team scope). Reading a
 * customer is in salesApi.js.
 */

/** `PATCH /customers/:id` — only the fields sent change. */
export function updateCustomer(customerId, changes) {
  return apiClient.patch(`${API_PATHS.CUSTOMERS}/${customerId}`, changes);
}

/** `POST /customers/:id/contacts` — name is required. */
export function addCustomerContact(customerId, contact) {
  return apiClient.post(`${API_PATHS.CUSTOMERS}/${customerId}/contacts`, contact);
}

/** `PATCH /customers/:id/contacts/:contactId`. */
export function editCustomerContact(customerId, contactId, changes) {
  return apiClient.patch(`${API_PATHS.CUSTOMERS}/${customerId}/contacts/${contactId}`, changes);
}

/** `DELETE /customers/:id/contacts/:contactId`. */
export function removeCustomerContact(customerId, contactId) {
  return apiClient.delete(`${API_PATHS.CUSTOMERS}/${customerId}/contacts/${contactId}`);
}
