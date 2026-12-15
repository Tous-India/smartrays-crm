import mongoose from "mongoose";

/**
 * Soft delete for Customer and User, and since 15 Dec 2026 Project, Contract,
 * Contact and AMC (14 Dec 2026 — added after every lead on
 * production was bulk-deleted through the web UI on 10 Dec, permanently and
 * with no audit trail).
 *
 * WHY A PLUGIN, NOT A FILTER AT EACH CALL SITE. Payments and expenses filter
 * `isDeleted: { $ne: true }` by hand at every read, and that works for a
 * module with a handful of reads. Customers are read in ~40 places across
 * nine modules and users in ~115, and a single forgotten one puts a deleted
 * record back on screen (the Reports payments trend did exactly that for
 * deleted payments until this change). So every query and aggregate on a
 * model using this plugin gets `isDeleted: { $ne: true }` added here, once.
 *
 * WHY THIS IS SAFE FOR EXISTING CODE. Both models used to be HARD-deleted
 * (`customer.deleteOne()`, `User.deleteOne()`), so every populate and lookup
 * in the app already copes with a referenced customer/user that is simply not
 * there ("—", "[Deleted User]", "Deleted customer"). A soft-deleted record now
 * reads exactly like that hard-deleted one did — the difference is that the
 * document, and who deleted it when, are still in the database to restore.
 *
 * `$ne: true`, never `false`: documents stored before this change have no
 * `isDeleted` field at all and must stay visible (the payments convention,
 * see payment.model.js). Nothing is migrated or back-filled.
 *
 * OPTING OUT. A query that names `isDeleted` itself at the top level of its
 * filter is left alone — that is how the deleted lists (`isDeleted: true`),
 * restore (`{ _id, isDeleted: true }`) and any-state lookups
 * (`isDeleted: ANY_DELETE_STATE`, e.g. "is this email taken by anyone, deleted
 * or not") are written. For an aggregate, the same rule applies to a leading
 * `$match`.
 *
 * Deletes (`deleteOne`/`deleteMany`) are deliberately NOT filtered: test
 * cleanup and any genuine purge must still reach every document.
 */

export const NOT_DELETED = { $ne: true };

// Matches true, false and a missing field (`null` matches missing in Mongo).
export const ANY_DELETE_STATE = { $in: [true, false, null] };

const FILTERED_QUERY_OPERATIONS = [
  "find",
  "findOne",
  "countDocuments",
  "distinct",
  "findOneAndUpdate",
  "findOneAndReplace",
  "updateOne",
  "updateMany",
  "replaceOne",
];

// Stages MongoDB requires to be first in a pipeline — the $match goes after.
const MUST_BE_FIRST_STAGES = ["$geoNear", "$search", "$searchMeta", "$vectorSearch", "$collStats", "$indexStats"];

function mentionsIsDeleted(filter) {
  return Boolean(filter) && Object.prototype.hasOwnProperty.call(filter, "isDeleted");
}

export default function softDeletePlugin(schema) {
  schema.add({
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    // Why, when the delete was not a person pressing Delete (the owner-approved
    // cleanup of 15 Dec 2026, customerCleanup.service.js). Payment has its own
    // `deletionReason`.
    deleteReason: { type: String, default: null },
    restoredAt: { type: Date, default: null },
    restoredBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  });

  schema.pre(FILTERED_QUERY_OPERATIONS, function excludeDeleted() {
    if (!mentionsIsDeleted(this.getFilter())) {
      this.where({ isDeleted: NOT_DELETED });
    }
  });

  schema.pre("aggregate", function excludeDeletedFromPipeline() {
    const pipeline = this.pipeline();
    const first = pipeline[0];

    if (first?.$match && mentionsIsDeleted(first.$match)) {
      return;
    }

    const insertAt = first && MUST_BE_FIRST_STAGES.some((stage) => stage in first) ? 1 : 0;
    pipeline.splice(insertAt, 0, { $match: { isDeleted: NOT_DELETED } });
  });
}
