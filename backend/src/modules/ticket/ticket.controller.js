import { runProjectDueReminders } from "../project/project.service.js";
import { runAmcDailyJobs } from "../amc/amcReminders.service.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import ApiResponse from "../../utils/ApiResponse.js";
import {
  createTicket,
  listTickets,
  assignTicket,
  changeTicketStatus,
  addTicketComment,
  addTicketAttachment,
  getTicketDetail,
} from "./ticket.service.js";
import { runComplaintChecks } from "./ticketEscalation.service.js";

export const create = asyncWrapper(async (req, res) => {
  const ticket = await createTicket(req.body, req.user);

  res.status(201).json(new ApiResponse(201, ticket, "Ticket raised successfully"));
});

export const detail = asyncWrapper(async (req, res) => {
  const ticket = await getTicketDetail(req.params.id, req.user);

  res.status(200).json(new ApiResponse(200, ticket, "Ticket fetched successfully"));
});

// Vercel Cron's daily backstop for complaint escalations + the admin summary
// (ticketEscalation.service.js explains the two triggers).
/**
 * The one daily job (Vercel cron, 09:00 IST). Since 2026-12-11 it also runs
 * the project payment-due reminders and the AMC / warranty jobs, so the
 * project stays within the plan's cron count (owner: merge, never drop a
 * reminder). Each part runs on its own: one failing never stops the others.
 */
async function safely(label, job) {
  try {
    return await job();
  } catch (error) {
    console.error(`[daily job] ${label} failed:`, error?.message || error);
    return { error: error?.message || String(error) };
  }
}

export const runEscalations = asyncWrapper(async (req, res) => {
  const summary = await safely("complaint checks", () => runComplaintChecks());
  const projectReminders = await safely("project due reminders", () => runProjectDueReminders());
  const amc = await safely("AMC and warranty", () => runAmcDailyJobs());

  res.status(200).json(new ApiResponse(200, { ...summary, projectReminders, amc }, "Complaint checks completed"));
});

export const list = asyncWrapper(async (req, res) => {
  const tickets = await listTickets(req.query.scope, req.user);

  res.status(200).json(new ApiResponse(200, tickets, "Tickets fetched successfully"));
});

export const assign = asyncWrapper(async (req, res) => {
  const ticket = await assignTicket(req.params.id, req.body.assignedToId, req.user);

  res.status(200).json(new ApiResponse(200, ticket, "Ticket assigned successfully"));
});

export const changeStatus = asyncWrapper(async (req, res) => {
  const ticket = await changeTicketStatus(req.params.id, req.body, req.user);

  res.status(200).json(new ApiResponse(200, ticket, "Ticket status updated successfully"));
});

export const addComment = asyncWrapper(async (req, res) => {
  const ticket = await addTicketComment(req.params.id, req.body.comment, req.user);

  res.status(201).json(new ApiResponse(201, ticket, "Comment added successfully"));
});

// A file can arrive as a multipart upload (req.file, via multer) or as a
// base64 data URI string in a JSON body (req.body.attachment) — same
// either-transport acceptance as Attendance's photo capture.
export const addAttachment = asyncWrapper(async (req, res) => {
  const fileInput = req.file ? req.file.buffer : req.body.attachment;
  const ticket = await addTicketAttachment(req.params.id, fileInput, req.user);

  res.status(201).json(new ApiResponse(201, ticket, "Attachment added successfully"));
});
