import { isAppleMobile } from "../appDownload/appDownload.utils";

/**
 * This phone's id for attendance (iPhone PWA, Step 2, 18 Dec 2026).
 *
 * The Android app sends its install id with check-in and check-out; the
 * first check-in binds it to the employee (User.boundDeviceId) and a check-in
 * from another phone is flagged "New device" (attendanceRules.js). An iPhone
 * uses the web app, so the web makes the same kind of id and keeps it in
 * IndexedDB (localStorage as a fallback).
 *
 * Sent ONLY from an iPhone / iPad: an office computer or a shared browser
 * must never bind itself to whoever checks in first.
 *
 * Caveats (told to the owner): deleting the Home Screen app or clearing
 * Safari's website data makes a new id → the next check-in is flagged "New
 * device"; use Reset phone on the user. Safari and the Home Screen app keep
 * separate storage, so each has its own id — staff should use the Home
 * Screen app.
 */
const DB_NAME = "smartrays-device";
const STORE = "kv";
const KEY = "deviceId";
const LS_KEY = "smartrays:web-device-id";

function newId() {
  const random = globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return `web-ios-${random}`;
}

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("no indexedDB"));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function idbGet(db) {
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).get(KEY);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

function idbPut(db, value) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(value, KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function readLocal() {
  try {
    return window.localStorage.getItem(LS_KEY);
  } catch {
    return null;
  }
}

function writeLocal(value) {
  try {
    window.localStorage.setItem(LS_KEY, value);
  } catch {
    /* private mode: IndexedDB copy only */
  }
}

let pending = null;

/** The stored id, made once. Never throws; null only if nothing can be stored. */
export function getWebDeviceId() {
  if (!pending) {
    pending = (async () => {
      try {
        const db = await openDb();
        let id = (await idbGet(db)) || readLocal();
        if (!id) id = newId();
        await idbPut(db, id);
        writeLocal(id);
        return id;
      } catch {
        const id = readLocal() || newId();
        writeLocal(id);
        return id;
      }
    })();
  }
  return pending;
}

/** The id to send with check-in / check-out: iPhone and iPad only, else undefined. */
export async function attendanceDeviceId() {
  if (!isAppleMobile()) return undefined;
  return (await getWebDeviceId()) || undefined;
}

/** Tests only. */
export function __resetWebDeviceId() {
  pending = null;
}
