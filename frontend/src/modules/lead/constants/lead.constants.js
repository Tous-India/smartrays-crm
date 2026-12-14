import { statusTagColors, statusTone } from "../../../theme/status";
/**
 * Mirrors backend/src/modules/lead/lead.model.js#LEAD_STATUSES exactly — the
 * pipeline order matters here (both the Board columns and the functional
 * spec's "Pipeline Stages (in order)" list use this exact sequence).
 */
export const LEAD_STATUSES = [
  "new",
  "contacted",
  "qualified",
  "proposal_sent",
  "negotiation",
  "won",
  "lost",
];

export const LEAD_STATUS_LABELS = {
  new: "New",
  contacted: "Contacted",
  qualified: "Qualified",
  proposal_sent: "Proposal Sent",
  negotiation: "Negotiation",
  won: "Won",
  // Display only (11 Dec 2026): the stored status stays "lost"; people read "Not eligible".
  lost: "Not eligible",
};

// Ant Design Tag `color` prop values — the shared STATUS_COLOR_MAP used by
// both the Leads table and the Lead Detail page's status badge.
export const LEAD_STATUS_COLORS = statusTagColors("lead"); // one mapping: theme/status.js

// The Status dropdown's (LeadStatusSelect.jsx) and the Won/Lost buttons'
// soft per-stage background: the tone's own tint from theme/status.js (UI
// redesign 2026-12), so it always matches the stage's Tag colour.
export const LEAD_STATUS_PASTEL_COLORS = Object.fromEntries(
  LEAD_STATUSES.map((status) => [status, statusTone("lead", status).bg])
);

// Mirrors backend/src/modules/lead/leadCall.model.js#CALL_OUTCOMES.
export const CALL_OUTCOMES = ["connected", "no_answer", "voicemail", "callback"];

export const CALL_OUTCOME_LABELS = {
  connected: "Connected",
  no_answer: "No Answer",
  voicemail: "Voicemail",
  callback: "Callback Requested",
};

// Per leads-customer-functional-spec.md's Follow-up filter dropdown.
export const FOLLOW_UP_FILTER_OPTIONS = [
  { value: "", label: "All" },
  { value: "today", label: "Today" },
  { value: "overdue", label: "Overdue" },
  { value: "this_week", label: "This Week" },
  { value: "none", label: "No Follow-up" },
];

// Mirrors backend/src/modules/lead/lead.model.js#CLIENT_TYPES.
export const CLIENT_TYPE_LABELS = {
  residential: "Residential",
  commercial: "Commercial",
  industrial: "Industrial",
};

export const CLIENT_TYPE_OPTIONS = Object.entries(CLIENT_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

// Mirrors backend/src/modules/lead/lead.model.js#ROOF_TYPES.
export const ROOF_TYPE_LABELS = {
  rcc: "RCC",
  tin_shed: "Tin Shed",
  tile: "Tile",
  ground_mount: "Ground Mount",
  other: "Other",
};

export const ROOF_TYPE_OPTIONS = Object.entries(ROOF_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

// Mirrors backend/src/modules/lead/lead.model.js#CONNECTION_TYPES.
export const CONNECTION_TYPE_LABELS = {
  single_phase: "Single Phase",
  three_phase: "Three Phase",
};

export const CONNECTION_TYPE_OPTIONS = Object.entries(CONNECTION_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

// Mirrors backend/src/modules/lead/lead.model.js#SITE_SURVEY_STATUSES.
export const SITE_SURVEY_STATUS_LABELS = {
  not_scheduled: "Not Scheduled",
  scheduled: "Scheduled",
  completed: "Completed",
};

export const SITE_SURVEY_STATUS_OPTIONS = Object.entries(SITE_SURVEY_STATUS_LABELS).map(([value, label]) => ({
  value,
  label,
}));

/**
 * Informational mirror of backend/src/modules/lead/lead.service.js#COLUMN_ALIASES
 * — the backend matches import columns case-insensitively against this exact
 * alias list; there is no interactive column-remapping API. The import
 * wizard's "mapping" step displays this matching, it doesn't let the user
 * change it (see ImportWizardModal.jsx for the full explanation).
 */
export const IMPORT_COLUMN_ALIASES = {
  name: ["name"],
  email: ["email"],
  phone: ["phone"],
  companyName: ["companyname", "company name", "company"],
  source: ["source"],
  status: ["status"],
  budget: ["budget"],
};

// Lead protection (14 Dec 2026): the most leads the admin can delete in one
// go. The server enforces the same limit (POST /leads/bulk-delete).
export const MAX_BULK_DELETE_LEADS = 20;
