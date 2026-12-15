import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    // Exactly one of customerId/manualClientName is set (enforced in
    // payment.validation.js) — a real Customer record, or a free-text name
    // for a client with no account in the system yet.
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
    },
    manualClientName: {
      type: String,
      trim: true,
      default: null,
    },
    // Who the money was collected FROM (§7.70) — a person at the customer,
    // not the customer itself. Optional: a customer with no contacts yet must
    // still be payable. Only ever set alongside `customerId` — a contact is
    // strictly a child of a Customer, so a manual-only entry has nothing it
    // could point at (payment.validation.js). Validated on write to belong
    // to that customer, the same way `invoiceId` is.
    contactId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Contact",
      default: null,
    },
    // The contact's name at the moment the payment was recorded. Contact
    // deletion is a HARD delete (customer.service.js#deleteContact), so
    // without this a payment would silently lose who it was collected from
    // the day that person leaves the customer's roster. Both are stored; the
    // ref is for anyone who wants the live record, the snapshot is what a
    // money record actually needs to keep.
    contactName: {
      type: String,
      trim: true,
      default: null,
    },
    date: {
      type: Date,
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    notes: {
      type: String,
      trim: true,
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    // Who physically collected the payment (e.g. a field sales rep taking
    // cash) — distinct from `recordedBy` (whoever entered it into the CRM,
    // possibly an admin doing so later). Optional: not every payment has a
    // separate collector worth naming, e.g. a bank transfer an admin
    // reconciles directly.
    collectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    // Added for partial reconciliation (§7.9/§11.3, resolved) — only ever
    // set when customerId is also set (an invoice always belongs to a real
    // Customer, so a manual-only payment has nothing to reconcile against).
    // Applying a payment with this set reduces the linked Invoice's balance
    // — see payment.service.js#applyPaymentToInvoice.
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      default: null,
    },
    // Soft delete (§7.9 audit-trail extension, 2026-07-30) — chosen over a
    // hard delete since these are financial records: the document itself is
    // never actually removed, only excluded from normal list/total queries
    // (payment.service.js#listPayments filters `isDeleted: { $ne: true }`,
    // not `isDeleted: false` — existing rows predate this field entirely, so
    // a strict `false` match would silently exclude every payment recorded
    // before this change). See paymentAuditLog.model.js for the accompanying
    // edit/delete history this pairs with.
    // Owner, Part 3 (2026-12-11): money received against a project, and how
    // it was paid. Optional and never set on payments made before this.
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", index: true },
    paymentMode: { type: String, enum: ["cash", "upi", "bank_transfer", "card", "cheque", "other"] },
    // Owner, 15 Dec 2026: UTR / cheque no., and the proof's private storage id
    // (never sent out: select false, see paymentProof.js#withProofs).
    referenceNo: { type: String, trim: true },
    proofPublicId: { type: String, select: false },
    proofType: { type: String, enum: ["image", "pdf"] },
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
    deletionReason: {
      type: String,
      trim: true,
      default: null,
    },
    // Restore (14 Dec 2026, POST /payments/:id/restore, admin only). The
    // deleted* fields above are kept after a restore as the last deletion's
    // record; the full history is in PaymentAuditLog.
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

const Payment = mongoose.model("Payment", paymentSchema);

export default Payment;
