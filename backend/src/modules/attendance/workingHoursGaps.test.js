import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import LocationPing from "../location/location.model.js";
import Attendance from "./attendance.model.js";

/**
 * Payroll gap rule (owner's decision, 2026-12-03):
 *
 *   A silent window only counts against working hours if the phone recorded
 *   NO locations during it. Fixes captured during the window — uploaded later
 *   from the offline queue, judged by `capturedAt` — prove the employee was
 *   tracked, so that time is not deducted. Signed-out / phone-off windows
 *   (no fixes at all) still deduct.
 *
 * Inside one recorded gap, only the stretches between captured fixes (and
 * the gap's own edges) that are longer than ATTENDANCE_GAP_THRESHOLD_MINUTES
 * (10) are deducted — the same threshold that defines a gap in the first
 * place. `connectivityGaps` keep the raw silent windows; the deducted parts
 * are stored as `untrackedGaps`.
 *
 * Everything goes through HTTP, so the file runs against the pre-change code.
 */

vi.mock("../../services/cloudinary.service.js", () => ({
  signedAttendancePhotoUrl: vi.fn((publicId) => (publicId ? "https://signed.test/" + publicId : null)),
  uploadAttendancePhoto: vi.fn(async () => ({ secureUrl: "https://fake.cloudinary.test/photo.jpg", publicId: "fake-public-id" })),
  deleteCloudinaryAsset: vi.fn(async () => ({ result: "ok" })),
}));

vi.mock("../../services/googleMaps.service.js", () => ({
  getDrivingDistanceKm: vi.fn(async () => 1),
}));

const MIN = 60 * 1000;
const CENTER = { lat: 28.49, lng: 77.08 };
const TEST_PHOTO = "data:image/jpeg;base64,ZmFrZWltYWdlZGF0YQ==";

let app;
let employee;
let employeeAgent;
let adminAgent;

const minutesAgo = (minutes) => new Date(Date.now() - minutes * MIN);
const hours = (ms) => Math.round((ms / 3600000) * 100) / 100;

/**
 * The Deepak shape: checked in 145 min ago (2h 25m shift), last heard from
 * 124 min ago, i.e. 21 minutes into the shift — then nothing until checkout.
 */
async function deepakShift() {
  return Attendance.create({
    employeeId: employee._id,
    date: new Date(),
    checkIn: { time: minutesAgo(145), coords: CENTER },
    lastHeartbeatAt: minutesAgo(124),
  });
}

/** Fixes the phone captured at these minutes-ago, sent as one offline-queue batch. */
function uploadQueued(minutesAgoList) {
  const pings = minutesAgoList.map((m, i) => ({
    clientPingId: `q-${m}-${i}-${Math.random().toString(36).slice(2)}`,
    coords: CENTER,
    capturedAt: minutesAgo(m).toISOString(),
  }));

  return employeeAgent.post("/api/v1/location/pings").send({ pings }).expect(200);
}

function checkOut() {
  return employeeAgent.post("/api/v1/attendance/check-out").send({ coords: CENTER, photo: TEST_PHOTO }).expect(200);
}

/** Minutes ago 120, 115, … 5 — a fix every 5 minutes through the silent window. */
const everyFiveMinutes = (from, to) => {
  const list = [];
  for (let m = from; m >= to; m -= 5) list.push(m);
  return list;
};

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
  employee = await createUserDirectly({
    name: "Field Employee",
    email: "field@test.local",
    password: "Password123",
    role: "employee",
    permissions: { location: { view: true } },
  });
  await createUserDirectly({ name: "Admin", email: "admin@test.local", password: "AdminPass123!", role: "admin" });
  employeeAgent = await loginAsAgent(app, "field@test.local", "Password123");
  adminAgent = await loginAsAgent(app, "admin@test.local", "AdminPass123!");
});

afterEach(async () => {
  await LocationPing.deleteMany({});
  await Attendance.deleteMany({});
});

afterAll(async () => {
  await stopTestDatabase();
});

describe("working hours: a silent window deducts only where the phone recorded nothing", () => {
  it("signed out / phone off (no fixes at all): the whole window is still deducted — the Deepak case", async () => {
    await deepakShift();

    const { body } = await checkOut();
    const record = body.data;
    const grossMs = new Date(record.checkOut.time) - new Date(record.checkIn.time);
    const gapMs = new Date(record.connectivityGaps[0].end) - new Date(record.connectivityGaps[0].start);

    expect(record.connectivityGaps).toHaveLength(1);
    expect(record.untrackedGaps).toHaveLength(1);
    expect(record.workingHours).toBe(hours(grossMs - gapMs)); // ≈ 0.35 h of a 2h 25m shift
    expect(record.workingHours).toBeLessThan(0.4);
  });

  it("offline queue: fixes captured all through the window → nothing deducted, full shift counts", async () => {
    await deepakShift();
    await uploadQueued(everyFiveMinutes(120, 5));

    const { body } = await checkOut();
    const record = body.data;
    const grossMs = new Date(record.checkOut.time) - new Date(record.checkIn.time);

    expect(record.connectivityGaps).toHaveLength(1); // still visible as "was offline"
    expect(record.untrackedGaps).toHaveLength(0);
    expect(record.workingHours).toBe(hours(grossMs)); // ≈ 2.42 h
  });

  it("fixes for part of the window, then the phone died: only the part with no fixes is deducted", async () => {
    await deepakShift();
    // Fixes from 120 to 60 min ago, then nothing until checkout (now).
    await uploadQueued(everyFiveMinutes(120, 60));

    const { body } = await checkOut();
    const record = body.data;
    const grossMs = new Date(record.checkOut.time) - new Date(record.checkIn.time);

    expect(record.untrackedGaps).toHaveLength(1);
    const deducted = record.untrackedGaps[0];
    expect(Math.abs(new Date(deducted.start) - minutesAgo(60))).toBeLessThan(MIN);
    const deductedMs = new Date(deducted.end) - new Date(deducted.start);
    expect(record.workingHours).toBe(hours(grossMs - deductedMs)); // ≈ 1.42 h
  });

  it("a short silence between fixes (under the 10-minute threshold) is not deducted", async () => {
    await deepakShift();
    // 8-minute spacing — every stretch is under the threshold.
    await uploadQueued([116, 108, 100, 92, 84, 76, 68, 60, 52, 44, 36, 28, 20, 12, 4]);

    const { body } = await checkOut();

    expect(body.data.untrackedGaps).toHaveLength(0);
  });

  it("a fix that fell OUTSIDE the window does not cover it", async () => {
    await deepakShift();
    await uploadQueued([130]); // before the last heartbeat (124 min ago)

    const { body } = await checkOut();

    expect(body.data.untrackedGaps).toHaveLength(1);
    expect(body.data.workingHours).toBeLessThan(0.4);
  });

  it("queued fixes that arrive AFTER checkout still restore the hours", async () => {
    await deepakShift();
    const before = (await checkOut()).body.data;
    expect(before.workingHours).toBeLessThan(0.4);

    await uploadQueued(everyFiveMinutes(120, 5));

    const after = await Attendance.findById(before._id).lean();
    const grossMs = new Date(after.checkOut.time) - new Date(after.checkIn.time);
    expect(after.untrackedGaps).toHaveLength(0);
    expect(after.workingHours).toBe(hours(grossMs));
  });

  it("an admin correction keeps the deduction rule (and still works once the pings have expired)", async () => {
    await deepakShift();
    await uploadQueued(everyFiveMinutes(120, 5));
    const record = (await checkOut()).body.data;
    await LocationPing.deleteMany({}); // the 45-day TTL has passed

    const response = await adminAgent.patch(`/api/v1/attendance/${record._id}`).send({ status: "present" });

    expect(response.status).toBe(200);
    expect(response.body.data.workingHours).toBe(record.workingHours);
  });
});
