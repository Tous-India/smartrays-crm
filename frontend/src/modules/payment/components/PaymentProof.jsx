import { useState } from "react";
import { Button } from "antd";
import { CloseOutlined, PaperClipOutlined, UploadOutlined } from "@ant-design/icons";
import { shrinkPhoto } from "../../complaint/utils/shrinkPhoto";
import { PAYMENT_MODES } from "../../expense/constants/expense.constants";
import { PROOF_MAX_BYTES, PROOF_TOO_BIG } from "../utils/paymentRequest";

const TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

const MODE_LABEL = Object.fromEntries(PAYMENT_MODES.map((mode) => [mode.value, mode.label]));

/**
 * The optional proof of a payment (owner, 15 Dec 2026), as a form field: one
 * photo or PDF, 4 MB at most (the server checks again). A photo is made smaller
 * before its size is checked.
 */
export function ProofInput({ id, value, onChange }) {
  const [error, setError] = useState(null);

  async function pick(event) {
    const [file] = event.target.files;
    event.target.value = "";
    if (!file) return;
    if (!TYPES.includes(file.type)) {
      setError("Choose a photo (JPG, PNG or WebP) or a PDF.");
      return;
    }
    const ready = file.type === "application/pdf" ? file : await shrinkPhoto(file);
    if (ready.size > PROOF_MAX_BYTES) {
      setError(PROOF_TOO_BIG);
      return;
    }
    setError(null);
    onChange(ready);
  }

  return (
    <div>
      <div className="flex items-center gap-1">
        <label className="inline-flex min-w-0 cursor-pointer items-center gap-2 rounded-md border border-ink-200 px-3 py-1 text-sm focus-within:border-brand-400 hover:border-brand-400">
          <UploadOutlined />
          <span className="truncate">{value ? value.name : "Choose a photo or PDF (4 MB at most)"}</span>
          <input id={id} type="file" accept={TYPES.join(",")} className="sr-only" onChange={pick} data-testid="proof-input" />
        </label>
        {value && <Button type="text" size="small" icon={<CloseOutlined />} aria-label="Remove proof" onClick={() => onChange(undefined)} />}
      </div>
      {error && <div className="mt-1 text-sm text-danger-fg">{error}</div>}
    </div>
  );
}

/** Opens the proof in a new tab; nothing for a payment without one. */
export function ProofLink({ payment }) {
  if (!payment?.proofUrl) return null;
  return (
    <a href={payment.proofUrl} target="_blank" rel="noopener noreferrer" aria-label="View proof" className="inline-flex items-center gap-1 whitespace-nowrap">
      <PaperClipOutlined /> View
    </a>
  );
}

/** How it was paid, with its reference no.; a dash on payments from before methods. */
export function PaymentMethod({ payment }) {
  return (
    <div>
      <div className="whitespace-nowrap">{MODE_LABEL[payment.paymentMode] || "—"}</div>
      {payment.referenceNo && <div className="text-xs text-ink-500">{payment.referenceNo}</div>}
    </div>
  );
}
