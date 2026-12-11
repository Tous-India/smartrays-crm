import asyncWrapper from "../../utils/asyncWrapper.js";
import ApiResponse from "../../utils/ApiResponse.js";
import ApiError from "../../utils/ApiError.js";
import { generateExcelReport, generatePdfReport } from "../../services/report.service.js";
import {
  buildAttendanceExport,
  decideEarly,
  decideLate,
  getDayView,
  getLateReview,
  getMonthSheet,
  giveEarlyReason,
  giveLateReason,
  markByAdmin,
  readSettings,
  resetDevice,
  reviewSuspicion,
  updateSettings,
  approveSunday,
} from "./attendanceReview.service.js";

const ok = (res, data, message) => res.status(200).json(new ApiResponse(200, data, message));

export const lateReason = asyncWrapper(async (req, res) => ok(res, await giveLateReason(req.params.id, req.body.reason, req.user), "Reason saved"));

export const earlyReason = asyncWrapper(async (req, res) => ok(res, await giveEarlyReason(req.params.id, req.body.reason, req.user), "Reason saved"));

export const lateDecision = asyncWrapper(async (req, res) => ok(res, await decideLate(req.params.id, req.body.decision, req.user), "Decision saved"));

export const earlyDecision = asyncWrapper(async (req, res) => ok(res, await decideEarly(req.params.id, req.body.decision, req.user), "Decision saved"));

export const suspicionReview = asyncWrapper(async (req, res) => ok(res, await reviewSuspicion(req.params.id, req.body, req.user), "Review saved"));

export const sundayApprove = asyncWrapper(async (req, res) => ok(res, await approveSunday(req.params.id, req.user), "Comp-off added"));

export const adminMark = asyncWrapper(async (req, res) => {
  const record = await markByAdmin(req.body, req.user);

  res.status(201).json(new ApiResponse(201, record, "Attendance marked"));
});

export const dayView = asyncWrapper(async (req, res) => ok(res, await getDayView(req.query, req.user), "Attendance for the day"));

export const monthSheet = asyncWrapper(async (req, res) => ok(res, await getMonthSheet(req.query, req.user), "Monthly sheet"));

export const lateReview = asyncWrapper(async (req, res) => ok(res, await getLateReview(req.query, req.user), "Lates for the month"));

export const getSettings = asyncWrapper(async (req, res) => ok(res, await readSettings(), "Attendance settings"));

export const putSettings = asyncWrapper(async (req, res) => ok(res, await updateSettings(req.body, req.user), "Attendance settings saved"));

export const resetUserDevice = asyncWrapper(async (req, res) => ok(res, await resetDevice(req.params.id, req.user), "Phone reset"));

const CONTENT_TYPES = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
};

export const exportAttendance = asyncWrapper(async (req, res) => {
  const format = req.query.format || "xlsx";

  if (!CONTENT_TYPES[format]) {
    throw new ApiError(400, "format must be xlsx or pdf");
  }

  const table = await buildAttendanceExport(req.query, req.user);
  const buffer =
    format === "pdf"
      ? await generatePdfReport(table)
      : await generateExcelReport({ sheetName: "Attendance", columns: table.columns.map(({ header, key, width }) => ({ header, key, width: Math.max(10, width * 8) })), rows: table.rows });
  const name = `attendance-${req.query.scope}-${req.query.date || req.query.month || "report"}.${format}`;

  res.setHeader("Content-Type", CONTENT_TYPES[format]);
  res.setHeader("Content-Disposition", `attachment; filename=${name}`);
  res.status(200).send(Buffer.from(buffer));
});
