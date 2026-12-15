import mongoose from "mongoose";

const LEAD_STATUSES = [
  "new",
  "contacted",
  "qualified",
  "proposal_sent",
  "negotiation",
  "won",
  "lost",
];

// What people READ for each stored status (11 Dec 2026, owner's brief):
// "lost" is shown as "Not eligible" everywhere — screens, filters, reports
// and exports. Display only: the stored value stays "lost", and new status
// changes keep writing "lost". No record is ever rewritten for this.
const LEAD_STATUS_LABELS = {
  new: "New",
  contacted: "Contacted",
  qualified: "Qualified",
  proposal_sent: "Proposal Sent",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Not eligible",
};

function leadStatusLabel(status) {
  return LEAD_STATUS_LABELS[status] || status || "";
}

// Separate axis from `status` — how established the business is, not where it
// sits in the sales pipeline. See .context/final-plan.md §6.2.
const BUSINESS_STAGES = ["new", "old", "stable"];

// --- Solar-specific fields --------------------------------------------

const CLIENT_TYPES = ["residential", "commercial", "industrial"];
const ROOF_TYPES = ["rcc", "tin_shed", "tile", "ground_mount", "other"];
const CONNECTION_TYPES = ["single_phase", "three_phase"];
const SITE_SURVEY_STATUSES = ["not_scheduled", "scheduled", "completed"];

const leadSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: null,
    },
    phone: {
      type: String,
      trim: true,
    },
    companyName: {
      type: String,
      trim: true,
    },
    // References LeadSource.name (a simple editable config list), not an
    // ObjectId — see leadSource.model.js and .context/final-plan.md §6.2.
    source: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: LEAD_STATUSES,
      default: "new",
    },
    businessStage: {
      type: String,
      enum: BUSINESS_STAGES,
      default: "new",
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    budget: {
      type: Number,
      min: 0,
      default: null,
    },
    // A lead has only one active follow-up at a time.
    followUpDate: {
      type: Date,
      default: null,
    },
    followUpNote: {
      type: String,
      trim: true,
      default: null,
    },
    isHot: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      trim: true,
    },
    lostReason: {
      type: String,
      trim: true,
      default: null,
    },
    // Set once "Convert to Customer" runs. The customer module doesn't exist
    // yet (Phase 2) so this stays null until then — see lead.service.js.
    convertedCustomerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
    },
    // Added for the follow-up reminder cron (§6.7/§7.1's "push 24h/15min
    // before follow-up," Phase 9) — necessary idempotency bookkeeping, the
    // same treatment as Attendance's `lastHeartbeatAt`: not part of §6.2's
    // documented Lead fields, but the cron can't run correctly without
    // somewhere to record "already reminded for this follow-up" so it never
    // double-sends on its next tick. Reset to null whenever `followUpDate`
    // changes (lead.service.js#updateLead) so a rescheduled follow-up
    // "re-arms" both reminders instead of silently staying suppressed.
    followUpReminder24hSentAt: {
      type: Date,
      default: null,
    },
    followUpReminder15mSentAt: {
      type: Date,
      default: null,
    },
    // --- Solar-specific fields (.context/final-plan.md solar intake) ------
    // NOT `required: true` at the schema level (removed 2026-07-31 — see
    // lead.service.js#createLeadFromWebsiteIntake's own comment for why):
    // that constraint would make it impossible to create a website-intake
    // lead with no recognizable client-type signal in the submitted form,
    // contradicting the confirmed design that this field is deliberately
    // left unset for those leads until a manager/admin qualifies it via the
    // normal Edit flow. `POST /leads` (manual creation) still requires it —
    // enforced at the HTTP-validation layer instead
    // (`lead.validation.js#validateCreateLeadInput`), the same "required
    // only for this one path" pattern `lostReason` (required only when
    // `status: "lost"`) already uses in this same model.
    clientType: {
      type: String,
      enum: CLIENT_TYPES,
    },
    siteAddress: {
      type: String,
      trim: true,
      default: null,
    },
    monthlyElectricityBill: {
      type: Number,
      min: 0,
      default: null,
    },
    estimatedUnitsConsumed: {
      type: Number,
      min: 0,
      default: null,
    },
    estimatedCapacityKw: {
      type: Number,
      min: 0,
      default: null,
    },
    roofType: {
      type: String,
      enum: ROOF_TYPES,
      default: null,
    },
    connectionType: {
      type: String,
      enum: CONNECTION_TYPES,
      default: null,
    },
    // Only meaningful for residential clients — see
    // lead.validation.js#validateCreateLeadInput for the enforcement.
    subsidyApplicable: {
      type: Boolean,
      default: false,
    },
    siteSurveyStatus: {
      type: String,
      enum: SITE_SURVEY_STATUSES,
      default: "not_scheduled",
    },
    // Only meaningful once siteSurveyStatus has moved off "not_scheduled" —
    // same enforcement location as subsidyApplicable above.
    siteSurveyDate: {
      type: Date,
      default: null,
    },
    // Soft delete (14 Dec 2026, after every lead on production was
    // bulk-deleted through the web Leads table on 10 Dec). The same
    // convention as payment.model.js: a deleted lead is never removed, only
    // excluded from every read with `isDeleted: { $ne: true }` (NOT
    // `isDeleted: false` — leads saved before this change have no
    // `isDeleted` field at all, and a strict `false` match would hide every
    // one of them). Only the admin sees deleted leads, and can restore them
    // (lead.service.js#listDeletedLeads / #restoreLead).
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    // Set only by the owner-approved cleanup (customerCleanup.service.js).
    deleteReason: {
      type: String,
      default: null,
    },
    restoredAt: {
      type: Date,
      default: null,
    },
    restoredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// The one filter every lead read uses, so a deleted lead stays hidden
// everywhere. `$ne: true` on purpose — see the `isDeleted` field above.
// Always spread it into a query (`{ ...LEAD_NOT_DELETED }`), never pass it
// on its own: Mongoose casts a filter object in place.
const LEAD_NOT_DELETED = { isDeleted: { $ne: true } };

// The most leads `POST /leads/bulk-delete` takes in one go.
const MAX_BULK_DELETE_LEADS = 20;

const Lead = mongoose.model("Lead", leadSchema);

export default Lead;
export {
  LEAD_NOT_DELETED,
  MAX_BULK_DELETE_LEADS,
  LEAD_STATUSES,
  LEAD_STATUS_LABELS,
  leadStatusLabel,
  BUSINESS_STAGES,
  CLIENT_TYPES,
  ROOF_TYPES,
  CONNECTION_TYPES,
  SITE_SURVEY_STATUSES,
};
