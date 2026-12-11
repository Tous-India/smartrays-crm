import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import Attendance from "./attendance.model.js";
import User from "../user/user.model.js";
import Notification from "../notification/notification.model.js";
import { normalizeFaceCheck } from "./attendance.validation.js";
import { FLAG_CODES, faceFlags } from "./attendanceRules.js";

// Face check on the check-in / check-out selfie (owner, 2026-12-11: "face
// check at check-in with free on-device Google ML Kit: flag only, never
// block"). The app counts faces; the server stores the count and puts "no
// face" / "more than one face" on the Suspicious list. It never refuses.

vi.mock("../../services/cloudinary.service.js", () => ({
  signedAttendancePhotoUrl: vi.fn((publicId) => (publicId ? "https://signed.test/" + publicId : null)),
  uploadAttendancePhoto: vi.fn(async () => ({ secureUrl: "https://fake.test/p.jpg", publicId: "fake-id" })),
  deleteCloudinaryAsset: vi.fn(async () => ({ result: "ok" })),
}));

vi.mock("../../services/googleMaps.service.js", () => ({
  getDistanceKm: vi.fn(async () => 5),
}));

const COORDS = { lat: 28.7, lng: 77.1, accuracy: 20 };
let photoNumber = 0;
// A different photo each time, so "same photo again" never muddies a test.
const nextPhoto = () => `data:image/jpeg;base64,${Buffer.from(`photo-${(photoNumber += 1)}`).toString("base64")}`;

const at = (hhmm, day = "2026-11-16") => vi.setSystemTime(new Date(`${day}T${hhmm}:00+05:30`));

let app;
let adminAgent, fieldAgent;

const faceCodes = (flags) => (flags || []).map((flag) => flag.code).filter((code) => [FLAG_CODES.NO_FACE, FLAG_CODES.MULTIPLE_FACES].includes(code));

async function dayRow() {
  const day = await adminAgent.get("/api/v1/attendance/day?date=2026-11-16");
  expect(day.status).toBe(200);
  return day.body.data.rows.find((row) => row.employee.name === "Face Person");
}

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();

  await createUserDirectly({ name: "Admin", email: "admin@face.test", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@face.test", "AdminPass123!");
  const response = await adminAgent
    .post("/api/v1/auth/register")
    .send({ name: "Face Person", email: "field@face.test", password: "Password123", role: "employee", department: "service" });
  expect(response.status).toBe(201);
  fieldAgent = await loginAsAgent(app, "field@face.test", "Password123");
});

afterEach(async () => {
  vi.useRealTimers();
  await Attendance.deleteMany({});
  await Notification.deleteMany({});
  await User.updateMany({}, { $set: { boundDeviceId: null, boundDeviceAt: null } });
});

afterAll(async () => {
  await stopTestDatabase();
});

function useFakeDate(hhmm = "09:40") {
  vi.useFakeTimers({ toFake: ["Date"] });
  at(hhmm);
}

describe("Face check on check-in", () => {
  it("no faceCheck at all (an older app): checks in exactly as before, nothing stored, no face flag", async () => {
    useFakeDate();
    const response = await fieldAgent.post("/api/v1/attendance/check-in").send({ coords: COORDS, photo: nextPhoto() });

    expect(response.status).toBe(201);
    const record = await Attendance.findById(response.body.data._id).lean();
    expect(record.checkIn).not.toHaveProperty("faceCheck");
    expect(record.checkInDevice.faceCount).toBeNull();
    expect(faceCodes(record.flags)).toEqual([]);
  });

  it("one face: stored, no flag", async () => {
    useFakeDate();
    const response = await fieldAgent
      .post("/api/v1/attendance/check-in")
      .send({ coords: COORDS, photo: nextPhoto(), faceCheck: { faces: 1, checked: true } });

    expect(response.status).toBe(201);
    const record = await Attendance.findById(response.body.data._id).lean();
    expect(record.checkIn.faceCheck).toEqual({ checked: true, faces: 1 });
    expect(record.checkInDevice.faceCount).toBe(1);
    expect(faceCodes(record.flags)).toEqual([]);
    expect(faceCodes((await dayRow()).flags)).toEqual([]);
  });

  it("no face (multipart, as the app sends it): still checked in, flagged on the Suspicious list with a plain reason", async () => {
    useFakeDate();
    const response = await fieldAgent
      .post("/api/v1/attendance/check-in")
      .field("coords", JSON.stringify(COORDS))
      .field("faceCheck", JSON.stringify({ faces: 0, checked: true }))
      .attach("photo", Buffer.from("no-face-bytes"), "check-in.jpg");

    expect(response.status).toBe(201);
    const record = await Attendance.findById(response.body.data._id).lean();
    expect(record.checkIn.faceCheck).toEqual({ checked: true, faces: 0 });

    const row = await dayRow();
    expect(row.suspicious).toBe(true);
    const flag = row.flags.find((item) => item.code === FLAG_CODES.NO_FACE);
    expect(flag.detail).toBe("No face in the selfie.");
  });

  it("two faces: still checked in, flagged 'More than one face in the selfie'", async () => {
    useFakeDate();
    const response = await fieldAgent
      .post("/api/v1/attendance/check-in")
      .send({ coords: COORDS, photo: nextPhoto(), faceCheck: JSON.stringify({ faces: 2, checked: true }) });

    expect(response.status).toBe(201);
    const row = await dayRow();
    expect(row.suspicious).toBe(true);
    expect(faceCodes(row.flags)).toEqual([FLAG_CODES.MULTIPLE_FACES]);
    expect(row.flags.find((item) => item.code === FLAG_CODES.MULTIPLE_FACES).detail).toBe("More than one face in the selfie (2 found).");
  });

  it("a check that could not run is stored as such and flags nothing", async () => {
    useFakeDate();
    const response = await fieldAgent
      .post("/api/v1/attendance/check-in")
      .send({ coords: COORDS, photo: nextPhoto(), faceCheck: { checked: false, reason: "timeout" } });

    expect(response.status).toBe(201);
    const record = await Attendance.findById(response.body.data._id).lean();
    expect(record.checkIn.faceCheck).toEqual({ checked: false, reason: "timeout" });
    expect(record.checkInDevice.faceCount).toBeNull();
    expect(faceCodes(record.flags)).toEqual([]);
  });

  it.each([
    ["not JSON", "{faces:"],
    ["an array", [1, 2]],
    ["a negative count", { faces: -1, checked: true }],
    ["a fractional count", { faces: 1.5, checked: true }],
    ["checked missing", { faces: 0 }],
    ["a number", 7],
  ])("a malformed faceCheck (%s) is ignored — the check-in still succeeds and nothing is stored", async (label, faceCheck) => {
    useFakeDate();
    const response = await fieldAgent.post("/api/v1/attendance/check-in").send({ coords: COORDS, photo: nextPhoto(), faceCheck });

    expect(response.status).toBe(201);
    const record = await Attendance.findById(response.body.data._id).lean();
    expect(record.checkIn).not.toHaveProperty("faceCheck");
    expect(faceCodes(record.flags)).toEqual([]);
  });
});

describe("Face check on check-out", () => {
  it("no face in the check-out selfie: still checked out (200), flagged for the admin; not an early check-out", async () => {
    useFakeDate("09:40");
    await fieldAgent.post("/api/v1/attendance/check-in").send({ coords: COORDS, photo: nextPhoto(), faceCheck: { faces: 1, checked: true } });

    at("18:40");
    const response = await fieldAgent
      .post("/api/v1/attendance/check-out")
      .send({ coords: COORDS, photo: nextPhoto(), faceCheck: { faces: 0, checked: true } });

    expect(response.status).toBe(200);
    const record = await Attendance.findById(response.body.data._id).lean();
    expect(record.checkOut.faceCheck).toEqual({ checked: true, faces: 0 });
    expect(record.earlyCheckOut).toBeUndefined();

    const row = await dayRow();
    expect(row.suspicious).toBe(true);
    expect(row.flags.find((item) => item.code === FLAG_CODES.NO_FACE).detail).toBe("No face in the check-out selfie.");
  });

  it("one face, or none sent: no face flag on check-out", async () => {
    useFakeDate("09:40");
    await fieldAgent.post("/api/v1/attendance/check-in").send({ coords: COORDS, photo: nextPhoto() });
    at("18:40");
    const response = await fieldAgent
      .post("/api/v1/attendance/check-out")
      .send({ coords: COORDS, photo: nextPhoto(), faceCheck: { faces: 1, checked: true } });

    expect(response.status).toBe(200);
    const record = await Attendance.findById(response.body.data._id).lean();
    expect(record.checkOut.faceCheck).toEqual({ checked: true, faces: 1 });
    expect(faceCodes(record.flags)).toEqual([]);
  });
});

describe("normalizeFaceCheck and faceFlags", () => {
  it("keeps only the two valid shapes", () => {
    expect(normalizeFaceCheck(undefined)).toBeUndefined();
    expect(normalizeFaceCheck('{"faces":3,"checked":true,"extra":"x"}')).toEqual({ checked: true, faces: 3 });
    expect(normalizeFaceCheck({ faces: 51, checked: true })).toBeUndefined();
    expect(normalizeFaceCheck({ checked: false, reason: "  failed  " })).toEqual({ checked: false, reason: "failed" });
    expect(normalizeFaceCheck({ checked: false })).toEqual({ checked: false });
    expect(normalizeFaceCheck({ checked: "true", faces: 0 })).toBeUndefined();
  });

  it("flags 0 and 2+, never 1 or an unknown count", () => {
    const now = new Date();
    expect(faceFlags({ faces: 1, now })).toEqual([]);
    expect(faceFlags({ faces: undefined, now })).toEqual([]);
    expect(faceFlags({ faces: null, now })).toEqual([]);
    expect(faceFlags({ faces: -1, now })).toEqual([]);
    expect(faceFlags({ faces: 0, now })[0].code).toBe(FLAG_CODES.NO_FACE);
    expect(faceFlags({ faces: 3, now, when: "check-out" })[0].detail).toBe("More than one face in the check-out selfie (3 found).");
  });
});
