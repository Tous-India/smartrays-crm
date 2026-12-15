import mongoose from "mongoose";
import softDeletePlugin from "../../utils/softDelete.plugin.js";

const PROJECT_TYPES = ["recurring", "onetime"];
const PROJECT_STATUSES = ["active", "completed", "paused"];

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
    projectManagerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    teamMemberIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    type: {
      type: String,
      enum: PROJECT_TYPES,
      required: true,
    },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: "active",
    },
    // Set when this project was auto-created by a Contract (customer.service.js
    // §7.2's contract automation) — null for any project created another way
    // in the future.
    linkedContractId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Contract",
      default: null,
    },
    // Owner, Part 3 (2026-12-11): the Projects tab. All optional with no
    // defaults, so projects made before this read exactly as they did.
    site: { type: String, trim: true },
    systemSizeKw: { type: Number, min: 0 },
    salesPersonId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    baseAmount: { type: Number, min: 0 },
    gst: {
      type: new mongoose.Schema(
        {
          mode: { type: String, enum: ["single", "split"], required: true },
          rate: { type: Number, min: 0, max: 100 },
          splitLowPercent: { type: Number, min: 0, max: 100 },
          lowRate: { type: Number, min: 0, max: 100 },
          highRate: { type: Number, min: 0, max: 100 },
        },
        { _id: false }
      ),
      default: undefined,
    },
    pendingDueDate: { type: Date },
    // The day the "payment due" reminder last went out, so the daily run
    // sends it once per due date (a new due date sends again).
    dueReminderSentFor: { type: Date },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
  }
);

// Never removed, only hidden (owner, 15 Dec 2026): see softDelete.plugin.js.
projectSchema.plugin(softDeletePlugin);

const Project = mongoose.model("Project", projectSchema);

export default Project;
export { PROJECT_TYPES, PROJECT_STATUSES };
