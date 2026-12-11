import apiClient from "../../../api/apiClient";
import { sendOnce } from "../../../api/sendOnce";
import { API_PATHS } from "../../../constants/api.constants";

/**
 * Customer complaints (2026-10-23) — the web's /complaints endpoints over
 * Bearer auth. Which complaints come back is the server's decision
 * (assigners: all; anyone else: the ones assigned to them).
 */

const MULTIPART = { headers: { "Content-Type": "multipart/form-data" } };

/** `GET /complaints` — unassigned first, then newest. */
export function listComplaints() {
  return apiClient.get(API_PATHS.COMPLAINTS);
}

/**
 * `POST /complaints` (2026-12-11) — a complaint added by staff: admin or the
 * Service department. `complaintSource` is required; a customer from the
 * list (`customerId`) or a typed name. Sent with an Idempotency-Key.
 */
export function createComplaint(body, { requestKey } = {}) {
  return sendOnce((config) => apiClient.post(API_PATHS.COMPLAINTS, body, config), requestKey);
}

/** `GET /complaints/customer-options?search=` — up to 10 customers by name (2+ letters). */
export function searchComplaintCustomers(search) {
  return apiClient.get(`${API_PATHS.COMPLAINTS}/customer-options`, { params: { search } });
}

/** `GET /complaints/:id` — everything about one; 404 when out of scope. */
export function getComplaint(ticketId) {
  return apiClient.get(`${API_PATHS.COMPLAINTS}/${ticketId}`);
}

/** `GET /complaints/assignees` — every active staff member (assigners only). */
export function listComplaintAssignees() {
  return apiClient.get(`${API_PATHS.COMPLAINTS}/assignees`);
}

/** `PATCH /complaints/:id/assign` — technician, priority, visit date ("YYYY-MM-DD"). */
export function assignComplaint(ticketId, { assignedToId, priority, visitDate }) {
  return apiClient.patch(`${API_PATHS.COMPLAINTS}/${ticketId}/assign`, { assignedToId, priority, visitDate });
}

/** `PATCH /complaints/:id/status` — on_the_way, working or resolved; forward only. */
export function changeComplaintStatus(ticketId, status, note, { requestKey } = {}) {
  return sendOnce((config) => apiClient.patch(`${API_PATHS.COMPLAINTS}/${ticketId}/status`, note ? { status, note } : { status }, config), requestKey);
}

/** `POST /complaints/:id/photos` — one live-camera photo. */
export function addComplaintPhoto(ticketId, photoUri, { requestKey } = {}) {
  const buildForm = () => {
    const form = new FormData();
    form.append("photo", { uri: photoUri, name: "complaint.jpg", type: "image/jpeg" });
    return form;
  };
  return sendOnce((config) => apiClient.post(`${API_PATHS.COMPLAINTS}/${ticketId}/photos`, buildForm(), { ...config, headers: { ...config.headers, ...MULTIPART.headers } }), requestKey);
}

/** `POST /complaints/:id/send-back` — back to the assigners, unassigned, with a reason. */
export function sendComplaintBack(ticketId, reason) {
  return apiClient.post(`${API_PATHS.COMPLAINTS}/${ticketId}/send-back`, { reason });
}

/** `PATCH /complaints/:id/customer` — an unknown caller is that customer (assigners). */
export function linkComplaintCustomer(ticketId, customerId) {
  return apiClient.patch(`${API_PATHS.COMPLAINTS}/${ticketId}/customer`, { customerId });
}

/** `POST /complaints/:id/save-contact` — the caller's number becomes the customer's contact. */
export function saveComplaintContact(ticketId) {
  return apiClient.post(`${API_PATHS.COMPLAINTS}/${ticketId}/save-contact`);
}
