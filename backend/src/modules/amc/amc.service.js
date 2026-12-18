import ApiError from "../../utils/ApiError.js";
import { can } from "../../helpers/permission.helper.js";
import { createNotification } from "../notification/notification.service.js";
import AMC from "./amc.model.js";
import Customer from "../customer/customer.model.js";
import User from "../user/user.model.js";
import { STAFF_ONLY } from "../user/staffOnly.js";
import { amcServiceLabel, includedServices } from "./amcServices.js";
import { buildVisitHistory } from "./amcVisits.service.js";
import { createCustomer, getVisibleCustomerIds, resolveCustomerIdScopeFilter } from "../customer/customer.service.js";

/**
 * smartrays.md: "AMC ... ask which create client or convert client" — §7.10's
 * `flow: "new_customer"|"existing_customer"`. `new_customer` creates a real
 * `Customer` inline (reusing `customer.service.js#createCustomer` directly,
 * the same cross-module direct-call pattern already used elsewhere, e.g.
 * lead→customer conversion — not a duplicated creation path) before creating
 * the AMC record against it; `existing_customer` attaches to a `customerId`
 * that must already exist and be within the requesting user's scope.
 */
export async function createAMC(payload, requestingUser) {
  assertEndAfterStart(payload.startDate, payload.renewalDate);
  // Checked BEFORE a new customer is created, so a refused AMC never leaves
  // a customer behind (15 Dec audit).
  const plan = await resolvePlanFields(payload);

  const resolvedCustomerId =
    payload.flow === "new_customer"
      ? (await createCustomer(payload.newCustomerPayload, requestingUser))._id
      : await resolveExistingCustomerInScope(payload.customerId, requestingUser);

  const created = await AMC.create({
    customerId: resolvedCustomerId,
    amount: payload.amount ?? null,
    startDate: payload.startDate,
    renewalDate: payload.renewalDate,
    createdFromFlow: payload.flow,
    ...plan,
  });
  await notifyNewAmcStaff(created, new Set(), requestingUser);

  return getDecoratedAMC(created._id);
}

/**
 * What the AMC includes and who does it (2026-12-11, 2026-12-15) — only the
 * fields that were actually sent come back, so an older client that never
 * sends them changes nothing. Staff must be active, non-customer users.
 *
 * `cleaningsPerYear` and the panel cleaning entry of `servicesIncluded` are
 * one number in two places, kept equal here whichever of them was sent
 * (`current` is the AMC being edited or renewed).
 */
async function resolvePlanFields(payload, current = null) {
  const fields = {};

  if (payload.cleaningsPerYear !== undefined) {
    fields.cleaningsPerYear = payload.cleaningsPerYear === null || payload.cleaningsPerYear === "" ? null : Number(payload.cleaningsPerYear);
  }

  if (payload.cleaningStaffIds !== undefined) {
    const ids = [...new Set((payload.cleaningStaffIds || []).map(String))];
    if (ids.length > 0) {
      const found = await User.countDocuments({ _id: { $in: ids }, isActive: true, role: { $ne: "customer" }, ...STAFF_ONLY });
      if (found !== ids.length) {
        throw new ApiError(400, "Please choose active staff members for cleaning");
      }
    }
    fields.cleaningStaffIds = ids;
  }

  if (payload.servicesIncluded !== undefined) {
    const ids = [...new Set(payload.servicesIncluded.map((item) => item.staffId && String(item.staffId)).filter(Boolean))];
    if (ids.length > 0) {
      const found = await User.countDocuments({ _id: { $in: ids }, isActive: true, role: { $ne: "customer" }, ...STAFF_ONLY });
      if (found !== ids.length) {
        throw new ApiError(400, "Please choose active staff members for the AMC services");
      }
    }
    fields.servicesIncluded = payload.servicesIncluded.map((item) => ({
      type: item.type,
      visitsPerYear: item.visitsPerYear ?? null,
      staffId: item.staffId || null,
      note: item.type === "other" ? item.note.trim() : "",
    }));
    fields.cleaningsPerYear = fields.servicesIncluded.find((item) => item.type === "panel_cleaning")?.visitsPerYear ?? null;
  } else if (fields.cleaningsPerYear !== undefined && current?.servicesIncluded?.length) {
    fields.servicesIncluded = current.toObject().servicesIncluded.map((item) =>
      item.type === "panel_cleaning" ? { ...item, visitsPerYear: fields.cleaningsPerYear } : item
    );
    if (!fields.servicesIncluded.some((item) => item.type === "panel_cleaning")) {
      fields.cleaningsPerYear = null;
    }
  }

  return fields;
}

/**
 * The end (renewal) date must come after the start date — on create and edit
 * too, not only on renew (15 Dec audit: an AMC ending a year before it began
 * was accepted from the API).
 */
function assertEndAfterStart(startDate, renewalDate) {
  if (new Date(renewalDate) <= new Date(startDate)) {
    throw new ApiError(400, "renewalDate must be after startDate");
  }
}

/** One record, with the customer's and the cleaning staff's names. */
async function getDecoratedAMC(amcId) {
  const record = await AMC.findById(amcId)
    .populate("customerId", "companyName")
    .populate("cleaningStaffIds", "name")
    .populate("servicesIncluded.staffId", "name");
  return decorateAMC(record);
}

/** GET /amc/cleaning-staff — who can be picked as cleaning staff. */
export async function listCleaningStaffOptions() {
  return User.find({ isActive: true, role: { $ne: "customer" }, ...STAFF_ONLY }).select("_id name department").sort({ name: 1 }).lean();
}

async function resolveExistingCustomerInScope(customerId, requestingUser) {
  const customer = await Customer.findById(customerId);

  if (!customer) {
    throw new ApiError(400, "customerId does not match an existing customer");
  }

  const visibleCustomerIds = await getVisibleCustomerIds(requestingUser);

  if (visibleCustomerIds && !visibleCustomerIds.some((id) => String(id) === String(customerId))) {
    throw new ApiError(400, "customerId is outside your scope");
  }

  return customerId;
}

/**
 * `view`/`edit` — "own team" (manager) / "own" (sales_associate) per §5's
 * matrix, resolved via the underlying Customer's ownership
 * (`getVisibleCustomerIds`) since AMC has no separate `ownerId` field of its
 * own. An admin is unrestricted except for soft-deleted customers, whose
 * AMC records are hidden with them (14 Dec 2026) — see
 * customer.service.js#resolveCustomerIdScopeFilter.
 */
async function resolveAMCFilter(requestingUser) {
  return resolveCustomerIdScopeFilter(requestingUser);
}

/**
 * What a person may READ (18 Dec 2026): their usual scope, plus every AMC
 * they are cleaning or service staff on — even without amc.view (an
 * accountant put on an AMC must be able to find it). Edits keep using
 * resolveAMCFilter alone. A deleted customer's AMC stays hidden either way.
 */
function staffClause(requestingUser) {
  return { $or: [{ cleaningStaffIds: requestingUser._id }, { "servicesIncluded.staffId": requestingUser._id }] };
}
async function resolveAMCReadFilter(requestingUser) {
  if (requestingUser.role === "admin") return resolveAMCFilter(requestingUser);
  const deletedCustomerIds = await Customer.distinct("_id", { isDeleted: true });
  const mine = deletedCustomerIds.length > 0 ? { $and: [staffClause(requestingUser), { customerId: { $nin: deletedCustomerIds } }] } : staffClause(requestingUser);
  if (!can(requestingUser, "amc", "view")) return mine;
  return { $or: [await resolveAMCFilter(requestingUser), mine] };
}

/** Everyone named on an AMC to do its work. */
function staffOf(amc) {
  const ids = [...(amc.cleaningStaffIds || []), ...(amc.servicesIncluded || []).map((item) => item.staffId)];
  return new Set(ids.filter(Boolean).map(String));
}

/** Tells each person newly put on an AMC (never the one making the change). */
async function notifyNewAmcStaff(amc, staffBefore, requestingUser) {
  const fresh = [...staffOf(amc)].filter((id) => !staffBefore.has(id) && id !== String(requestingUser._id));
  if (fresh.length === 0) return;
  const customer = await Customer.findById(amc.customerId).select("companyName").lean();
  const message = `You are on the AMC for ${customer?.companyName || "a customer"}`;
  for (const userId of fresh) await createNotification(userId, "amc_assigned", message, { module: "amc", id: amc._id });
}

/**
 * "Expiring soon" threshold (2026-08-05) — an ACTIVE record whose
 * `renewalDate` falls within the next 30 days. Computed server-side and
 * returned as `isExpiringSoon` on every AMC response so the threshold lives
 * in exactly one place; the frontend renders the flag rather than
 * re-deriving "what counts as soon" from raw dates and drifting from this.
 *
 * Already-expired records are excluded deliberately: a record whose renewal
 * date has passed is expired, not "expiring", and the two need visually
 * distinct treatment in the UI. An `expired`-status record is never
 * "expiring soon" either, regardless of its dates.
 */
const EXPIRING_SOON_DAYS = 30;

export function decorateAMC(amc, now = new Date()) {
  const record = typeof amc.toObject === "function" ? amc.toObject() : { ...amc };
  const renewalDate = record.renewalDate ? new Date(record.renewalDate) : null;

  // When `customerId` was populated, flatten it back to a plain id and lift
  // the name onto `customerName`. Existing callers keep receiving a bare
  // `customerId` exactly as before — the Customer Detail page compares it as
  // a string — and the panel gets the name without a second request.
  if (record.customerId && typeof record.customerId === "object" && record.customerId._id) {
    // `companyName` is the Customer model's display field — there is no
    // `name` on it.
    record.customerName = record.customerId.companyName ?? null;
    record.customerId = record.customerId._id;
  }

  // Cleaning staff (2026-12-11): ids stay in `cleaningStaffIds`; names, when
  // populated, ride along in `cleaningStaff`. Older records have neither.
  const staff = Array.isArray(record.cleaningStaffIds) ? record.cleaningStaffIds : [];
  record.cleaningStaff = staff
    .filter((person) => person && typeof person === "object" && person._id)
    .map((person) => ({ _id: person._id, name: person.name ?? null }));
  record.cleaningStaffIds = staff.map((person) => (person && typeof person === "object" && person._id ? person._id : person));
  record.cleaningsPerYear = record.cleaningsPerYear ?? null;

  // Every AMC answers with its services; an older one reads as panel cleaning
  // (amcServices.js) without anything being stored.
  record.servicesIncluded = includedServices(record).map((item) => ({
    type: item.type,
    label: amcServiceLabel(item),
    visitsPerYear: item.visitsPerYear ?? null,
    staffId: item.staffId?._id ?? item.staffId ?? null,
    staffName: item.staffId?.name ?? null,
    note: item.note ?? "",
  }));

  const soonCutoff = new Date(now);
  soonCutoff.setDate(soonCutoff.getDate() + EXPIRING_SOON_DAYS);

  record.isExpiringSoon =
    record.status === "active" && renewalDate != null && renewalDate >= now && renewalDate <= soonCutoff;

  return record;
}

/**
 * `?customerId=` (2026-08-05) narrows to one customer — added for the
 * Customer Detail page's own AMC section, which needs exactly that
 * customer's records. Layered ON TOP of the role scope rather than
 * replacing it: a caller asking for a customer outside their own scope
 * still gets nothing back, because `resolveAMCFilter`'s `customerId: { $in:
 * visible }` and this equality filter are both applied.
 */
export async function listAMC(requestingUser, filters = {}) {
  const scopeFilter = await resolveAMCReadFilter(requestingUser);
  const query = { ...scopeFilter };
  const conditions = [];

  if (filters.customerId) {
    // Intersect rather than overwrite — `scopeFilter.customerId` is an
    // `$in` over the caller's visible customers when they aren't admin.
    conditions.push({ customerId: filters.customerId });
  }

  if (filters.expiringSoon) {
    conditions.push(expiringSoonCondition());
  }

  // `populate` — ONE query with a join, not one lookup per record. The
  // Customers list already fires a `/customers/:id/contracts` request per row
  // (a known N+1); the renewals panel above it must not add a second, so the
  // customer's name rides along on the same query that fetched the AMCs.
  if (filters.status) {
    conditions.push({ status: filters.status });
  }

  if (conditions.length > 0) {
    query.$and = conditions;
  }

  const records = await AMC.find(query)
    .populate("customerId", "companyName")
    .populate("cleaningStaffIds", "name")
    .populate("servicesIncluded.staffId", "name")
    .sort({ renewalDate: 1 });

  // Staff who see an AMC only because they work on it are not told its price.
  const seesPrice = requestingUser.role === "admin" || can(requestingUser, "amc", "view") || can(requestingUser, "payments", "view");
  return records.map((record) => {
    const decorated = decorateAMC(record);
    if (!seesPrice) decorated.amount = null;
    return decorated;
  });
}

/** GET /amc/:id/visits — visit history per service, in the AMC's own scope. */
export async function getAMCVisits(amcId, requestingUser) {
  const filter = await resolveAMCReadFilter(requestingUser);
  const amc = await AMC.findOne({ _id: amcId, ...filter }).lean();

  if (!amc) {
    throw new ApiError(404, "AMC record not found");
  }

  return buildVisitHistory(amc);
}

/**
 * "Needs attention": ACTIVE records that either expire within the next
 * `EXPIRING_SOON_DAYS` or have already passed their renewal date.
 *
 * Deliberately WIDER than `decorateAMC`'s `isExpiringSoon` flag, which
 * excludes already-expired records because that flag drives an amber
 * "expiring soon" badge and an overdue record is a different (worse) state.
 * The renewals panel wants both — an AMC that lapsed last week is the most
 * urgent thing on the list, not something to hide — so the two are separate
 * on purpose rather than one reused for both jobs.
 *
 * `status: "active"` is the gate in both cases: a record already marked
 * `expired` (typically because it was renewed, which sets that status) has
 * been dealt with and must not reappear in the panel.
 */
export function expiringSoonCondition(now = new Date()) {
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() + EXPIRING_SOON_DAYS);

  return { status: "active", renewalDate: { $lte: cutoff } };
}

const AMC_UPDATABLE_FIELDS = ["amount", "startDate", "renewalDate", "status"];

export async function updateAMC(amcId, payload, requestingUser) {
  const filter = await resolveAMCFilter(requestingUser);
  const amc = await AMC.findOne({ _id: amcId, ...filter });

  if (!amc) {
    throw new ApiError(404, "AMC record not found");
  }

  AMC_UPDATABLE_FIELDS.forEach((field) => {
    if (payload[field] !== undefined) {
      amc[field] = payload[field];
    }
  });

  assertEndAfterStart(amc.startDate, amc.renewalDate);

  const staffBefore = staffOf(amc);
  Object.assign(amc, await resolvePlanFields(payload, amc));

  await amc.save();
  await notifyNewAmcStaff(amc, staffBefore, requestingUser);

  return getDecoratedAMC(amc._id);
}

/**
 * Renew (2026-08-05) — closes the current term and opens the next one as a
 * SEPARATE record. The old record's `status` becomes `expired` and nothing
 * else about it is touched: its `amount`, `startDate` and `renewalDate` are
 * left exactly as they were, because preserving what each historical term
 * actually cost and covered is the entire point of chaining rather than
 * editing dates forward in place.
 *
 * Defaults, all overridable in the body:
 * - `startDate` = the old record's `renewalDate`, so terms abut with no gap
 *   and no overlap.
 * - `renewalDate` = that start date + 1 year.
 * - `amount` = carried over from the old record.
 *
 * Same permission gate and same scope resolution as `updateAMC` (the route
 * uses `authorize("amc", "edit")`, and the lookup below reuses
 * `resolveAMCFilter`), so renewing is exactly as privileged as editing —
 * no new permission key.
 */
export async function renewAMC(amcId, payload = {}, requestingUser) {
  const filter = await resolveAMCFilter(requestingUser);
  const current = await AMC.findOne({ _id: amcId, ...filter });

  if (!current) {
    throw new ApiError(404, "AMC record not found");
  }

  // One renewal per term (15 Dec audit): a second click, or a second open
  // tab, made two active terms for the same customer.
  if (await AMC.exists({ previousAmcId: current._id })) {
    throw new ApiError(400, "This AMC has already been renewed");
  }

  const startDate = payload.startDate ? new Date(payload.startDate) : new Date(current.renewalDate);
  const renewalDate = payload.renewalDate ? new Date(payload.renewalDate) : addOneYear(startDate);

  if (renewalDate <= startDate) {
    throw new ApiError(400, "renewalDate must be after startDate");
  }

  const renewed = await AMC.create({
    customerId: current.customerId,
    amount: payload.amount !== undefined ? payload.amount : current.amount,
    startDate,
    renewalDate,
    status: "active",
    // The renewal inherits how the ORIGINAL relationship began — this field
    // records which flow first created the AMC, and a renewal doesn't
    // change that history.
    createdFromFlow: current.createdFromFlow,
    previousAmcId: current._id,
    // The services, visits and staff carry over unless the renewal sets its own.
    cleaningsPerYear: current.cleaningsPerYear ?? undefined,
    cleaningStaffIds: current.cleaningStaffIds?.length ? current.cleaningStaffIds : undefined,
    servicesIncluded: current.servicesIncluded?.length ? current.toObject().servicesIncluded : undefined,
    ...(await resolvePlanFields(payload, current)),
  });

  // Only after the new term exists, and only `status` — see the docblock
  // above for why the old record's money and dates stay frozen.
  current.status = "expired";
  await current.save();

  return getDecoratedAMC(renewed._id);
}

/**
 * Calendar-year arithmetic, not `+365 days` — a term starting 2026-02-29
 * should renew on 2027-02-28/03-01 per the calendar, and day-counting drifts
 * across leap years. `setFullYear` handles that the way a human reading
 * "one year later" expects.
 */
function addOneYear(date) {
  const next = new Date(date);
  next.setFullYear(next.getFullYear() + 1);

  return next;
}
