import apiClient from "../../../api/apiClient";
import { sendOnce } from "../../../api/sendOnce";
import { API_PATHS } from "../../../constants/api.constants";

/**
 * Verified site visits (2026-10-22). A visit sits behind a Service; the app
 * finds it by the service id. Arrived, photos and Done are judged by the
 * server against the site's geofence — the app sends the fix and shows the
 * answer, including a refusal, in the server's words.
 */

/** `GET /visits?serviceId=` → the visit behind this service, or none. */
export async function findVisitForService(serviceId) {
  const response = await apiClient.get(API_PATHS.VISITS, { params: { serviceId } });
  return response.data.data[0] || null;
}

export function getVisit(visitId) {
  return apiClient.get(`${API_PATHS.VISITS}/${visitId}`);
}

export function arriveAtVisit(visitId, coords, { requestKey } = {}) {
  return sendOnce((config) => apiClient.post(`${API_PATHS.VISITS}/${visitId}/arrive`, { coords }, config), requestKey);
}

const MULTIPART = { headers: { "Content-Type": "multipart/form-data" } };

export function addVisitPhoto(visitId, { coords, photoUri, capturedAt }, { requestKey } = {}) {
  const buildForm = () => {
    const form = new FormData();
    form.append("photo", { uri: photoUri, name: "site.jpg", type: "image/jpeg" });
    form.append("coords", JSON.stringify(coords));
    form.append("capturedAt", capturedAt);
    return form;
  };
  return sendOnce((config) => apiClient.post(`${API_PATHS.VISITS}/${visitId}/photos`, buildForm(), { ...config, headers: { ...config.headers, ...MULTIPART.headers } }), requestKey);
}

export function completeVisit(visitId, { coords, notes }, { requestKey } = {}) {
  return sendOnce((config) => apiClient.post(`${API_PATHS.VISITS}/${visitId}/complete`, { coords, notes }, config), requestKey);
}

/**
 * `GET /visits?date=YYYY-MM-DD` — every visit due that day that the caller
 * may see (their own; a manager's team; everyone for an admin), each with
 * its status, customer, assignee and photo count (2026-12-10, redesign C).
 */
export function listVisitsForDay(date) {
  return apiClient.get(API_PATHS.VISITS, { params: { date } });
}
