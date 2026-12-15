/**
 * How a payment is sent, for both money endpoints: plain JSON, or a form when
 * a proof file goes with it. `requestKey`: see utils/requestKey.js.
 */
export function paymentRequest({ proof, ...fields }, requestKey) {
  const config = requestKey ? [{ headers: { "Idempotency-Key": requestKey } }] : [];
  if (!proof) return [fields, ...config];

  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") form.append(key, value);
  });
  form.append("proof", proof);
  return [form, ...config];
}

// The live server's host refuses a request over about 4.5 MB before the CRM
// sees it, so a proof stays well under that (the server checks the same).
export const PROOF_MAX_BYTES = 4 * 1024 * 1024;
export const PROOF_TOO_BIG = "The proof is too big. Choose a file under 4 MB.";

/** Set when an edited amount is above what the project has pending: `{ canConfirm, pending }`. */
export function overPendingFrom(error) {
  const errors = error?.response?.data?.errors;
  return Array.isArray(errors) ? errors.find((item) => item?.code === "OVER_PENDING") : undefined;
}

/** What to tell the person when a payment was not saved. */
export function paymentErrorMessage(error, proof) {
  const fromServer = error?.response?.data?.message;
  if (fromServer) return fromServer;
  if (error?.response?.status === 413 || proof?.size > PROOF_MAX_BYTES) return PROOF_TOO_BIG;
  return "Couldn't save the payment. Check the connection and press Save again.";
}
