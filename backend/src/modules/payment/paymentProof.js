import multer from "multer";
import ApiError from "../../utils/ApiError.js";
import { uploadPaymentProof, signedPaymentProofUrl } from "../../services/cloudinary.service.js";
import { can } from "../../helpers/permission.helper.js";
import Project from "../project/project.model.js";
import { detectImageType } from "../ticket/publicComplaint.service.js";
import { PAYMENT_MODES } from "../expense/expense.constants.js";

/**
 * Proof of a payment (owner, 15 Dec 2026): an optional photo or PDF, 4 MB at
 * most (the live host refuses a request over about 4.5 MB before the CRM sees
 * it). Stored privately and shown only through a short-lived signed link, to
 * the people proofOpener() names. Shared by POST /payments and
 * POST /projects/:id/receipts.
 */
export const PROOF_MAX_BYTES = 4 * 1024 * 1024;
const PDF = "application/pdf";
const REFERENCE_MAX = 100;

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: PROOF_MAX_BYTES, files: 1 } }).single("proof");

/** Reads the form with its file. A plain JSON request passes through untouched. */
export function receiveProof(req, res, next) {
  upload(req, res, (error) => {
    if (error?.code === "LIMIT_FILE_SIZE") return next(new ApiError(400, "The proof is too big. Choose a file under 4 MB."));
    if (error) return next(new ApiError(400, "The proof could not be read. Please choose it again."));
    // A form carries text only; a JSON amount must still be a number.
    if (req.is("multipart/form-data") && typeof req.body.amount === "string" && req.body.amount.trim()) {
      req.body.amount = Number(req.body.amount);
    }
    return next();
  });
}

/** The file's real type by its first bytes (never its name), or a 400. Null without a file. */
export function checkProof(file) {
  if (!file?.buffer) return null;
  const mimeType = file.buffer.subarray(0, 5).toString("latin1") === "%PDF-" ? PDF : detectImageType(file.buffer);
  if (!mimeType) throw new ApiError(400, "The proof must be a photo (JPG, PNG or WebP) or a PDF.");
  return { buffer: file.buffer, mimeType };
}

/** Uploads a checked proof; the fields to save on the payment. */
export async function storeProof(proof) {
  if (!proof) return {};
  const { publicId } = await uploadPaymentProof(proof.buffer, proof.mimeType);
  return { proofPublicId: publicId, proofType: proof.mimeType === PDF ? "pdf" : "image" };
}

export function checkPaymentMode(mode) {
  if (!PAYMENT_MODES.includes(mode)) throw new ApiError(400, "Pick how it was paid");
  return mode;
}

export function cleanReference(value) {
  const text = value == null ? "" : String(value).trim();
  if (text.length > REFERENCE_MAX) throw new ApiError(400, "The reference no. is too long");
  return text || null;
}

/**
 * Who opens a proof (owner, 15 Dec 2026): the admin, the accountant, the
 * project's manager and whoever recorded the payment. Anyone else who may see
 * the payment sees it without its proof, unless granted payments.view_proof.
 */
async function proofOpener(payments, viewer) {
  if (["admin", "accountant"].includes(viewer.role) || can(viewer, "payments", "view_proof")) return () => true;
  const projectIds = payments.filter((payment) => payment.proofPublicId && payment.projectId).map((payment) => payment.projectId);
  const managed = projectIds.length ? await Project.find({ _id: { $in: projectIds }, projectManagerId: viewer._id }).distinct("_id") : [];
  const managedIds = new Set(managed.map(String));
  return (payment) => String(payment.recordedBy) === String(viewer._id) || managedIds.has(String(payment.projectId));
}

/** Payments as they are sent to `viewer`: a signed link, where allowed, in place of the storage id. */
export async function withProofs(payments, viewer) {
  const mayOpen = await proofOpener(payments, viewer);
  return payments.map((payment) => withProof(payment, mayOpen(payment)));
}

function withProof(payment, mayOpen) {
  const plain = typeof payment?.toObject === "function" ? payment.toObject() : { ...payment };
  const { proofPublicId, ...rest } = plain;
  return { ...rest, hasProof: Boolean(proofPublicId), proofUrl: proofPublicId && mayOpen ? signedPaymentProofUrl(proofPublicId, rest.proofType) : null };
}
