import mongoose from "mongoose";
import ApiError from "../../utils/ApiError.js";
import Payment from "./payment.model.js";
import PaymentAuditLog from "./paymentAuditLog.model.js";
import Invoice from "../customer/invoice.model.js";
import Contact from "../customer/contact.model.js";
import Customer from "../customer/customer.model.js";
import { ANY_DELETE_STATE } from "../../utils/softDelete.plugin.js";
import { checkEditWithinPending, projectForPayment } from "../project/project.service.js";
import { checkProof, cleanReference, storeProof, withProofs } from "./paymentProof.js";
import { recordAudit, diffFields } from "../audit/audit.service.js";

/**
 * How a payment is named in the audit log: "₹5,000 from Acme Solar on
 * 2026-12-01". The customer is looked up whether or not it is deleted.
 */
async function paymentLabel(payment) {
  let who = payment.manualClientName || "";
  if (payment.customerId) {
    const customer = await Customer.findOne({ _id: payment.customerId, isDeleted: ANY_DELETE_STATE })
      .select("companyName")
      .lean();
    who = customer?.companyName || who;
  }
  const amount = `₹${Number(payment.amount || 0).toLocaleString("en-IN")}`;
  const day = payment.date ? new Date(payment.date).toISOString().slice(0, 10) : "";
  return [amount, who && `from ${who}`, day && `on ${day}`].filter(Boolean).join(" ");
}

async function auditPayment(payment, action, requestingUser, changes) {
  try {
    await recordAudit({
      actor: requestingUser,
      action,
      entityType: "payment",
      entityId: payment._id,
      entityLabel: await paymentLabel(payment),
      changes,
    });
  } catch {
    // recordAudit never throws; paymentLabel's read is the only risk, and an
    // audit row must never fail the payment itself.
  }
}

/**
 * Payments are a CASH LOG (§7.70, decided 2026-09-18) — they record money
 * received and do not touch invoices.
 *
 * The `invoiceId` branch below is the earlier "partial reconciliation"
 * design (§7.9/§11.3) and is deliberately left in place, untouched and
 * unreachable: no UI ever sends `invoiceId`, no endpoint returns invoices,
 * and the customer page's Invoice History was removed. It is out of scope
 * to extend or remove. A payment with `customerId` and no `invoiceId` — which
 * is every payment the app can actually produce — is a plain log entry.
 */
export async function createPayment(payload, requestingUser, file) {
  const { customerId, manualClientName, invoiceId, contactId, projectId } = payload;
  const proof = checkProof(file);
  const referenceNo = cleanReference(payload.referenceNo);

  let invoice = null;
  let contact = null;

  if (customerId && invoiceId) {
    invoice = await resolveInvoiceForReconciliation(customerId, invoiceId);
  }

  if (customerId && contactId) {
    contact = await resolveContactForPayment(customerId, contactId);
  }

  // The same over-pending check as the project page's own form.
  const project = projectId ? await projectForPayment(projectId, customerId, payload.amount, requestingUser) : null;
  // Uploaded last, once nothing else can refuse the payment.
  const stored = await storeProof(proof);

  const payment = await Payment.create({
    ...stored,
    customerId: customerId || null,
    projectId: project ? project._id : undefined,
    paymentMode: payload.paymentMode,
    referenceNo: referenceNo || undefined,
    manualClientName: manualClientName || null,
    contactId: contact ? contact._id : null,
    // Snapshotted here, at write time (§7.70) — see payment.model.js for why
    // the name is kept separately from the ref.
    contactName: contact ? contact.name : null,
    date: new Date(payload.date),
    amount: payload.amount,
    notes: payload.notes,
    recordedBy: requestingUser._id,
    collectedBy: payload.collectedBy || null,
    invoiceId: invoice ? invoice._id : null,
  });

  if (invoice) {
    await applyPaymentToInvoice(invoice, payload.amount);
  }

  await auditPayment(payment, "created", requestingUser);

  return payment;
}

/**
 * The contact must belong to the customer the payment is for — never allows
 * attributing a payment to a person at a different customer. Same shape as
 * `resolveInvoiceForReconciliation` below, on purpose.
 */
async function resolveContactForPayment(customerId, contactId) {
  const contact = await Contact.findOne({ _id: contactId, customerId });

  if (!contact) {
    throw new ApiError(400, "contactId does not match an existing contact for this customer");
  }

  return contact;
}

/**
 * One customer's own payments (§7.70) — what the customer detail page's
 * Payments section lists. The caller (customer.service.js) has already
 * resolved that the requesting user may see this customer; this function
 * only knows how to list payments, including which ones count as deleted.
 * Returns the same `{ items, total, page, limit }` envelope as `listPayments`
 * so the frontend handles both responses identically.
 */
export async function listPaymentsForCustomer(customerId, requestingUser) {
  const filter = { customerId, isDeleted: { $ne: true } };
  const items = await Payment.find(filter).select("+proofPublicId").sort({ date: -1 });

  return { items: await withProofs(items, requestingUser), total: items.length, page: 1, limit: null };
}

/**
 * Validates the invoice belongs to the given customer (never allows linking
 * to another customer's invoice) and actually has a balance to reconcile
 * against — a `draft` invoice created without a `Contract.amount` has
 * `balance: null` (§6.3), which can't sensibly be reduced. A `cancelled`
 * invoice is rejected too — reconciling money against a cancelled invoice
 * doesn't make sense.
 */
async function resolveInvoiceForReconciliation(customerId, invoiceId) {
  const invoice = await Invoice.findOne({ _id: invoiceId, customerId });

  if (!invoice) {
    throw new ApiError(400, "invoiceId does not match an existing invoice for this customer");
  }

  if (invoice.balance === null || invoice.balance === undefined) {
    throw new ApiError(400, "This invoice has no balance set and cannot be reconciled against");
  }

  if (invoice.status === "cancelled") {
    throw new ApiError(400, "Cannot apply a payment to a cancelled invoice");
  }

  return invoice;
}

/**
 * Reduces the invoice's balance by the payment amount. Reaching exactly 0 →
 * `status: "paid"`; anything left over (including an overpayment, clamped to
 * 0 rather than going negative — a stated v1 simplification, no
 * refund/credit tracking) → `status: "partially_paid"`, the value added to
 * `INVOICE_STATUSES` for this task (see invoice.model.js).
 */
async function applyPaymentToInvoice(invoice, amount) {
  const newBalance = Math.max(0, invoice.balance - amount);

  invoice.balance = newBalance;
  invoice.status = newBalance === 0 ? "paid" : "partially_paid";

  await invoice.save();
}

// Same `from`/`to` convention already used by Attendance/TravelLog's report
// generators (`generateAttendanceReport`/`generateTravelLogReport`) — parsed
// as plain date strings, range inclusive on both ends via `$lt` + one day
// added to `to` rather than time-of-day math. Not invented fresh for this.
function addOneDay(date) {
  const next = new Date(date);
  next.setDate(next.getDate() + 1);
  return next;
}

/**
 * Admin-only (§5's matrix: `payments.view`/`create` are "–" for every other
 * role) — no ownership scoping at all, unlike every other module in this
 * codebase; gated entirely at the route (`authorize("payments", "view")`).
 *
 * `page`/`limit` are the first real server-side pagination in this backend
 * (every other list endpoint returns its full result set and lets the
 * frontend's AntD `Table` paginate client-side) — the Payments page
 * genuinely needs it since payment history only grows. Both optional:
 * omitting `limit` returns every matching row unpaginated (`limit: null` in
 * the response), which is what `PaymentsThisMonthWidget` — the one existing
 * caller, predating this change — relies on.
 */
export async function listPayments({ from, to, page, limit } = {}) {
  const dateFilter = {};

  if (from) {
    dateFilter.$gte = new Date(from);
  }

  if (to) {
    dateFilter.$lt = addOneDay(new Date(to));
  }

  // `$ne: true` (not `isDeleted: false`) — every payment recorded before the
  // 2026-07-30 audit-trail extension has no `isDeleted` field at all, and a
  // strict `false` match would exclude every one of those pre-existing rows
  // rather than only the genuinely soft-deleted ones. See payment.model.js.
  const filter = { isDeleted: { $ne: true } };

  if (Object.keys(dateFilter).length > 0) {
    filter.date = dateFilter;
  }

  const total = await Payment.countDocuments(filter);

  let query = Payment.find(filter).select("+proofPublicId").sort({ date: -1 });

  const pageNumber = Number(page) || 1;
  const limitNumber = Number(limit) || null;

  if (limitNumber) {
    query = query.skip((pageNumber - 1) * limitNumber).limit(limitNumber);
  }

  const items = await query;

  return { items, total, page: pageNumber, limit: limitNumber };
}

// --- Edit/delete audit trail (§7.9 extension, 2026-07-30) ----------------

const EDITABLE_PAYMENT_FIELDS = ["amount", "date", "notes", "collectedBy", "paymentMode", "referenceNo"];

/**
 * A plain-object snapshot of the fields `PaymentAuditLog.previousValues`
 * cares about — not the full Mongoose document (which carries internal
 * bookkeeping this audit trail has no use for).
 */
function snapshotPayment(payment) {
  return {
    customerId: payment.customerId,
    manualClientName: payment.manualClientName,
    contactId: payment.contactId,
    contactName: payment.contactName,
    date: payment.date,
    amount: payment.amount,
    notes: payment.notes,
    paymentMode: payment.paymentMode,
    referenceNo: payment.referenceNo,
    recordedBy: payment.recordedBy,
    collectedBy: payment.collectedBy,
    invoiceId: payment.invoiceId,
  };
}

async function findActivePaymentOrThrow(paymentId) {
  const payment = await Payment.findOne({ _id: paymentId, isDeleted: { $ne: true } }).select("+proofPublicId");

  if (!payment) {
    throw new ApiError(404, "Payment not found");
  }

  return payment;
}

/**
 * `customerId`/`manualClientName`/`invoiceId` are deliberately NOT editable
 * through this path — they're the payment's reconciliation identity
 * (§7.9/§11.3), and re-pointing a payment at a different customer/invoice
 * after the fact has knock-on effects on that invoice's balance this task
 * doesn't ask for. Editing here is scoped to correcting a mistaken
 * amount/date/notes/collectedBy/method/reference, not moving money between accounts.
 */
export async function updatePayment(paymentId, payload, requestingUser) {
  if (!payload.reason || !payload.reason.trim()) {
    throw new ApiError(400, "A reason is required to edit a payment");
  }

  const payment = await findActivePaymentOrThrow(paymentId);
  const previousValues = snapshotPayment(payment);
  if (payload.amount > payment.amount) {
    await checkEditWithinPending(payment, payload.amount, requestingUser, payload.confirmOverPending === true);
  }

  EDITABLE_PAYMENT_FIELDS.forEach((field) => {
    if (payload[field] !== undefined) {
      if (field === "date") payment.date = new Date(payload.date);
      else if (field === "referenceNo") payment.referenceNo = cleanReference(payload.referenceNo);
      else payment[field] = payload[field];
    }
  });

  await payment.save();

  await auditPayment(payment, "updated", requestingUser, diffFields(previousValues, snapshotPayment(payment), EDITABLE_PAYMENT_FIELDS));

  await PaymentAuditLog.create({
    paymentId: payment._id,
    action: "edited",
    changedBy: requestingUser._id,
    reason: payload.reason.trim(),
    previousValues,
  });

  return payment;
}

export async function softDeletePayment(paymentId, reason, requestingUser) {
  if (!reason || !reason.trim()) {
    throw new ApiError(400, "A reason is required to delete a payment");
  }

  const payment = await findActivePaymentOrThrow(paymentId);
  const previousValues = snapshotPayment(payment);

  payment.isDeleted = true;
  payment.deletedAt = new Date();
  payment.deletedBy = requestingUser._id;
  payment.deletionReason = reason.trim();
  await payment.save();

  await auditPayment(payment, "deleted", requestingUser);

  await PaymentAuditLog.create({
    paymentId: payment._id,
    action: "deleted",
    changedBy: requestingUser._id,
    reason: reason.trim(),
    previousValues,
  });

  return payment;
}

const DEFAULT_RESTORE_REASON = "Restored by an admin";

/**
 * Undoes a soft delete (14 Dec 2026) — admin only, at the route
 * (`requireAdmin`, not a `payments.*` action: the accountant may view,
 * create and edit payments, but bringing a deleted one back into the books is
 * the admin's call). 404 unless the payment exists AND is deleted. Writes a
 * "restored" PaymentAuditLog entry; a reason is optional here (the delete
 * already recorded why it went), defaulting to DEFAULT_RESTORE_REASON.
 *
 * Like the delete, this does not touch a linked invoice's balance — deleting
 * never gave the amount back to the invoice, so restoring takes nothing off.
 */
export async function restorePayment(paymentId, reason, requestingUser) {
  if (!mongoose.isValidObjectId(paymentId)) {
    throw new ApiError(404, "Deleted payment not found");
  }

  const payment = await Payment.findOne({ _id: paymentId, isDeleted: true }).select("+proofPublicId");

  if (!payment) {
    throw new ApiError(404, "Deleted payment not found");
  }

  const previousValues = snapshotPayment(payment);
  const auditReason = typeof reason === "string" && reason.trim() ? reason.trim() : DEFAULT_RESTORE_REASON;

  payment.isDeleted = false;
  payment.restoredAt = new Date();
  payment.restoredBy = requestingUser._id;
  await payment.save();

  await auditPayment(payment, "restored", requestingUser);

  await PaymentAuditLog.create({
    paymentId: payment._id,
    action: "restored",
    changedBy: requestingUser._id,
    reason: auditReason,
    previousValues,
  });

  return payment;
}

/**
 * `GET /payments/deleted` (14 Dec 2026) — admin only (route). Every deleted
 * payment, most recently deleted first, with the customer's name and who
 * deleted it, for the admin's Deleted items page.
 */
export async function listDeletedPayments() {
  return Payment.find({ isDeleted: true })
    .select("+proofPublicId")
    .sort({ deletedAt: -1 })
    .populate({ path: "customerId", select: "companyName", match: { isDeleted: ANY_DELETE_STATE } })
    .populate("deletedBy", "name email");
}

/**
 * Returns history for a payment regardless of whether it's since been
 * soft-deleted (deliberately not filtered by `isDeleted` the way
 * `listPayments`/`findActivePaymentOrThrow` are) — the audit trail's whole
 * purpose is to remain inspectable after a delete, not just before one.
 * 404s only if the payment never existed at all.
 */
export async function getPaymentAuditLog(paymentId) {
  const payment = await Payment.findById(paymentId);

  if (!payment) {
    throw new ApiError(404, "Payment not found");
  }

  return PaymentAuditLog.find({ paymentId }).sort({ createdAt: -1 });
}
