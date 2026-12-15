import { describe, it, expect } from "vitest";
import { renderHook } from "@testing-library/react";
import { paymentErrorMessage, paymentRequest } from "./paymentRequest";
import { useRequestKeys } from "../../../utils/requestKey";

describe("paymentRequest", () => {
  it("is plain JSON without a proof, with the key as a header", () => {
    expect(paymentRequest({ amount: 5, paymentMode: "upi" }, "key-12345")).toEqual([
      { amount: 5, paymentMode: "upi" },
      { headers: { "Idempotency-Key": "key-12345" } },
    ]);
  });

  it("is a form with a proof, leaving empty fields out", () => {
    const proof = new File(["x"], "a.pdf");
    const [form] = paymentRequest({ amount: 5, contactId: null, notes: undefined, proof }, "key-12345");
    expect([...form.keys()]).toEqual(["amount", "proof"]);
    expect(form.get("amount")).toBe("5");
  });
});

describe("paymentErrorMessage", () => {
  it("uses the server's words, and explains a file the host refused", () => {
    expect(paymentErrorMessage({ response: { data: { message: "No" } } })).toBe("No");
    expect(paymentErrorMessage({}, { size: 4.8 * 1024 * 1024 })).toMatch(/under 4 MB/);
    expect(paymentErrorMessage({})).toMatch(/connection/);
  });
});

describe("useRequestKeys", () => {
  it("same entry same key; another file or amount, or after a success, a new one", () => {
    const { keyFor, forget } = renderHook(() => useRequestKeys()).result.current;
    const entry = (name, amount = 5) => ({ amount, proof: new File(["x"], name, { lastModified: 1 }) });
    const first = keyFor(entry("a.png"));
    expect(first).toMatch(/^[A-Za-z0-9_-]{8,100}$/);
    expect(keyFor(entry("a.png"))).toBe(first);
    expect(keyFor(entry("b.png"))).not.toBe(first);
    expect(keyFor(entry("a.png", 6))).not.toBe(first);
    forget();
    expect(keyFor(entry("a.png"))).not.toBe(first);
  });
});
