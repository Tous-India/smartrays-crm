import mongoose from "mongoose";
import ExcelJS from "exceljs";
import ApiError from "../../utils/ApiError.js";
import { generatePdfReport } from "../../services/report.service.js";
import { resolveOwnershipFilter as resolveLeadOwnershipFilter } from "../lead/lead.service.js";
import Lead, { LEAD_STATUSES, LEAD_NOT_DELETED, leadStatusLabel } from "../lead/lead.model.js";
import LeadCall from "../lead/leadCall.model.js";
import Visit from "../visit/visit.model.js";
import Service from "../service/service.model.js";
import User from "../user/user.model.js";
import { surveysForLeads } from "../siteSurvey/siteSurvey.service.js";

/**
 * Lead detailed report (11 Dec 2026, owner's brief part 5). READ ONLY.
 *
 * For the leads the caller can see (the Leads scope — admin all, manager
 * their team's, others their own; leads.view checked at the route and in the
 * export dispatcher), filtered by date added, source, status and owner:
 *   - counts by status and by salesperson (owner)
 *   - each lead's full timeline: added, calls, site visits, site surveys,
 *     notes, follow-up, Not eligible reason, turned into a customer
 * The same data feeds the screen (JSON), Excel and PDF, so they never disagree.
 * Status is shown with its label ("lost" reads "Not eligible").
 */

const MAX_LEADS = 2000;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const CALL_OUTCOME_LABELS = {
  connected: "Connected",
  no_answer: "No answer",
  voicemail: "Voicemail",
  callback: "Call back requested",
};

const SYSTEM_TYPE_LABELS = { on_grid: "On-grid", off_grid: "Off-grid", hybrid: "Hybrid" };

/** India time, e.g. "11 Dec 2026, 3:05 pm" — the server runs in UTC. */
function indiaDateTime(date) {
  if (!date) return "";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

function indiaDate(date) {
  if (!date) return "";
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric" }).format(new Date(date));
}

/** Checks the filters and returns them cleaned. Shared by the screen and the export validator. */
export function readLeadDetailFilters(filters = {}) {
  const clean = {};
  for (const field of ["from", "to"]) {
    if (filters[field]) {
      if (!DAY_PATTERN.test(String(filters[field])) || Number.isNaN(new Date(`${filters[field]}T00:00:00Z`).getTime())) {
        throw new ApiError(400, `${field} must be a date like 2026-12-31`);
      }
      clean[field] = String(filters[field]);
    }
  }
  if (clean.from && clean.to && clean.from > clean.to) {
    throw new ApiError(400, "from must be on or before to");
  }
  if (filters.status) {
    if (!LEAD_STATUSES.includes(filters.status)) {
      throw new ApiError(400, `status must be one of: ${LEAD_STATUSES.join(", ")}`);
    }
    clean.status = filters.status;
  }
  if (filters.owner) {
    if (!mongoose.isValidObjectId(filters.owner)) throw new ApiError(400, "owner is not valid");
    clean.owner = String(filters.owner);
  }
  if (filters.source) {
    clean.source = String(filters.source).trim().slice(0, 100);
  }
  return clean;
}

/** Dates are India days: "to" includes the whole of that day. */
function createdAtRange({ from, to }) {
  if (!from && !to) return {};
  const range = {};
  if (from) range.$gte = new Date(`${from}T00:00:00+05:30`);
  if (to) range.$lt = new Date(new Date(`${to}T00:00:00+05:30`).getTime() + 24 * 3600000);
  return { createdAt: range };
}

function buildTimeline(lead, { calls, visits, serviceById, surveys, nameById }) {
  const entries = [{ at: lead.createdAt, type: "created", title: "Lead added", detail: lead.source ? `Source: ${lead.source}` : "" }];

  if (lead.notes) {
    entries.push({ at: lead.createdAt, type: "note", title: "Note", detail: lead.notes });
  }

  for (const call of calls) {
    const minutes = call.durationSeconds ? ` · ${Math.max(1, Math.round(call.durationSeconds / 60))} min` : "";
    entries.push({
      at: call.calledAt,
      type: "call",
      title: `Call — ${CALL_OUTCOME_LABELS[call.outcome] || call.outcome}${minutes}`,
      detail: call.notes || "",
    });
  }

  for (const visit of visits) {
    const service = serviceById.get(String(visit.serviceId));
    const who = service ? nameById.get(String(service.assignedToId)) || "someone" : "someone";
    const parts = [`Assigned to ${who} for ${indiaDate(service?.dueDate)}`];
    if (visit.arrival?.at) parts.push(`arrived ${indiaDateTime(visit.arrival.at)}`);
    if (visit.completion?.at) parts.push(`done ${indiaDateTime(visit.completion.at)}`);
    if (!visit.arrival?.at) parts.push("not arrived");
    if (visit.notes) parts.push(visit.notes);
    entries.push({
      at: visit.arrival?.at || service?.dueDate || visit.createdAt,
      type: "visit",
      title: `Site visit — ${visit.purpose}`,
      detail: parts.join("; "),
    });
  }

  for (const survey of surveys) {
    entries.push({
      at: survey.surveyDate,
      type: "survey",
      title: "Site survey",
      detail: [
        SYSTEM_TYPE_LABELS[survey.systemType] || survey.systemType,
        `proposed ${survey.proposedCapacityKw} kW`,
        `sanctioned load ${survey.sanctionedLoadKw} kW`,
        `by ${nameById.get(String(survey.createdById)) || "someone"}`,
      ].join(", "),
    });
  }

  if (lead.followUpDate) {
    entries.push({ at: lead.followUpDate, type: "follow_up", title: "Follow-up", detail: lead.followUpNote || "" });
  }
  if (lead.status === "lost" && lead.lostReason) {
    entries.push({ at: lead.updatedAt, type: "not_eligible", title: "Marked Not eligible", detail: lead.lostReason });
  }
  if (lead.convertedCustomerId) {
    entries.push({ at: lead.updatedAt, type: "converted", title: "Turned into a customer", detail: "" });
  }

  return entries
    .map((entry) => ({ ...entry, at: entry.at ? new Date(entry.at) : null }))
    .sort((a, b) => (a.at?.getTime() || 0) - (b.at?.getTime() || 0));
}

/** GET /reports/lead-detail — the whole report as data. */
export async function getLeadDetailReport(rawFilters, requestingUser) {
  const filters = readLeadDetailFilters(rawFilters);
  const scope = await resolveLeadOwnershipFilter(requestingUser);
  const query = {
    $and: [
      scope,
      // Deleted leads never appear (14 Dec 2026 soft delete) — `scope` carries this too.
      { ...LEAD_NOT_DELETED },
      createdAtRange(filters),
      filters.status ? { status: filters.status } : {},
      // An ObjectId, not the string: aggregate() does not cast like find() does.
      filters.owner ? { ownerId: new mongoose.Types.ObjectId(filters.owner) } : {},
      filters.source ? { source: filters.source } : {},
    ],
  };

  const total = await Lead.countDocuments(query);
  const leads = await Lead.find(query).sort({ createdAt: -1 }).limit(MAX_LEADS).lean();
  const leadIds = leads.map((lead) => lead._id);

  // Counts over the WHOLE match (not only the rows sent), straight from the database.
  const [statusRows, ownerRows, calls, visits, surveys] = await Promise.all([
    Lead.aggregate([{ $match: query }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    Lead.aggregate([{ $match: query }, { $group: { _id: { owner: "$ownerId", status: "$status" }, count: { $sum: 1 } } }]),
    LeadCall.find({ leadId: { $in: leadIds } }).sort({ calledAt: 1 }).lean(),
    Visit.find({ leadId: { $in: leadIds } }).lean(),
    surveysForLeads(leadIds),
  ]);
  const services = await Service.find({ _id: { $in: visits.map((visit) => visit.serviceId) } }).select("assignedToId dueDate status").lean();
  const serviceById = new Map(services.map((service) => [String(service._id), service]));

  const peopleIds = new Set([
    ...leads.map((lead) => String(lead.ownerId)),
    ...ownerRows.map((row) => String(row._id.owner)),
    ...services.map((service) => String(service.assignedToId)),
    ...surveys.map((survey) => String(survey.createdById)),
  ]);
  const people = await User.find({ _id: { $in: [...peopleIds].filter((id) => mongoose.isValidObjectId(id)) } }).select("name").lean();
  const nameById = new Map(people.map((person) => [String(person._id), person.name]));

  const byStatus = LEAD_STATUSES.map((status) => ({
    status,
    label: leadStatusLabel(status),
    count: statusRows.find((row) => row._id === status)?.count || 0,
  }));

  const owners = new Map();
  for (const row of ownerRows) {
    const key = String(row._id.owner);
    if (!owners.has(key)) {
      owners.set(key, { ownerId: row._id.owner, name: nameById.get(key) || "[Deleted User]", total: 0, counts: {} });
    }
    const owner = owners.get(key);
    owner.total += row.count;
    owner.counts[row._id.status] = (owner.counts[row._id.status] || 0) + row.count;
  }
  const byOwner = [...owners.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));

  const group = (rows, key) => {
    const map = new Map();
    for (const row of rows) {
      const id = String(row[key]);
      if (!map.has(id)) map.set(id, []);
      map.get(id).push(row);
    }
    return map;
  };
  const callsByLead = group(calls, "leadId");
  const visitsByLead = group(visits, "leadId");
  const surveysByLead = group(surveys, "leadId");

  const rows = leads.map((lead) => {
    const id = String(lead._id);
    return {
      _id: lead._id,
      name: lead.name,
      companyName: lead.companyName || null,
      phone: lead.phone || null,
      source: lead.source || null,
      status: lead.status,
      statusLabel: leadStatusLabel(lead.status),
      owner: { _id: lead.ownerId, name: nameById.get(String(lead.ownerId)) || "[Deleted User]" },
      createdAt: lead.createdAt,
      callCount: (callsByLead.get(id) || []).length,
      visitCount: (visitsByLead.get(id) || []).length,
      surveyCount: (surveysByLead.get(id) || []).length,
      timeline: buildTimeline(lead, {
        calls: callsByLead.get(id) || [],
        visits: visitsByLead.get(id) || [],
        serviceById,
        surveys: surveysByLead.get(id) || [],
        nameById,
      }),
    };
  });

  return { filters, total, truncated: total > rows.length, byStatus, byOwner, leads: rows };
}

// ---------- Excel and PDF ----------

function subtitleFor(filters) {
  const parts = [];
  if (filters.from || filters.to) parts.push(`Added ${filters.from || "start"} to ${filters.to || "today"}`);
  if (filters.source) parts.push(`Source: ${filters.source}`);
  if (filters.status) parts.push(`Status: ${leadStatusLabel(filters.status)}`);
  return parts.join(" | ");
}

function addSheet(workbook, name, columns, rows) {
  const sheet = workbook.addWorksheet(name);
  sheet.columns = columns;
  sheet.getRow(1).font = { bold: true };
  rows.forEach((row) => sheet.addRow(row));
  return sheet;
}

/** POST /reports/generate { module: "leadDetail" } — Excel (4 sheets) or PDF. */
export async function generateLeadDetailReport(rawFilters, format, requestingUser) {
  const report = await getLeadDetailReport(rawFilters, requestingUser);
  const subtitle = subtitleFor(report.filters);

  const timelineRows = report.leads.flatMap((lead) =>
    lead.timeline.map((entry) => ({
      lead: lead.companyName ? `${lead.name} (${lead.companyName})` : lead.name,
      status: lead.statusLabel,
      owner: lead.owner.name,
      at: indiaDateTime(entry.at),
      what: entry.title,
      detail: entry.detail,
    }))
  );

  if (format === "pdf") {
    const counts = report.byStatus.filter((row) => row.count > 0).map((row) => `${row.label} ${row.count}`).join(", ");
    return generatePdfReport({
      title: "Lead Detailed Report",
      subtitle: [subtitle, `${report.total} leads${counts ? ` — ${counts}` : ""}`].filter(Boolean).join(" | "),
      columns: [
        { header: "Lead", key: "lead", width: 1.6 },
        { header: "Status", key: "status", width: 1 },
        { header: "Owner", key: "owner", width: 1.1 },
        { header: "When", key: "at", width: 1.3 },
        { header: "What", key: "what", width: 1.4 },
        { header: "Detail", key: "detail", width: 2.6 },
      ],
      rows: timelineRows,
    });
  }

  const workbook = new ExcelJS.Workbook();
  addSheet(
    workbook,
    "By status",
    [
      { header: "Status", key: "label", width: 20 },
      { header: "Leads", key: "count", width: 10 },
    ],
    [...report.byStatus, { label: "Total", count: report.total }]
  );
  addSheet(
    workbook,
    "By salesperson",
    [
      { header: "Salesperson", key: "name", width: 25 },
      { header: "Total", key: "total", width: 10 },
      ...LEAD_STATUSES.map((status) => ({ header: leadStatusLabel(status), key: status, width: 14 })),
    ],
    report.byOwner.map((owner) => ({
      name: owner.name,
      total: owner.total,
      ...Object.fromEntries(LEAD_STATUSES.map((status) => [status, owner.counts[status] || 0])),
    }))
  );
  addSheet(
    workbook,
    "Leads",
    [
      { header: "Name", key: "name", width: 25 },
      { header: "Company", key: "companyName", width: 25 },
      { header: "Phone", key: "phone", width: 16 },
      { header: "Source", key: "source", width: 16 },
      { header: "Status", key: "statusLabel", width: 16 },
      { header: "Salesperson", key: "owner", width: 20 },
      { header: "Added", key: "added", width: 20 },
      { header: "Calls", key: "callCount", width: 8 },
      { header: "Visits", key: "visitCount", width: 8 },
      { header: "Surveys", key: "surveyCount", width: 9 },
    ],
    report.leads.map((lead) => ({ ...lead, owner: lead.owner.name, added: indiaDateTime(lead.createdAt) }))
  );
  addSheet(
    workbook,
    "Timeline",
    [
      { header: "Lead", key: "lead", width: 30 },
      { header: "Status", key: "status", width: 14 },
      { header: "Salesperson", key: "owner", width: 20 },
      { header: "When", key: "at", width: 22 },
      { header: "What", key: "what", width: 28 },
      { header: "Detail", key: "detail", width: 60 },
    ],
    timelineRows
  );
  if (subtitle) {
    workbook.getWorksheet("By status").addRow([]);
    workbook.getWorksheet("By status").addRow([subtitle]);
  }

  return workbook.xlsx.writeBuffer();
}
