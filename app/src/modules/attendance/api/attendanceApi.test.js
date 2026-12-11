import apiClient from "../../../api/apiClient";
import { checkIn, checkOut } from "./attendanceApi";

jest.mock("../../../api/apiClient", () => ({ __esModule: true, default: { post: jest.fn(), get: jest.fn() } }));
jest.mock("../../../store/tokenStorage", () => ({ getDeviceId: jest.fn(async () => "install-abc") }));

/** The form parts as a plain object — React Native's FormData (getParts) or the test runner's standard one. */
function partsOf(form) {
  if (typeof form.getParts === "function") {
    return Object.fromEntries(form.getParts().map((part) => [part.fieldName, part.string ?? part]));
  }

  return Object.fromEntries(form.entries());
}

beforeEach(() => {
  apiClient.post.mockReset().mockResolvedValue({ data: { data: {} } });
});

test("check-in sends the install id, the phone clock and the late reason as their own parts; coords stay plain", async () => {
  await checkIn({ coords: { lat: 1, lng: 2, accuracy: 9, mocked: true }, photoUri: "file:///p.jpg", lateReason: " Rain " });

  const form = apiClient.post.mock.calls[0][1];
  const parts = partsOf(form);
  expect(JSON.parse(parts.coords)).toEqual({ lat: 1, lng: 2, accuracy: 9 });
  expect(parts.deviceId).toBe("install-abc");
  expect(parts.mocked).toBe("true");
  expect(parts.lateReason).toBe("Rain");
  expect(Number.isNaN(Date.parse(parts.deviceTime))).toBe(false);
});

test("the face check rides along as a JSON part when there is one, and not at all otherwise", async () => {
  await checkIn({ coords: { lat: 1, lng: 2 }, photoUri: "file:///p.jpg", faceCheck: { faces: 2, checked: true } });
  await checkOut({ coords: { lat: 1, lng: 2 }, photoUri: "file:///p.jpg", faceCheck: { checked: false, reason: "timeout" } });
  await checkIn({ coords: { lat: 1, lng: 2 }, photoUri: "file:///p.jpg" });

  expect(JSON.parse(partsOf(apiClient.post.mock.calls[0][1]).faceCheck)).toEqual({ faces: 2, checked: true });
  expect(JSON.parse(partsOf(apiClient.post.mock.calls[1][1]).faceCheck)).toEqual({ checked: false, reason: "timeout" });
  expect(partsOf(apiClient.post.mock.calls[2][1])).not.toHaveProperty("faceCheck");
});

test("a normal check-out sends no mocked part and no empty reason", async () => {
  await checkOut({ coords: { lat: 1, lng: 2, accuracy: 9 }, photoUri: "file:///p.jpg", earlyReason: "   " });

  const parts = partsOf(apiClient.post.mock.calls[0][1]);
  expect(parts).not.toHaveProperty("mocked");
  expect(parts).not.toHaveProperty("earlyReason");
  expect(parts.deviceId).toBe("install-abc");
});
