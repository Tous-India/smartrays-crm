import apiClient from "../../../api/apiClient";
import { API_PATHS } from "../../../constants/api.constants";
import { sendOnce } from "../../../api/sendOnce";
import { getDeviceId } from "../../../store/tokenStorage";

/**
 * The attendance endpoints the app uses — the web's own, over Bearer auth.
 *
 * Check-in and check-out go up as multipart/form-data: the photo as a file
 * part named `photo` and `coords` as a JSON string, which is the shape the
 * backend's `upload.single("photo")` + `extractCoords` already accept. The
 * web sends a base64 data URI in a JSON body instead; a file part is the
 * right transport for a real JPEG and avoids a 33% base64 inflation.
 */

/** `GET /attendance/me?month=YYYY-MM` — the caller's own records for a month. */
export function getMyAttendance(month) {
  return apiClient.get(API_PATHS.MY_ATTENDANCE, { params: { month } });
}

/**
 * The fake-check-in evidence (owner, 2026-12-11): which install sent it, the
 * phone's own clock (the server keeps its own time and only compares), and
 * Android's mock-location mark. Plus the late / early reason when given.
 */
async function captureExtras({ coords, reason, reasonField, faceCheck }) {
  const { mocked, ...plainCoords } = coords || {};
  let deviceId = null;

  try {
    deviceId = await getDeviceId();
  } catch {
    // The keychain can fail on a few phones; check-in must still work.
  }

  return {
    coords: plainCoords,
    fields: {
      ...(deviceId ? { deviceId } : {}),
      deviceTime: new Date().toISOString(),
      ...(mocked ? { mocked: "true" } : {}),
      ...(reason && reason.trim() ? { [reasonField]: reason.trim() } : {}),
      // The on-device face count (faceCheck.js), JSON like `coords`. Optional:
      // the server ignores it when absent or malformed.
      ...(faceCheck ? { faceCheck: JSON.stringify(faceCheck) } : {}),
    },
  };
}

function buildCaptureForm({ coords, photoUri, fileName, fields = {} }) {
  const form = new FormData();

  form.append("photo", { uri: photoUri, name: fileName, type: "image/jpeg" });
  // `accuracy` rides along with lat/lng (mobile-backend-plan.md §3.6). The
  // server ignores it until that item lands; it never fails validation.
  form.append("coords", JSON.stringify(coords));
  Object.entries(fields).forEach(([name, value]) => form.append(name, value));

  return form;
}

// axios must not JSON-encode the body: an explicit multipart type makes the
// platform's XHR add the boundary and stream the file part.
const multipart = (config) => ({ ...config, headers: { ...config.headers, "Content-Type": "multipart/form-data" } });

// `requestKey` (sendOnce.js): retried by itself on a weak connection, never checked in twice.
export async function checkIn({ coords, photoUri, lateReason, faceCheck }, { requestKey } = {}) {
  const extras = await captureExtras({ coords, reason: lateReason, reasonField: "lateReason", faceCheck });
  return sendOnce((config) => apiClient.post(API_PATHS.CHECK_IN, buildCaptureForm({ ...extras, photoUri, fileName: "check-in.jpg" }), multipart(config)), requestKey);
}

/**
 * `POST /attendance/heartbeat` — "the device reached the server", the signal
 * the server's connectivity-gap detection listens for (final-plan.md §6.5).
 * The web sends it on a timer; the app sends it each time a ping batch lands.
 */
export function heartbeat() {
  return apiClient.post(API_PATHS.HEARTBEAT);
}

export async function checkOut({ coords, photoUri, earlyReason, faceCheck }, { requestKey } = {}) {
  const extras = await captureExtras({ coords, reason: earlyReason, reasonField: "earlyReason", faceCheck });
  return sendOnce((config) => apiClient.post(API_PATHS.CHECK_OUT, buildCaptureForm({ ...extras, photoUri, fileName: "check-out.jpg" }), multipart(config)), requestKey);
}
