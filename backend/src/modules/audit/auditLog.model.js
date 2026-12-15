import mongoose from "mongoose";

/**
 * One row per create / edit / delete / restore / bulk delete (14 Dec 2026).
 * Added because every lead on production was bulk-deleted on 10 Dec and
 * nothing recorded who did it.
 *
 * Everything a reader needs is SNAPSHOTTED at write time — the actor's name
 * and role, the record's label — so a row still reads correctly after the
 * person or the record is renamed or deleted. Rows are only ever inserted;
 * nothing in the app updates or deletes them.
 *
 * `changes` holds, for an edit, each changed field's name and — for a simple
 * value (text, number, yes/no, date, id) — its value before and after. A
 * password, hash, token, secret or credential field is recorded by NAME only
 * (audit.service.js#diffFields), never its value.
 */
export const AUDIT_ACTIONS = ["created", "updated", "deleted", "restored", "bulk_deleted"];
export const AUDIT_ENTITY_TYPES = ["lead", "customer", "project", "payment", "user", "contract", "contact", "amc"];

const changeSchema = new mongoose.Schema(
  {
    field: { type: String, required: true },
    before: { type: mongoose.Schema.Types.Mixed },
    after: { type: mongoose.Schema.Types.Mixed },
  },
  { _id: false, minimize: true }
);

const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    actorName: { type: String, default: null },
    actorRole: { type: String, default: null },
    action: { type: String, enum: AUDIT_ACTIONS, required: true },
    entityType: { type: String, enum: AUDIT_ENTITY_TYPES, required: true },
    entityId: { type: mongoose.Schema.Types.ObjectId, required: true },
    entityLabel: { type: String, default: null },
    changes: { type: [changeSchema], default: undefined },
    ip: { type: String, default: null },
    userAgent: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });

const AuditLog = mongoose.model("AuditLog", auditLogSchema);

export default AuditLog;
