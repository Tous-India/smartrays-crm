import apiClient from "../../../services/apiClient";

/**
 * Lead detailed report (11 Dec 2026) — `GET /reports/lead-detail`. Its Excel
 * and PDF come from `POST /reports/generate` with module "leadDetail" and the
 * same filters (ReportDownloadButton).
 */
export function getLeadDetailReport(filters) {
  return apiClient.get("/reports/lead-detail", { params: filters });
}
