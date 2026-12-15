import { listComplaints } from "../complaints/api/complaintApi";
import { listServices } from "../services/api/serviceApi";
import apiClient from "../../api/apiClient";
import { API_PATHS } from "../../constants/api.constants";
import { SERVICE_STATUS } from "../services/services.utils";
import { can } from "../../hooks/useMyPermissions";
import { isResolved, mapsUrl } from "../complaints/complaints.utils";
import { isLeadVisit, visitTargetName, visitTargetPhone } from "../visits/visits.utils";

/**
 * "My Work" (2026-12-08): everything assigned to me, as one list of jobs —
 * customer complaints, site visits, and plain services — each in the same
 * shape so one big card can show it:
 *
 *   { key, kind, id, title, detail, phone, mapUrl, step, steps, raw }
 *
 * `steps` is what the three picture buttons can do for this kind of job,
 * using only what the server already offers (nothing new on the server):
 *   complaint  On the way / Working / Done  → its status endpoint; Done takes a photo first
 *   visit      On the way (opens directions) / Working = "I've arrived" (the geofence check)
 *              / Done = site photo + "visit done" (geofence again)
 *   service    Done only (a service has no photo or travel step on the server)
 */
export const JOB_KINDS = { COMPLAINT: "complaint", VISIT: "visit", SERVICE: "service" };
export const JOB_STEPS = { ON_THE_WAY: "on_the_way", WORKING: "working", DONE: "done" };

const COMPLAINT_STEP_ORDER = { assigned: 0, on_the_way: 1, working: 2, resolved: 3, closed: 3 };

export function directionsUrl({ lat, lng }) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function telUrl(phone) {
  return `tel:${String(phone).replace(/[^\d+]/g, "")}`;
}

function complaintJob(complaint) {
  return {
    key: `complaint-${complaint._id}`,
    kind: JOB_KINDS.COMPLAINT,
    id: complaint._id,
    title: complaint.customerName || complaint.contactName || complaint.companyName || complaint.number,
    detail: complaint.address || null,
    phone: complaint.contactPhone || null,
    mapUrl: complaint.address ? mapsUrl(complaint) : null,
    stepIndex: COMPLAINT_STEP_ORDER[complaint.status] ?? 0,
    steps: [JOB_STEPS.ON_THE_WAY, JOB_STEPS.WORKING, JOB_STEPS.DONE],
    sortDate: complaint.visitDate || complaint.createdAt,
    raw: complaint,
  };
}

function visitJob(service, visit) {
  const arrived = Boolean(visit.arrival?.at);

  return {
    key: `visit-${visit._id}`,
    kind: JOB_KINDS.VISIT,
    id: visit._id,
    serviceId: service._id,
    // A visit for a new lead (2026-12-11) is named by `target`, the lead.
    title: visitTargetName(visit) || service.title,
    isLead: isLeadVisit(visit),
    detail: visit.siteAddress || service.title,
    // The customer's (or lead's) phone, for tap-to-call.
    phone: visitTargetPhone(visit),
    mapUrl: visit.site ? directionsUrl(visit.site) : null,
    // On the way has no record on the server; arrived is "Working".
    stepIndex: visit.completion?.at ? 3 : arrived ? 2 : 0,
    steps: [JOB_STEPS.ON_THE_WAY, JOB_STEPS.WORKING, JOB_STEPS.DONE],
    sortDate: service.dueDate,
    raw: visit,
  };
}

function serviceJob(service) {
  return {
    key: `service-${service._id}`,
    kind: JOB_KINDS.SERVICE,
    id: service._id,
    title: service.title,
    detail: service.description ? String(service.description).split("\n")[0] : null,
    phone: null,
    mapUrl: null,
    stepIndex: 0,
    steps: [JOB_STEPS.DONE],
    sortDate: service.dueDate,
    raw: service,
  };
}

/** How long a finished visit stays on My Work with its "Fill site survey" button. */
export const DONE_VISIT_DAYS = 3;

/**
 * My visits finished in the last DONE_VISIT_DAYS days, newest first
 * (2026-12-11): after Done the job leaves My Work, but the site survey is
 * filled after the visit — so these stay listed for it.
 */
export function recentDoneVisits(visits, userId, now = new Date()) {
  const since = now.getTime() - DONE_VISIT_DAYS * 24 * 60 * 60 * 1000;
  return (visits || [])
    .filter((visit) => visit.completion?.at && new Date(visit.completion.at).getTime() >= since)
    .filter((visit) => !visit.assignee?._id || String(visit.assignee._id) === String(userId))
    .sort((a, b) => new Date(b.completion.at) - new Date(a.completion.at));
}

/** My open jobs: customer jobs first, then office tasks; within each, due soonest first. */
export async function loadMyJobs(userId, permissions = null) {
  return (await loadMyWork(userId, permissions)).jobs;
}

/** `{ jobs, doneVisits }` — My Work's two lists from one round of requests. */
/**
 * A list this person may not read (an accountant has no complaints or
 * services, 2026-12-12 review) is no work, not "Could not load": a 403 is an
 * empty list. Every other failure still shows as one.
 */
const NO_ROWS = { data: { data: [] } };
function forbiddenIsEmpty(request) {
  return request.catch((error) => {
    if (error?.response?.status === 403) return NO_ROWS;
    throw error;
  });
}

// Not asked for at all once we know the answer is "not allowed" (live, 15 Dec
// 2026: the accountant's Home drew two refusals from the server every time it
// opened). `permissions` null = not known yet: ask, as before.
const mayView = (permissions, moduleName) => permissions === null || can(permissions, moduleName, "view");

export async function loadMyWork(userId, permissions = null) {
  const [complaintsResponse, servicesResponse, visitsResponse] = await Promise.all([
    forbiddenIsEmpty(listComplaints()),
    mayView(permissions, "services") ? forbiddenIsEmpty(listServices(SERVICE_STATUS.TODO)) : NO_ROWS,
    mayView(permissions, "services") ? apiClient.get(API_PATHS.VISITS).catch(() => NO_ROWS) : NO_ROWS,
  ]);
  const mine = (id) => String(id) === String(userId);

  const complaints = complaintsResponse.data.data.filter((complaint) => complaint.status !== "open" && !isResolved(complaint));
  const visitsByService = new Map((visitsResponse.data.data || []).map((visit) => [String(visit.serviceId), visit]));
  const services = servicesResponse.data.data.filter((service) => mine(service.assignedToId));

  const jobs = [
    ...complaints.map(complaintJob),
    ...services.map((service) => {
      const visit = visitsByService.get(String(service._id));
      return visit ? visitJob(service, visit) : serviceJob(service);
    }),
  ];

  // Customer jobs (complaints, site visits) before plain office tasks — on
  // the phone those were first only because their due dates were older.
  const kindOrder = (job) => (job.kind === JOB_KINDS.SERVICE ? 1 : 0);
  jobs.sort((a, b) => {
    if (kindOrder(a) !== kindOrder(b)) return kindOrder(a) - kindOrder(b);
    if (!a.sortDate) return 1;
    if (!b.sortDate) return -1;
    return new Date(a.sortDate) - new Date(b.sortDate);
  });

  return { jobs, doneVisits: recentDoneVisits(visitsResponse.data.data, userId) };
}
