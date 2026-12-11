import apiClient from "../../../services/apiClient";

/**
 * Site surveys (11 Dec 2026) — /site-surveys. Who may see or change one is
 * the server's decision (it follows the lead/customer and the visit).
 */
export function listSiteSurveys(params) {
  return apiClient.get("/site-surveys", { params });
}

export function getSiteSurvey(id) {
  return apiClient.get(`/site-surveys/${id}`);
}

/** JSON when there is no photo; multipart (field `roofPhoto`) when there is. */
function toBody(values, roofPhoto) {
  if (!roofPhoto) return values;
  const form = new FormData();
  Object.entries(values).forEach(([key, value]) => {
    // An emptied field is sent as "" so the server clears it.
    if (value !== undefined) form.append(key, value === null ? "" : String(value));
  });
  form.append("roofPhoto", roofPhoto);
  return form;
}

export function createSiteSurvey(values, roofPhoto) {
  return apiClient.post("/site-surveys", toBody(values, roofPhoto));
}

export function updateSiteSurvey(id, values, roofPhoto) {
  return apiClient.patch(`/site-surveys/${id}`, toBody(values, roofPhoto));
}

export function removeSiteSurveyRoofPhoto(id) {
  return apiClient.delete(`/site-surveys/${id}/roof-photo`);
}
