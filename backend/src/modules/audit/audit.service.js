import mongoose from "mongoose";
import ApiError from "../../utils/ApiError.js";
import { redactSecrets } from "../../utils/redactSecrets.js";
import AuditLog, { AUDIT_ACTIONS, AUDIT_ENTITY_TYPES } from "./auditLog.model.js";
import { getAuditContext } from "./auditContext.js";

/**
 * Writing and reading the audit log (14 Dec 2026).
 *
 * WRITING NEVER FAILS THE USER'S ACTION. `recordAudit`/`recordAuditMany` are
 * called after the real change has been saved; any error writing the row is
 * caught and logged (redacted) and the action carries on as if nothing
 * happened. Losing one audit row is bad; failing someone's save because of
 * it would be worse.
 */

// A field whose VALUE must never be stored: only its name is recorded.
const SENSITIVE_FIELD = /pass(word)?|hash|token|secret|credential|otp|totp|api_?key|private_?key|two_?factor|refresh/i;

const MAX_TEXT = 500;
const MAX_LABEL = 200;

export function isSensitiveField(field) {
  return SENSITIVE_FIELD.test(field);
}

/** A simple value as stored, or `undefined` for an object/list (not simple). */
function simpleValue(value) {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString();
  if (value instanceof mongoose.Types.ObjectId) return String(value);
  if (typeof value === "string") return value.length > MAX_TEXT ? `${value.slice(0, MAX_TEXT)}…` : value;
  if (typeof value === "number" || typeof value === "boolean") return value;
  return undefined;
}

function comparable(value) {
  const simple = simpleValue(value);
  if (simple !== undefined) return JSON.stringify(simple);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/**
 * The fields (from `fields`) whose value differs between `before` and
 * `after` (plain objects). A simple value is kept as before/after; an object
 * or list, or any sensitive field, is recorded by name only.
 */
export function diffFields(before = {}, after = {}, fields = []) {
  const changes = [];

  for (const field of fields) {
    const was = before?.[field];
    const now = after?.[field];

    if (comparable(was) === comparable(now)) continue;

    if (isSensitiveField(field)) {
      changes.push({ field });
      continue;
    }

    const simpleWas = simpleValue(was);
    const simpleNow = simpleValue(now);

    if (simpleWas === undefined || simpleNow === undefined) {
      changes.push({ field });
    } else {
      changes.push({ field, before: simpleWas, after: simpleNow });
    }
  }

  return changes;
}

/** A plain-object copy of a document's current values, for a later diff. */
export function snapshot(doc) {
  if (!doc) return {};
  return typeof doc.toObject === "function" ? doc.toObject({ depopulate: true }) : { ...doc };
}

function label(text) {
  if (!text) return null;
  const value = String(text).trim();
  return value.length > MAX_LABEL ? `${value.slice(0, MAX_LABEL)}…` : value;
}

function buildEntry({ actor, action, entityType, entityId, entityLabel, changes }) {
  const { ip = null, userAgent = null } = getAuditContext();

  return {
    actorId: actor?._id || null,
    actorName: actor?.name || null,
    actorRole: actor?.role || null,
    action,
    entityType,
    entityId,
    entityLabel: label(entityLabel),
    changes: changes && changes.length ? changes : undefined,
    ip,
    userAgent,
  };
}

function logFailure(error) {
  console.error(`[audit] could not record an audit entry: ${redactSecrets(error)}`);
}

/**
 * Records one audit row. Never throws. An "updated" with no changed field is
 * skipped (a save that changed nothing is not worth a row).
 */
export async function recordAudit(entry) {
  try {
    if (entry.action === "updated" && (!entry.changes || entry.changes.length === 0)) return;
    if (!entry.entityId) return;
    await AuditLog.create(buildEntry(entry));
  } catch (error) {
    logFailure(error);
  }
}

/** Records many rows in one write (a bulk delete). Never throws. */
export async function recordAuditMany(entries) {
  try {
    const rows = entries.filter((e) => e.entityId).map(buildEntry);
    if (rows.length) await AuditLog.insertMany(rows);
  } catch (error) {
    logFailure(error);
  }
}

// --- Reading (admin only, at the route) ------------------------------------

const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 25;

function parseDay(value, name) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new ApiError(400, `"${name}" is not a valid date`);
  return date;
}

function checkId(value, name) {
  if (!mongoose.isValidObjectId(value)) throw new ApiError(400, `"${name}" is not a valid id`);
  return new mongoose.Types.ObjectId(String(value));
}

/**
 * `GET /audit-log` — newest first. Filters: entityType, action, actorId,
 * entityId, from / to (whole days, `to` inclusive). Paged (default 25, at
 * most 100 a page).
 */
export async function listAuditLog({ entityType, action, actorId, entityId, from, to, page, limit } = {}) {
  const filter = {};

  if (entityType) {
    if (!AUDIT_ENTITY_TYPES.includes(entityType)) {
      throw new ApiError(400, `entityType must be one of: ${AUDIT_ENTITY_TYPES.join(", ")}`);
    }
    filter.entityType = entityType;
  }

  if (action) {
    if (!AUDIT_ACTIONS.includes(action)) {
      throw new ApiError(400, `action must be one of: ${AUDIT_ACTIONS.join(", ")}`);
    }
    filter.action = action;
  }

  if (actorId) filter.actorId = checkId(actorId, "actorId");
  if (entityId) filter.entityId = checkId(entityId, "entityId");

  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = parseDay(from, "from");
    if (to) {
      const end = parseDay(to, "to");
      end.setUTCDate(end.getUTCDate() + 1);
      filter.createdAt.$lt = end;
    }
  }

  const pageNumber = Math.max(1, Number.parseInt(page, 10) || 1);
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Number.parseInt(limit, 10) || DEFAULT_PAGE_SIZE));

  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((pageNumber - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return { items, total, page: pageNumber, limit: pageSize };
}

// --- Labels: how each kind of record is named in the log ------------------

export function leadLabel(lead) {
  if (!lead) return null;
  return lead.companyName ? `${lead.name} (${lead.companyName})` : lead.name;
}

export function userLabel(user) {
  if (!user) return null;
  return user.role ? `${user.name} (${user.role})` : user.name;
}
