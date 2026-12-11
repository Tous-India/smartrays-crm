import FaceDetection from "@react-native-ml-kit/face-detection";
import { checkFace, faceCheckOf } from "./faceCheck";

/**
 * The face check (owner, 2026-12-11: flag only, never block): a count from
 * ML Kit, or `checked: false` — it never throws and never waits long.
 */

afterEach(() => {
  global.mockFaceDetection.next = null;
  jest.useRealTimers();
});

const face = { frame: { width: 1, height: 1, top: 0, left: 0 } };

test("counts one face on the photo file", async () => {
  await expect(checkFace("file:///tmp/photo-small.jpg")).resolves.toEqual({ faces: 1, checked: true });
  expect(FaceDetection.detect).toHaveBeenCalledWith("file:///tmp/photo-small.jpg", expect.objectContaining({ performanceMode: "fast" }));
});

test("counts no face and two faces", async () => {
  global.mockFaceDetection.next = [];
  await expect(checkFace("file:///a.jpg")).resolves.toEqual({ faces: 0, checked: true });

  global.mockFaceDetection.next = [face, face];
  await expect(checkFace("file:///a.jpg")).resolves.toEqual({ faces: 2, checked: true });
});

test("a failure (not linked, unreadable file) is checked: false, not an error", async () => {
  global.mockFaceDetection.next = new Error("The package doesn't seem to be linked");
  await expect(checkFace("file:///a.jpg")).resolves.toEqual({ checked: false, reason: "failed" });
});

test("gives up after the timeout so the check-in is not held up", async () => {
  jest.useFakeTimers();
  global.mockFaceDetection.next = "pending";
  const result = checkFace("file:///a.jpg", { timeoutMs: 3000 });

  jest.advanceTimersByTime(3000);
  await expect(result).resolves.toEqual({ checked: false, reason: "timeout" });
});

test("no photo, and a photo taken without a check", async () => {
  await expect(checkFace(null)).resolves.toEqual({ checked: false, reason: "no_photo" });
  await expect(faceCheckOf({ uri: "file:///a.jpg" })).resolves.toBeUndefined();
  await expect(faceCheckOf({ uri: "file:///a.jpg", faceCheck: Promise.resolve({ faces: 1, checked: true }) })).resolves.toEqual({
    faces: 1,
    checked: true,
  });
});
