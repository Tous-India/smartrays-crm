import { useCallback, useRef } from "react";

/**
 * One ID per entry, sent as the Idempotency-Key header (15 Dec 2026; the app's
 * sendOnce.js does the same). Saving the same entry again after a lost answer
 * repeats its ID, so the server records the money once; a changed entry gets a
 * new one. `forget()` after a success: the next entry is always a new one.
 */
function describe(value) {
  return JSON.stringify(value, (_key, item) => (item instanceof File ? [item.name, item.size, item.lastModified] : item));
}

function newKey() {
  // randomUUID needs a secure page; http on a local network has none.
  return globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
}

export function useRequestKeys() {
  const keys = useRef(new Map());
  const keyFor = useCallback((entry) => {
    const name = describe(entry);
    if (!keys.current.has(name)) keys.current.set(name, newKey());
    return keys.current.get(name);
  }, []);
  const forget = useCallback(() => keys.current.clear(), []);
  return { keyFor, forget };
}
