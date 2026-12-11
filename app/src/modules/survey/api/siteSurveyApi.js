import apiClient from "../../../api/apiClient";
import { sendOnce } from "../../../api/sendOnce";
import { API_PATHS } from "../../../constants/api.constants";

/**
 * Site surveys (11 Dec 2026) — /site-surveys. A survey belongs to a lead or a
 * customer (exactly one), optionally to the visit it came from. Who may see
 * or change one is the server's decision; each survey says `canEdit`.
 *
 * Saving sends one request: JSON, or multipart/form-data when a new roof
 * photo goes with it (field name `roofPhoto`). A new survey carries an
 * Idempotency-Key, so a retry on a weak connection never makes two.
 */

/** `GET /site-surveys?leadId=` | `?customerId=` | `?visitId=` — newest first. */
export function listSiteSurveys(filter) {
  return apiClient.get(API_PATHS.SITE_SURVEYS, { params: filter });
}

export function getSiteSurvey(surveyId) {
  return apiClient.get(`${API_PATHS.SITE_SURVEYS}/${surveyId}`);
}

const MULTIPART = { "Content-Type": "multipart/form-data" };

/** A FormData of the fields (booleans and numbers as text) plus the photo. */
export function surveyFormData(fields, photoUri) {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    form.append(name, value === null ? "" : String(value));
  }
  form.append("roofPhoto", { uri: photoUri, name: "roof.jpg", type: "image/jpeg" });
  return form;
}

function send(method, url, fields, photoUri, config) {
  if (!photoUri) {
    return apiClient[method](url, fields, config);
  }
  return apiClient[method](url, surveyFormData(fields, photoUri), { ...config, headers: { ...config.headers, ...MULTIPART } });
}

/** `POST /site-surveys` — with `requestKey` as the Idempotency-Key. */
export function createSiteSurvey(fields, { photoUri, requestKey } = {}) {
  return sendOnce((config) => send("post", API_PATHS.SITE_SURVEYS, fields, photoUri, config), requestKey);
}

/** `PATCH /site-surveys/:id` — only the fields sent change; a photo replaces the old one. */
export function updateSiteSurvey(surveyId, fields, { photoUri } = {}) {
  return send("patch", `${API_PATHS.SITE_SURVEYS}/${surveyId}`, fields, photoUri, {});
}

/** `DELETE /site-surveys/:id/roof-photo` */
export function removeSurveyRoofPhoto(surveyId) {
  return apiClient.delete(`${API_PATHS.SITE_SURVEYS}/${surveyId}/roof-photo`);
}
