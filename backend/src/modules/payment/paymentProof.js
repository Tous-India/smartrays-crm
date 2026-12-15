import multer from "multer";
import ApiError from "../../utils/ApiError.js";
import { uploadPaymentProof, signedPaymentProofUrl } from "../../services/cloudinary.service.js";
import { detectImageType } from "../ticket/publicComplaint.service.js";
import { PAYMENT_MODES } from "../expense/expense.constants.js";

/**
 * Proof of a payment (owner, 15 Dec 2026): an optional photo or PDF, 5 MB at
 * most. Stored privately and shown only through a short-lived signed link,
 * minted each time someone who may see the payment reads it. Shared by
 * POST /payments and POST /projects/:id/receipts.
 */
export const PROOF_MAX_BYTES = 5 * 1024 * 1024;
const PDF = "application/pdf";
const REFERENCE_MAX = 100;

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: PROOF_MAX_BYTES, files: 1 } }).single("proof");

/** Reads the form with its file. A plain JSON request passes through untouched. */
export function receiveProof(req, res, next) {
  upload(req, res, (error) => {
    if (error?.code === "LIMIT_FILE_SIZE") return next(new ApiError(400, "The proof must be 5 MB or smaller."));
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

/** A payment as it is sent out: a signed link in place of the storage id. */
export function withProof(payment) {
  const plain = typeof payment?.toObject === "function" ? payment.toObject() : { ...payment };
  const { proofPublicId, ...rest } = plain;
  return { ...rest, hasProof: Boolean(proofPublicId), proofUrl: proofPublicId ? signedPaymentProofUrl(proofPublicId, rest.proofType) : null };
}
