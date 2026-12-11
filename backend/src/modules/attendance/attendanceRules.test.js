import { describe, it, expect } from "vitest";
import {
  FLAG_CODES,
  checkInFlags,
  isEarlyCheckOut,
  lateDeductionDays,
  lateLevelAt,
  photoHash,
  workedHours,
} from "./attendanceRules.js";
import { movementFlags } from "./movementFlags.js";

// A moment given on the India clock (UTC+5:30), whatever the test machine's zone.
const ist = (hhmm, day = "2026-12-11") => new Date(`${day}T${hhmm}:00+05:30`);

describe("Late bands — server time, India clock (owner, 2026-12-11)", () => {
  it("is on time up to and including 10:00", () => {
    expect(lateLevelAt(ist("09:10")).level).toBe("on_time");
    expect(lateLevelAt(ist("09:30")).level).toBe("on_time");
    expect(lateLevelAt(ist("10:00")).level).toBe("on_time");
  });

  it("is ORANGE from 10:01 to 10:05", () => {
    expect(lateLevelAt(ist("10:01"))).toEqual({ level: "orange", minutesLate: 1 });
    expect(lateLevelAt(ist("10:05"))).toEqual({ level: "orange", minutesLate: 5 });
  });

  it("is RED from 10:06", () => {
    expect(lateLevelAt(ist("10:06"))).toEqual({ level: "red", minutesLate: 6 });
    expect(lateLevelAt(ist("13:00"))).toEqual({ level: "red", minutesLate: 180 });
  });
});

describe("Late deduction table — confirmed lates only", () => {
  it.each([
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0.5],
    [4, 1],
    [5, 1.5],
    [6, 2],
    [7, 2.5],
    [9, 3.5],
  ])("%i confirmed lates → %f days", (lates, days) => {
    expect(lateDeductionDays(lates)).toBe(days);
  });
});

describe("Early check-out — 8.5 hours make a full day", () => {
  it("counts the hours without the break", () => {
    expect(workedHours(ist("09:30"), ist("18:00"), 30 * 60000)).toBe(8);
    expect(isEarlyCheckOut(8)).toBe(true);
    expect(isEarlyCheckOut(8.5)).toBe(false);
    expect(isEarlyCheckOut(null)).toBe(false);
  });
});

describe("Check-in flags — evidence, never a block", () => {
  const now = ist("09:45");
  const codes = (flags) => flags.map((flag) => flag.code);

  it("flags nothing for a clean check-in", () => {
    expect(checkInFlags({ now, coords: { lat: 28.6, lng: 77.2, accuracy: 20 }, meta: { deviceTime: now, mocked: false, faceCount: 1 } })).toEqual([]);
  });

  it("flags a mock location, a changed phone clock, poor accuracy and no face", () => {
    const flags = checkInFlags({
      now,
      coords: { lat: 28.6, lng: 77.2, accuracy: 900 },
      meta: { mocked: true, deviceTime: new Date(now.getTime() + 20 * 60000), faceCount: 0 },
    });

    expect(codes(flags)).toEqual([
      FLAG_CODES.MOCK_LOCATION,
      FLAG_CODES.DEVICE_TIME_OFF,
      FLAG_CODES.POOR_ACCURACY,
      FLAG_CODES.NO_FACE,
    ]);
    expect(flags[1].detail).toMatch(/20 min ahead/);
  });

  it("flags a different phone, a shared phone and a reused photo", () => {
    const flags = checkInFlags({
      now,
      coords: { lat: 28.6, lng: 77.2 },
      meta: { deviceId: "phone-B" },
      context: { boundDeviceId: "phone-A", sharedWithName: "Ravi", photoSeenBefore: "09 Dec 2026" },
    });

    expect(codes(flags)).toEqual([FLAG_CODES.NEW_DEVICE, FLAG_CODES.SHARED_DEVICE, FLAG_CODES.PHOTO_REUSED]);
  });

  it("flags OFFICE staff outside the office fence, never FIELD staff", () => {
    const office = { lat: 28.6, lng: 77.2, radiusMeters: 150 };
    const twoKmAway = { lat: 28.618, lng: 77.2, accuracy: 30 };

    expect(codes(checkInFlags({ now, coords: twoKmAway, context: { workType: "office", office } }))).toEqual([FLAG_CODES.OUTSIDE_OFFICE]);
    expect(checkInFlags({ now, coords: twoKmAway, context: { workType: "field", office } })).toEqual([]);
    expect(checkInFlags({ now, coords: { lat: 28.6005, lng: 77.2, accuracy: 30 }, context: { workType: "office", office } })).toEqual([]);
  });

  it("hashes the same photo the same way, from base64 or bytes", () => {
    const base64 = "data:image/jpeg;base64,ZmFrZWltYWdlZGF0YQ==";

    expect(photoHash(base64)).toBe(photoHash(Buffer.from("fakeimagedata")));
    expect(photoHash(base64)).not.toBe(photoHash(Buffer.from("another")));
  });
});

describe("Movement flags — worked out from the day's points and visits", () => {
  const home = { lat: 28.6, lng: 77.2 };
  const record = { checkIn: { time: ist("09:40"), coords: home }, checkOut: { time: ist("18:30") } };
  // A point every 10 minutes from `from`, `count` times, at `coords`.
  const pointsAt = (coords, from, count) =>
    Array.from({ length: count }, (_, index) => ({ coords, capturedAt: new Date(ist(from).getTime() + index * 10 * 60000) }));
  const codes = (flags) => flags.map((flag) => flag.code);

  it("flags a field worker who stayed at the check-in spot for over an hour", () => {
    const pings = [...pointsAt(home, "09:40", 9), ...pointsAt({ lat: 28.65, lng: 77.2 }, "11:10", 44)];
    const flags = movementFlags({ record, pings });

    expect(codes(flags)).toContain("no_movement");
    expect(flags.find((flag) => flag.code === "no_movement").detail).toMatch(/90 min/);
  });

  it("does not flag the same stay for office staff", () => {
    const pings = pointsAt(home, "09:40", 54);

    expect(codes(movementFlags({ record, pings, workType: "office" }))).not.toContain("no_movement");
  });

  it("flags a first customer reached far later than the distance justifies", () => {
    // 5 km away ≈ 12 min at 25 km/h + 30 min allowance ≈ 42 min; reached after 3 h.
    const site = { lat: 28.645, lng: 77.2 };
    const pings = [...pointsAt(home, "09:40", 16), ...pointsAt(site, "12:20", 38)];
    const visits = [{ arrival: { at: ist("12:40"), coords: site }, site, customerName: "Sharma Cold Store" }];
    const flag = movementFlags({ record, pings, visits }).find((item) => item.code === "slow_first_visit");

    expect(flag).toBeTruthy();
    expect(flag.detail).toMatch(/Sharma Cold Store/);
    expect(flag.detail).toMatch(/at the check-in spot/);
  });

  it("does not flag a first visit reached in reasonable time", () => {
    const site = { lat: 28.645, lng: 77.2 };
    const pings = [...pointsAt(home, "09:40", 2), ...pointsAt(site, "10:10", 50)];
    const visits = [{ arrival: { at: ist("10:20"), coords: site }, site }];

    expect(codes(movementFlags({ record, pings, visits }))).not.toContain("slow_first_visit");
  });

  it("flags gaps with no location, location switched off, and impossible jumps", () => {
    const pings = [
      ...pointsAt(home, "09:40", 6),
      // 90 minutes of nothing, then 40 km away 10 minutes later.
      { coords: home, capturedAt: ist("12:00") },
      { coords: { lat: 28.96, lng: 77.2 }, capturedAt: ist("12:10") },
      ...pointsAt({ lat: 28.96, lng: 77.2 }, "12:20", 38),
    ];
    const events = [{ type: "location_off", at: ist("10:45"), reason: "user" }];
    const found = codes(movementFlags({ record, pings, events }));

    expect(found).toContain("tracking_gaps");
    expect(found).toContain("location_off");
    expect(found).toContain("impossible_speed");
  });
});
