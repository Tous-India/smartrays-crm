import asyncWrapper from "../../utils/asyncWrapper.js";
import ApiResponse from "../../utils/ApiResponse.js";
import {
  checkIn as checkInEmployee,
  checkOut as checkOutEmployee,
  breakIn as breakInEmployee,
  breakOut as breakOutEmployee,
  getMyAttendance,
  recordHeartbeat,
  getTeamAttendance,
  adjustAttendance,
  markAttendanceStatus,
  runAttendanceRetention,
  remindAllOverdueOpenShifts,
  createManualAttendance,
} from "./attendance.service.js";
import { generateReport } from "../report/report.service.js";

// A photo can arrive as a multipart file (req.file, via multer) or as a
// base64 data URI string in a JSON body (req.body.photo) — §7.4 accepts
// either. attendance.validation.js normalizes req.body.coords for both
// transports; this just picks whichever photo source is actually present.
function extractPhoto(req) {
  if (req.file) {
    return req.file.buffer;
  }

  return req.body.photo || null;
}

// What the phone says about itself (2026-12-11), all optional — an older app
// sends none of it. Multipart bodies carry strings, so booleans and numbers
// are read from either form. attendance.validation.js has already checked them.
function extractDeviceMeta(body) {
  const asBoolean = (value) => (value === true || value === "true" ? true : value === false || value === "false" ? false : undefined);
  const asInteger = (value) => (value === undefined || value === "" || value === null ? undefined : Number.parseInt(value, 10));

  // The app's ML Kit face check (already normalized, or absent). A count from
  // it fills `faceCount` when the plain field was not sent.
  const faceCheck = body.faceCheck || undefined;
  const faceCount = asInteger(body.faceCount);

  return {
    deviceId: typeof body.deviceId === "string" ? body.deviceId.slice(0, 120) : undefined,
    deviceTime: body.deviceTime || undefined,
    mocked: asBoolean(body.mocked),
    faceCount: Number.isInteger(faceCount) ? faceCount : faceCheck?.checked ? faceCheck.faces : undefined,
    faceCheck,
    lateReason: typeof body.lateReason === "string" ? body.lateReason.slice(0, 500) : undefined,
    earlyReason: typeof body.earlyReason === "string" ? body.earlyReason.slice(0, 500) : undefined,
  };
}

export const checkIn = asyncWrapper(async (req, res) => {
  const attendance = await checkInEmployee(req.user, req.body.coords, extractPhoto(req), extractDeviceMeta(req.body));

  res.status(201).json(new ApiResponse(201, attendance, "Checked in successfully"));
});

export const checkOut = asyncWrapper(async (req, res) => {
  const attendance = await checkOutEmployee(req.user, req.body.coords, extractPhoto(req), extractDeviceMeta(req.body));

  res.status(200).json(new ApiResponse(200, attendance, "Checked out successfully"));
});

export const breakIn = asyncWrapper(async (req, res) => {
  const attendance = await breakInEmployee(req.user, req.body.coords);

  res.status(200).json(new ApiResponse(200, attendance, "Break started"));
});

export const breakOut = asyncWrapper(async (req, res) => {
  const attendance = await breakOutEmployee(req.user, req.body.coords);

  res.status(200).json(new ApiResponse(200, attendance, "Break ended"));
});

export const heartbeat = asyncWrapper(async (req, res) => {
  const attendance = await recordHeartbeat(req.user._id);

  res.status(200).json(new ApiResponse(200, attendance, "Heartbeat recorded"));
});

export const myAttendance = asyncWrapper(async (req, res) => {
  const records = await getMyAttendance(req.user._id, req.query.month);

  res.status(200).json(new ApiResponse(200, records, "Attendance history fetched successfully"));
});

export const teamAttendance = asyncWrapper(async (req, res) => {
  const records = await getTeamAttendance(req.query.month, req.user);

  res.status(200).json(new ApiResponse(200, records, "Team attendance fetched successfully"));
});

export const adjust = asyncWrapper(async (req, res) => {
  const record = await adjustAttendance(req.params.id, req.body, req.user);

  res.status(200).json(new ApiResponse(200, record, "Attendance record updated successfully"));
});

/**
 * The today's-roster correction path (§7.4g, 2026-08-09) — changing a previous
 * MANUAL mark, e.g. Half Day to Full Day.
 *
 * A separate endpoint from `PATCH /:id` above, rather than a flag on it,
 * precisely so `manualRecordsOnly` cannot be omitted by a caller: this route
 * always passes it, and the service refuses any record carrying a real
 * check-in. Only `status` is accepted — the roster has no business editing
 * timestamps.
 */
export const correctRosterStatus = asyncWrapper(async (req, res) => {
  const record = await adjustAttendance(
    req.params.id,
    { status: req.body.status, reason: req.body.reason },
    req.user,
    { manualRecordsOnly: true }
  );

  res.status(200).json(new ApiResponse(200, record, "Attendance updated"));
});

export const createManual = asyncWrapper(async (req, res) => {
  const record = await createManualAttendance(req.body, req.user);

  res.status(201).json(new ApiResponse(201, record, "Attendance record created successfully"));
});

export const markStatus = asyncWrapper(async (req, res) => {
  const record = await markAttendanceStatus(req.body, req.user);

  res.status(201).json(new ApiResponse(201, record, "Attendance status marked successfully"));
});

const REPORT_CONTENT_TYPES = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

// Migrated onto the unified §7.11 dispatcher (Phase 8) — internally reuses
// generateAttendanceReport (unchanged) via generateReport, then streams the
// resulting buffer directly (2026-08-04 — Cloudinary's upload step was
// removed from the whole dispatcher, this endpoint included), same as
// POST /reports/generate with module: "attendance" would.
export const report = asyncWrapper(async (req, res) => {
  const { from, to } = req.query;
  const format = req.query.format || "xlsx";
  const buffer = await generateReport({ module: "attendance", filters: { from, to }, format }, req.user);

  res.setHeader("Content-Type", REPORT_CONTENT_TYPES[format]);
  res.setHeader("Content-Disposition", `attachment; filename=attendance-report.${format}`);
  res.status(200).send(buffer);
});

export const openShiftReminders = asyncWrapper(async (req, res) => {
  const summary = await remindAllOverdueOpenShifts();

  res.status(200).json(new ApiResponse(200, summary, "Open-shift reminder run complete"));
});

export const cleanup = asyncWrapper(async (req, res) => {
  const batchLimit = Number(req.body?.batchLimit) > 0 ? Number(req.body.batchLimit) : 200;
  const summary = await runAttendanceRetention({ batchLimit });

  res.status(200).json(new ApiResponse(200, summary, "Attendance retention run complete"));
});
