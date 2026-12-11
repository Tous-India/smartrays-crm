import apiClient from "../../../api/apiClient";
import { API_PATHS } from "../../../constants/api.constants";

/**
 * AMC contracts (2026-12-11, app B3) — the web's /amc endpoints over Bearer
 * auth. Which contracts come back is the server's decision (amc.view, scoped
 * by who owns the customer); renewing needs amc.edit, checked there too.
 */

/** `GET /amc` — soonest renewal first; filters: customerId, status, expiringSoon. */
export function listAmc(filters = {}) {
  const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
  return apiClient.get(API_PATHS.AMC, { params });
}

/**
 * `POST /amc/:id/renew` with no body: the server's own defaults — the new
 * term starts where this one ends, runs one year, same amount and cleaning
 * plan; this one is marked ended. Not retried by itself: the endpoint has no
 * Idempotency-Key support, and a repeat would be a second renewal.
 */
export function renewAmc(amcId) {
  return apiClient.post(`${API_PATHS.AMC}/${amcId}/renew`, {});
}

/** `GET /amc/settings` — `{ autoScheduleCleaning }`; read here, changed only by an admin on the web. */
export function getAmcSettings() {
  return apiClient.get(`${API_PATHS.AMC}/settings`);
}
