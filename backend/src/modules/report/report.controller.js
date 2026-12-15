import asyncWrapper from "../../utils/asyncWrapper.js";
import ApiResponse from "../../utils/ApiResponse.js";
import { generateReport } from "./report.service.js";
import { getLeadDetailReport } from "./leadDetail.service.js";

const REPORT_CONTENT_TYPES = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  zip: "application/zip",
};

export const generate = asyncWrapper(async (req, res) => {
  const { module, filters } = req.body;
  const format = req.body.format || (module === "payslips" ? "zip" : "xlsx");

  const buffer = await generateReport({ module, filters: filters || {}, format }, req.user);

  res.setHeader("Content-Type", REPORT_CONTENT_TYPES[format]);
  res.setHeader("Content-Disposition", `attachment; filename=${module}-report.${format}`);
  res.status(200).send(buffer);
});

/** GET /reports/lead-detail — the lead detailed report as data (11 Dec 2026). */
export const leadDetail = asyncWrapper(async (req, res) => {
  const report = await getLeadDetailReport(req.query, req.user);
  res.status(200).json(new ApiResponse(200, report, "Lead report fetched successfully"));
});
