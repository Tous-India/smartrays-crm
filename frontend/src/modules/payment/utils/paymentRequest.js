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
// sees it, and the browser then reports only a lost connection.
const HOST_LIMIT_BYTES = 4.4 * 1024 * 1024;

/** What to tell the person when a payment was not saved. */
export function paymentErrorMessage(error, proof) {
  const fromServer = error?.response?.data?.message;
  if (fromServer) return fromServer;
  if (error?.response?.status === 413 || proof?.size > HOST_LIMIT_BYTES) return "The proof is too big to send. Try a file under 4 MB.";
  return "Couldn't save the payment. Check the connection and press Save again.";
}
