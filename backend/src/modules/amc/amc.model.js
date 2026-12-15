import mongoose from "mongoose";
import { AMC_SERVICE_TYPES } from "./amcServices.js";
import softDeletePlugin from "../../utils/softDelete.plugin.js";

const AMC_STATUSES = ["active", "expired"];
const AMC_CREATED_FROM_FLOWS = ["new_customer", "existing_customer"];

// Standalone record per §6.6 as originally documented — no automation on
// renewal for v1 (§11.3-adjacent resolved decision for this task) and no
// cross-linking to Contract/Invoice. `status` is purely admin-settable via
// PATCH /amc/:id; nothing here flips it to "expired" automatically when
// `renewalDate` passes.
const amcSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
    amount: {
      type: Number,
      min: 0,
      default: null,
    },
    startDate: {
      type: Date,
      required: true,
    },
    renewalDate: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: AMC_STATUSES,
      default: "active",
    },
    createdFromFlow: {
      type: String,
      enum: AMC_CREATED_FROM_FLOWS,
      required: true,
    },
    // Renewal chain (2026-08-05) — points at the term this record replaced,
    // null for an original. Each renewal creates a NEW record rather than
    // editing dates in place, so every past term keeps its own amount and
    // date range verbatim; walking `previousAmcId` back reconstructs the
    // full history. Deliberately a backward link (child -> parent), not a
    // forward one: a renewal always knows what it renewed, whereas a
    // forward `nextAmcId` would need a write to the OLD record on every
    // renewal — exactly the mutation this design exists to avoid.
    previousAmcId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AMC",
      default: null,
    },
    // AMC tab (owner, 2026-12-11) — both optional, absent on older records
    // (never backfilled). How many panel cleanings the contract includes in
    // one year, and the staff who do them. Auto-scheduling (off by default,
    // amcSettings.model.js) spreads `cleaningsPerYear` visits evenly across
    // the term and gives one to each of these staff.
    cleaningsPerYear: {
      type: Number,
      min: 0,
      max: 52,
      default: undefined,
    },
    cleaningStaffIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      default: undefined,
    },
    // Services included (owner, 2026-12-15) — absent on older records and
    // never back-filled: amcServices.js#includedServices reads those as panel
    // cleaning at `cleaningsPerYear`. When present, `cleaningsPerYear` follows
    // its panel cleaning entry. A service without its own `staffId` goes to
    // `cleaningStaffIds`, the AMC's staff.
    servicesIncluded: {
      type: [
        {
          _id: false,
          type: { type: String, enum: AMC_SERVICE_TYPES, required: true },
          visitsPerYear: { type: Number, min: 0, max: 52, default: null },
          staffId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
          note: { type: String, trim: true, default: "" },
        },
      ],
      default: undefined,
    },
  },
  {
    timestamps: true,
  }
);

// Never removed, only hidden (owner, 15 Dec 2026): see softDelete.plugin.js.
amcSchema.plugin(softDeletePlugin);

const AMC = mongoose.model("AMC", amcSchema);

export default AMC;
export { AMC_STATUSES, AMC_CREATED_FROM_FLOWS };
