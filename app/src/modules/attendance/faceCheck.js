import FaceDetection from "@react-native-ml-kit/face-detection";

/**
 * Face check on the check-in / check-out selfie (owner, 2026-12-11: "face
 * check at check-in with free on-device Google ML Kit: flag only, never
 * block").
 *
 * Google ML Kit face DETECTION runs on the phone (no internet, no key, no
 * cost) and counts the faces in the photo. It cannot tell WHO the face is,
 * so nothing here claims to: the server only flags "no face" and "more than
 * one face" for the admin. The check never stops or delays a check-in by
 * more than FACE_CHECK_TIMEOUT_MS — on any failure the result says
 * `checked: false` and the check-in goes on as before.
 */
export const FACE_CHECK_TIMEOUT_MS = 3000;

// Every option given explicitly: the native side reads each key, and speed
// matters more than precision for a count.
const DETECT_OPTIONS = {
  performanceMode: "fast",
  landmarkMode: "none",
  contourMode: "none",
  classificationMode: "none",
  minFaceSize: 0.1,
};

/** `{ faces, checked: true }`, or `{ checked: false, reason }`. Never rejects. */
export function checkFace(photoUri, { timeoutMs = FACE_CHECK_TIMEOUT_MS } = {}) {
  if (!photoUri) {
    return Promise.resolve({ checked: false, reason: "no_photo" });
  }

  let timer = null;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve({ checked: false, reason: "timeout" }), timeoutMs);
  });

  const detection = (async () => {
    try {
      const faces = await FaceDetection.detect(photoUri, DETECT_OPTIONS);
      return Array.isArray(faces) ? { faces: faces.length, checked: true } : { checked: false, reason: "bad_result" };
    } catch {
      // Not linked in this build, an unreadable file, or ML Kit failed.
      return { checked: false, reason: "failed" };
    }
  })();

  return Promise.race([detection, timeout]).finally(() => clearTimeout(timer));
}

/**
 * The result for a photo whose check was started when it was taken
 * (`photo.faceCheck`, a promise), or nothing for a photo without one.
 */
export async function faceCheckOf(photo) {
  if (!photo?.faceCheck) {
    return undefined;
  }

  try {
    return await photo.faceCheck;
  } catch {
    return { checked: false, reason: "failed" };
  }
}
