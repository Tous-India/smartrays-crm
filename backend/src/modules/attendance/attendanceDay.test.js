import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import Attendance from "./attendance.model.js";

// The production server's clock is UTC. This file runs the app the same way,
// so the test proves the day is taken from India time, not from the server.
// (Vitest runs each test file in its own process, so this does not leak.)
vi.hoisted(() => {
  process.env.TZ = "UTC";
});

/**
 * The attendance day is the India (Asia/Kolkata) calendar day (owner's
 * decision, 2026-12-07). Before this, the day came from the server clock: on
 * the UTC production server a check-in between 00:00 and 05:30 IST counted
 * on the previous day. The stored `date` keeps its old form (midnight of the
 * day on the server's clock), so records made before the fix still line up;
 * only which day is chosen changes.
 */

vi.mock("../../services/cloudinary.service.js", () => ({
  signedAttendancePhotoUrl: vi.fn((publicId) => (publicId ? "https://signed.test/" + publicId : null)),
  uploadAttendancePhoto: vi.fn(async () => ({ secureUrl: "https://fake.test/p.jpg", publicId: "p" })),
  deleteCloudinaryAsset: vi.fn(async () => ({ result: "ok" })),
}));

vi.mock("../../services/googleMaps.service.js", () => ({
  getDistanceKm: vi.fn(async () => 5),
}));

const PHOTO = "data:image/jpeg;base64,ZmFrZWltYWdlZGF0YQ==";
const COORDS = { lat: 28.49, lng: 77.08 };

let app;

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
  await createUserDirectly({ name: "Admin", email: "admin@test.local", password: "AdminPass123!", role: "admin" });
  await createUserDirectly({ name: "Field One", email: "field1@test.local", password: "Password123", role: "sales_associate" });
});

afterEach(async () => {
  vi.useRealTimers();
  await Attendance.deleteMany({});
});

afterAll(async () => {
  await stopTestDatabase();
});

async function checkInAt(instant) {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(instant) });
  const agent = await loginAsAgent(app, "field1@test.local", "Password123");
  const response = await agent.post("/api/v1/attendance/check-in").send({ coords: COORDS, photo: PHOTO });
  expect(response.status).toBe(201);
  return Attendance.findById(response.body.data._id);
}

describe("attendance day on a UTC server", () => {
  it("a check-in at 00:30 IST counts on that same India day, not the day before", async () => {
    // 00:30 IST on 7 Dec 2026 = 19:00 UTC on 6 Dec.
    const record = await checkInAt("2026-12-06T19:00:00.000Z");

    expect(record.date.toISOString()).toBe("2026-12-07T00:00:00.000Z");
  });

  it("a check-in at 05:29 IST is still that India day", async () => {
    // 05:29 IST on 7 Dec = 23:59 UTC on 6 Dec.
    const record = await checkInAt("2026-12-06T23:59:00.000Z");

    expect(record.date.toISOString()).toBe("2026-12-07T00:00:00.000Z");
  });

  it("a normal daytime check-in keeps the same day as before", async () => {
    // 10:30 IST on 7 Dec = 05:00 UTC on 7 Dec.
    const record = await checkInAt("2026-12-07T05:00:00.000Z");

    expect(record.date.toISOString()).toBe("2026-12-07T00:00:00.000Z");
  });

  it("a late-night check-in at 23:50 IST stays on that India day", async () => {
    // 23:50 IST on 7 Dec = 18:20 UTC on 7 Dec.
    const record = await checkInAt("2026-12-07T18:20:00.000Z");

    expect(record.date.toISOString()).toBe("2026-12-07T00:00:00.000Z");
  });
});
