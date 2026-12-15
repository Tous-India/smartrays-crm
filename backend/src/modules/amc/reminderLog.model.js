import mongoose from "mongoose";

/**
 * A record that a scheduled reminder or job was done once (owner, 2026-12-11).
 * Kept in its OWN collection so a reminder about a customer never writes to
 * the customer record (customers are live data and are only changed by the
 * edit form). The unique index on (kind, entityId, key) is the "send once"
 * guarantee: whoever inserts first sends; everyone else gets a duplicate-key
 * error and skips.
 *
 * - amc_renewal: an AMC ends in 30 days or less — key = its end date.
 * - system_warranty: a customer's system warranty ends in 30 days or less —
 *   key = the computed end date (a changed commissioning date or years gives
 *   a new key, so the new date is reminded again).
 * - amc_cleaning: auto-scheduled cleaning visit — key = the visit's due date.
 * - amc_service: an auto-scheduled visit of any other AMC service (2026-12-15)
 *   — key = "<service type>:<due date>".
 */
const REMINDER_LOG_KINDS = ["amc_renewal", "system_warranty", "amc_cleaning", "amc_service"];

const reminderLogSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: REMINDER_LOG_KINDS, required: true },
    entityId: { type: mongoose.Schema.Types.ObjectId, required: true },
    key: { type: String, required: true },
    notifiedUserIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    // amc_cleaning and amc_service only: the Service records created for the visit.
    serviceIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Service" }],
  },
  { timestamps: true }
);

reminderLogSchema.index({ kind: 1, entityId: 1, key: 1 }, { unique: true });

const ReminderLog = mongoose.model("ReminderLog", reminderLogSchema);

export default ReminderLog;
export { REMINDER_LOG_KINDS };
