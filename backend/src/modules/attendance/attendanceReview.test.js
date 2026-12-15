import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from "vitest";
import { startTestDatabase, stopTestDatabase } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import { bufferParser } from "../../../tests/helpers/binaryResponse.js";
import Attendance from "./attendance.model.js";
import AttendanceSettings from "./attendanceSettings.model.js";
import User from "../user/user.model.js";
import Notification from "../notification/notification.model.js";

// Owner's attendance rules (2026-12-11), end to end through the API.

vi.mock("../../services/cloudinary.service.js", () => ({
  signedAttendancePhotoUrl: vi.fn((publicId) => (publicId ? "https://signed.test/" + publicId : null)),
  uploadAttendancePhoto: vi.fn(async () => ({ secureUrl: "https://fake.test/p.jpg", publicId: "fake-id" })),
  deleteCloudinaryAsset: vi.fn(async () => ({ result: "ok" })),
}));

vi.mock("../../services/googleMaps.service.js", () => ({
  getDistanceKm: vi.fn(async () => 5),
}));

const PHOTO_A = "data:image/jpeg;base64,cGhvdG8tQQ==";
const PHOTO_B = "data:image/jpeg;base64,cGhvdG8tQg==";
const PHOTO_C = "data:image/jpeg;base64,cGhvdG8tQw==";
const OFFICE = { lat: 28.6, lng: 77.2, radiusMeters: 150, label: "Office" };

// Only Date is faked: supertest and the database keep their real timers.
// Fixed days in the past: the test tokens last 1 h, so a faked "now" before
// the real one keeps them valid.
const at = (hhmm, day = "2026-11-16") => vi.setSystemTime(new Date(`${day}T${hhmm}:00+05:30`));

let app;
let adminAgent, managerAgent, fieldAgent, officeAgent, otherAgent;
let admin, manager, field, office, other;

async function register(body) {
  const response = await adminAgent.post("/api/v1/auth/register").send({ password: "Password123", ...body });
  expect(response.status).toBe(201);
  return response.body.data;
}

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();

  admin = await createUserDirectly({ name: "Admin", email: "admin@rules.test", password: "AdminPass123!", role: "admin" });
  adminAgent = await loginAsAgent(app, "admin@rules.test", "AdminPass123!");

  manager = await register({ name: "Manager", email: "manager@rules.test", role: "manager" });
  managerAgent = await loginAsAgent(app, "manager@rules.test", "Password123");
  field = await register({ name: "Field Person", email: "field@rules.test", role: "employee", managerId: manager._id, department: "service" });
  fieldAgent = await loginAsAgent(app, "field@rules.test", "Password123");
  office = await register({ name: "Office Person", email: "office@rules.test", role: "employee", department: "accounts", workType: "office" });
  officeAgent = await loginAsAgent(app, "office@rules.test", "Password123");
  other = await register({ name: "Other Person", email: "other@rules.test", role: "employee", department: "projects" });
  otherAgent = await loginAsAgent(app, "other@rules.test", "Password123");
});

afterEach(async () => {
  vi.useRealTimers();
  await Attendance.deleteMany({});
  await Notification.deleteMany({});
  await AttendanceSettings.deleteMany({});
  await User.updateMany({}, { $set: { boundDeviceId: null, boundDeviceAt: null, isActive: true } });
});

afterAll(async () => {
  await stopTestDatabase();
});

function useFakeDate() {
  vi.useFakeTimers({ toFake: ["Date"] });
}

describe("Department and work type on the user", () => {
  it("are set at creation, default to FIELD, and only an admin can change them", async () => {
    expect(field.department).toBe("service");
    expect(field.workType).toBe("field");
    expect(office.workType).toBe("office");

    const bad = await adminAgent.patch(`/api/v1/users/${field._id}`).send({ department: "marketing" });
    expect(bad.status).toBe(400);

    const self = await fieldAgent.patch(`/api/v1/users/${field._id}`).send({ workType: "office" });
    expect(self.status).toBe(403);

    const ok = await adminAgent.patch(`/api/v1/users/${other._id}`).send({ department: "sales", workType: "office" });
    expect(ok.status).toBe(200);
    expect(ok.body.data.department).toBe("sales");
    await adminAgent.patch(`/api/v1/users/${other._id}`).send({ department: "projects", workType: "field" });
  });
});

describe("Late check-in: server time decides, a reason is asked, admin confirms or ignores", () => {
  it("records a RED late, flags the missing reason and sends a Late check-in pop-up to the admin", async () => {
    useFakeDate();
    at("10:20");

    const response = await fieldAgent
      .post("/api/v1/attendance/check-in")
      // The phone's clock says 09:20 — ignored except as evidence.
      .send({ coords: { lat: 28.7, lng: 77.1, accuracy: 20 }, photo: PHOTO_A, deviceTime: "2026-11-16T09:20:00+05:30" });

    expect(response.status).toBe(201);
    const record = await Attendance.findById(response.body.data._id);
    expect(record.late.level).toBe("red");
    expect(record.late.minutesLate).toBe(20);
    expect(record.flags.map((flag) => flag.code)).toEqual(expect.arrayContaining(["device_time_off", "late_no_reason"]));

    const adminPopup = await Notification.findOne({ userId: admin._id, type: "attendance_late" });
    expect(adminPopup.message).toMatch(/Field Person checked in late/);
  });

  it("an ORANGE late with its reason given at check-in", async () => {
    useFakeDate();
    at("10:03");

    const response = await fieldAgent
      .post("/api/v1/attendance/check-in")
      .send({ coords: { lat: 28.7, lng: 77.1 }, photo: PHOTO_A, lateReason: "Puncture" });
    const record = await Attendance.findById(response.body.data._id);

    expect(record.late.level).toBe("orange");
    expect(record.late.reason).toBe("Puncture");
    expect((record.flags || []).map((flag) => flag.code)).not.toContain("late_no_reason");
    expect(await Notification.countDocuments({ userId: admin._id, type: "attendance_check_in" })).toBe(1);
  });

  it("an on-time check-in has no late reason to give", async () => {
    useFakeDate();
    at("09:35");
    const response = await fieldAgent.post("/api/v1/attendance/check-in").send({ coords: { lat: 28.7, lng: 77.1 }, photo: PHOTO_A });

    expect((await Attendance.findById(response.body.data._id)).late.level).toBe("on_time");
    const reason = await fieldAgent.patch(`/api/v1/attendance/${response.body.data._id}/late-reason`).send({ reason: "x" });
    expect(reason.status).toBe(409);
  });

  it("the employee adds the reason later; the admin confirms; the employee is told", async () => {
    useFakeDate();
    at("10:30");
    const checkIn = await fieldAgent.post("/api/v1/attendance/check-in").send({ coords: { lat: 28.7, lng: 77.1 }, photo: PHOTO_A });
    const id = checkIn.body.data._id;

    expect((await otherAgent.patch(`/api/v1/attendance/${id}/late-reason`).send({ reason: "not mine" })).status).toBe(404);
    expect((await fieldAgent.patch(`/api/v1/attendance/${id}/late-reason`).send({ reason: " " })).status).toBe(400);

    const reason = await fieldAgent.patch(`/api/v1/attendance/${id}/late-reason`).send({ reason: "Bus breakdown" });
    expect(reason.status).toBe(200);
    expect((reason.body.data.flags || []).map((flag) => flag.code)).not.toContain("late_no_reason");

    expect((await managerAgent.patch(`/api/v1/attendance/${id}/late-decision`).send({ decision: "confirmed" })).status).toBe(403);
    expect((await adminAgent.patch(`/api/v1/attendance/${id}/late-decision`).send({ decision: "maybe" })).status).toBe(400);

    const decided = await adminAgent.patch(`/api/v1/attendance/${id}/late-decision`).send({ decision: "confirmed" });
    expect(decided.status).toBe(200);
    expect(decided.body.data.late.decision).toBe("confirmed");
    expect(await Notification.countDocuments({ userId: field._id, type: "attendance_decision" })).toBe(1);

    const tooLate = await fieldAgent.patch(`/api/v1/attendance/${id}/late-reason`).send({ reason: "changed" });
    expect(tooLate.status).toBe(409);
  });

  it("the month's lates list shows each late with its reason and the deduction", async () => {
    useFakeDate();
    for (const day of ["2026-11-16", "2026-11-17", "2026-11-18"]) {
      at("10:30", day);
      const checkIn = await fieldAgent.post("/api/v1/attendance/check-in").send({ coords: { lat: 28.7, lng: 77.1 }, photo: PHOTO_A, lateReason: `traffic ${day}` });
      at("19:30", day);
      await fieldAgent.post("/api/v1/attendance/check-out").send({ coords: { lat: 28.7, lng: 77.1 }, photo: PHOTO_B });
      await adminAgent.patch(`/api/v1/attendance/${checkIn.body.data._id}/late-decision`).send({ decision: "confirmed" });
    }

    const list = await adminAgent.get("/api/v1/attendance/lates?month=2026-11");
    const person = list.body.data.find((entry) => entry.name === "Field Person");

    expect(person.lates).toHaveLength(3);
    expect(person.lates[0].reason).toMatch(/traffic/);
    expect(person.confirmedLates).toBe(3);
    expect(person.lateDeductionDays).toBe(0.5);
  });
});

describe("Early check-out before 8.5 hours", () => {
  it("records the hours and reason; the admin can make it a half day", async () => {
    useFakeDate();
    at("09:40");
    await fieldAgent.post("/api/v1/attendance/check-in").send({ coords: { lat: 28.7, lng: 77.1 }, photo: PHOTO_A });
    at("15:10");
    const out = await fieldAgent.post("/api/v1/attendance/check-out").send({ coords: { lat: 28.7, lng: 77.1 }, photo: PHOTO_B, earlyReason: "Doctor" });
    const record = await Attendance.findById(out.body.data._id);

    expect(record.earlyCheckOut.hours).toBe(5.5);
    expect(record.earlyCheckOut.reason).toBe("Doctor");

    const decided = await adminAgent.patch(`/api/v1/attendance/${record._id}/early-decision`).send({ decision: "half_day" });
    expect(decided.status).toBe(200);

    const day = await adminAgent.get("/api/v1/attendance/day?date=2026-11-16");
    expect(day.body.data.rows.find((row) => row.employee.name === "Field Person").state).toBe("half_day");
  });

  it("a full day has no early check-out", async () => {
    useFakeDate();
    at("09:40");
    await fieldAgent.post("/api/v1/attendance/check-in").send({ coords: { lat: 28.7, lng: 77.1 }, photo: PHOTO_A });
    at("18:20");
    const out = await fieldAgent.post("/api/v1/attendance/check-out").send({ coords: { lat: 28.7, lng: 77.1 }, photo: PHOTO_B });

    expect((await Attendance.findById(out.body.data._id)).earlyCheckOut).toBeUndefined();
  });
});

describe("Marked by admin (replaces the automatic 2-day charge)", () => {
  it("needs a note, marks a day with no record, and shows as marked by admin", async () => {
    expect(
      (await adminAgent.post("/api/v1/attendance/admin-mark").send({ employeeId: other._id, date: "2026-11-01", status: "absent" })).status
    ).toBe(400);
    expect(
      (await managerAgent.post("/api/v1/attendance/admin-mark").send({ employeeId: field._id, date: "2026-11-01", status: "absent", note: "x" }))
        .status
    ).toBe(403);

    const marked = await adminAgent
      .post("/api/v1/attendance/admin-mark")
      .send({ employeeId: other._id, date: "2026-11-01", status: "absent", note: "Did not inform" });
    expect(marked.status).toBe(201);
    expect(marked.body.data.adminMark.note).toBe("Did not inform");

    const sheet = await adminAgent.get(`/api/v1/attendance/month-sheet?employeeId=${other._id}&month=2026-11`);
    const first = sheet.body.data.days[0];
    expect(first.state).toBe("absent");
    expect(first.markedByAdmin).toBe(true);
  });

  it("keeps a real check-in's evidence when the admin marks that day", async () => {
    useFakeDate();
    at("09:40");
    const checkIn = await fieldAgent.post("/api/v1/attendance/check-in").send({ coords: { lat: 28.7, lng: 77.1 }, photo: PHOTO_A });

    await adminAgent.post("/api/v1/attendance/admin-mark").send({ employeeId: field._id, date: "2026-11-16", status: "half_day", note: "Left at lunch" });
    const record = await Attendance.findById(checkIn.body.data._id);

    expect(record.checkIn.time).not.toBeNull();
    expect(record.adminMark.status).toBe("half_day");
    expect(await Attendance.countDocuments({ employeeId: field._id })).toBe(1);
  });

  it("refuses a future day", async () => {
    const response = await adminAgent
      .post("/api/v1/attendance/admin-mark")
      .send({ employeeId: other._id, date: "2099-01-01", status: "present", note: "x" });
    expect(response.status).toBe(400);
  });
});

// Audit, 2026-12-14: the web now offers "Close shift" for a forgotten
// check-out, through the admin correction that already existed. The reason
// the admin gives was dropped on that path, so the record could not say why
// its check-out time was set by hand.
describe("Closing a forgotten check-out", () => {
  it("sets the check-out the admin gives, keeps the reason, and frees the next check-in", async () => {
    const open = await Attendance.create({
      employeeId: field._id,
      date: new Date(2026, 10, 16),
      status: "present",
      checkIn: { time: new Date("2026-11-16T09:40:00+05:30") },
      checkOut: { time: null },
    });

    const closed = await adminAgent
      .patch(`/api/v1/attendance/${open._id}`)
      .send({ checkOut: { time: "2026-11-16T18:45:00+05:30" }, reason: "Forgot to check out, confirmed by phone" });

    expect(closed.status).toBe(200);
    const record = await Attendance.findById(open._id);
    expect(record.checkOut.time.toISOString()).toBe(new Date("2026-11-16T18:45:00+05:30").toISOString());
    expect(record.workingHours).toBeGreaterThan(9);
    expect(record.adjustmentReason).toBe("Forgot to check out, confirmed by phone");
    expect(record.adjustmentHistory.at(-1)).toMatchObject({ reason: "Forgot to check out, confirmed by phone" });

    useFakeDate();
    at("09:30", "2026-11-17");
    expect((await fieldAgent.post("/api/v1/attendance/check-in").send({ coords: { lat: 28.7, lng: 77.1 }, photo: PHOTO_A })).status).toBe(201);
  });
});

describe("Suspicious check-ins", () => {
  it("flags office staff outside the office, a reused photo, a shared and a new phone", async () => {
    await adminAgent.put("/api/v1/attendance/settings").send({ office: OFFICE });
    useFakeDate();
    at("09:40");

    const officeIn = await officeAgent
      .post("/api/v1/attendance/check-in")
      .send({ coords: { lat: 28.62, lng: 77.2, accuracy: 20 }, photo: PHOTO_A, deviceId: "phone-1" });
    const officeRecord = await Attendance.findById(officeIn.body.data._id);
    expect(officeRecord.flags.map((flag) => flag.code)).toContain("outside_office");
    expect((await User.findById(office._id)).boundDeviceId).toBe("phone-1");

    // Another person, same phone, same photo.
    const otherIn = await otherAgent.post("/api/v1/attendance/check-in").send({ coords: { lat: 28.7, lng: 77.1 }, photo: PHOTO_A, deviceId: "phone-1" });
    const otherCodes = (await Attendance.findById(otherIn.body.data._id)).flags.map((flag) => flag.code);
    expect(otherCodes).toEqual(expect.arrayContaining(["shared_device", "photo_reused"]));

    // The office person, next day, from a different phone.
    at("09:40", "2026-11-17");
    await officeAgent.post("/api/v1/attendance/check-out").send({ coords: { lat: 28.6, lng: 77.2 }, photo: PHOTO_B });
    const next = await officeAgent.post("/api/v1/attendance/check-in").send({ coords: { lat: 28.6, lng: 77.2 }, photo: PHOTO_C, deviceId: "phone-2" });
    expect((await Attendance.findById(next.body.data._id)).flags.map((flag) => flag.code)).toContain("new_device");

    // The admin resets the phone; the next phone registers.
    const flagged = await Attendance.findById(next.body.data._id);
    expect(flagged.flags.find((flag) => flag.code === "new_device").detail).toMatch(/possible reinstall/);
    let day = await adminAgent.get("/api/v1/attendance/day?date=2026-11-17");
    const rowFor = (response) => response.body.data.rows.find((row) => String(row.employee._id) === String(office._id));
    expect(rowFor(day).flags.map((flag) => flag.code)).toContain("new_device");

    const reset = await adminAgent.post(`/api/v1/users/${office._id}/reset-device`);
    expect(reset.status).toBe(200);
    expect(reset.body.data.clearedFlags).toBe(1);
    expect((await User.findById(office._id)).boundDeviceId).toBeNull();

    // Reset clears the "Different phone" flag: kept as evidence, no longer shown or counted.
    const stored = (await Attendance.findById(next.body.data._id)).flags.find((flag) => flag.code === "new_device");
    expect(stored.clearedAt).toBeInstanceOf(Date);
    day = await adminAgent.get("/api/v1/attendance/day?date=2026-11-17");
    expect(rowFor(day).flags.map((flag) => flag.code)).not.toContain("new_device");
  });

  // Owner, 15 Dec 2026: only what is still open stays flagged.
  it("a late with no reason is no longer Suspicious once the admin has decided it", async () => {
    useFakeDate();
    at("10:20");
    const checkIn = await fieldAgent.post("/api/v1/attendance/check-in").send({ coords: { lat: 28.7, lng: 77.1, accuracy: 20 }, photo: PHOTO_A });
    const suspicious = async () => (await adminAgent.get("/api/v1/attendance/day?date=2026-11-16")).body.data.counts.suspicious;
    expect(await suspicious()).toBe(1);

    await adminAgent.patch(`/api/v1/attendance/${checkIn.body.data._id}/late-decision`).send({ decision: "ignored" }).expect(200);
    expect(await suspicious()).toBe(0);
    // The flag itself is kept on the record.
    expect((await Attendance.findById(checkIn.body.data._id)).flags.map((flag) => flag.code)).toContain("late_no_reason");
  });

  it("shows in the day view as Suspicious until the admin calls it genuine", async () => {
    useFakeDate();
    at("09:40");
    const checkIn = await fieldAgent
      .post("/api/v1/attendance/check-in")
      .send({ coords: { lat: 28.7, lng: 77.1, accuracy: 20 }, photo: PHOTO_A, mocked: "true" });

    let day = await adminAgent.get("/api/v1/attendance/day?date=2026-11-16");
    expect(day.body.data.counts.suspicious).toBe(1);

    expect(
      (await adminAgent.patch(`/api/v1/attendance/${checkIn.body.data._id}/suspicion-review`).send({ decision: "fake" })).status
    ).toBe(400);
    const review = await adminAgent.patch(`/api/v1/attendance/${checkIn.body.data._id}/suspicion-review`).send({ decision: "genuine" });
    expect(review.status).toBe(200);

    day = await adminAgent.get("/api/v1/attendance/day?date=2026-11-16");
    expect(day.body.data.counts.suspicious).toBe(0);
  });
});

describe("The daily view, monthly sheet and downloads", () => {
  it("lists everyone with a state and the counts; a manager sees only their team", async () => {
    useFakeDate();
    at("10:20");
    await fieldAgent.post("/api/v1/attendance/check-in").send({ coords: { lat: 28.7, lng: 77.1 }, photo: PHOTO_A, lateReason: "Rain" });

    const day = await adminAgent.get("/api/v1/attendance/day?date=2026-11-16");
    expect(day.status).toBe(200);
    const states = Object.fromEntries(day.body.data.rows.map((row) => [row.employee.name, row.state]));
    expect(states["Field Person"]).toBe("late");
    expect(states["Office Person"]).toBe("not_checked_in");
    expect(day.body.data.counts.late).toBe(1);
    expect(day.body.data.rows.find((row) => row.employee.name === "Field Person").employee.department).toBe("service");

    const mine = await managerAgent.get("/api/v1/attendance/day?date=2026-11-16");
    expect(mine.body.data.rows.map((row) => row.employee.name)).toEqual(["Field Person"]);

    const accounts = await adminAgent.get("/api/v1/attendance/day?date=2026-11-16&department=accounts");
    expect(accounts.body.data.rows.map((row) => row.employee.name)).toEqual(["Office Person"]);

    expect((await fieldAgent.get("/api/v1/attendance/day?date=2026-11-16")).status).toBe(403);
    expect((await adminAgent.get("/api/v1/attendance/day?date=14-12-2026")).status).toBe(400);
  });

  // Audit, 2026-12-14: every Sunday read "Not checked in" on the calendar and
  // counted in the month download's "Not in" column, as if the person missed
  // work. A worked Sunday (which earns a comp-off) keeps its real state.
  it("shows a Sunday nobody worked as the weekly off, not as Not checked in", async () => {
    // 2026-11-01 and 2026-11-08 are Sundays.
    await Attendance.create({
      employeeId: other._id,
      date: new Date(2026, 10, 8),
      status: "present",
      checkIn: { time: new Date("2026-11-08T09:30:00+05:30") },
      checkOut: { time: new Date("2026-11-08T18:30:00+05:30") },
    });

    const sheet = await adminAgent.get(`/api/v1/attendance/month-sheet?employeeId=${other._id}&month=2026-11`);
    const stateOf = (dayNumber) => sheet.body.data.days.find((day) => day.day === dayNumber).state;

    expect(stateOf(1)).toBe("weekly_off");
    expect(stateOf(8)).toBe("present");
    expect(stateOf(2)).toBe("not_checked_in");
    expect(sheet.body.data.summary.weekly_off).toBe(4);
  });

  it("downloads Excel and PDF for a day, a month and an employee", async () => {
    for (const query of ["scope=day&date=2026-11-16", "scope=month&month=2026-11&department=service", `scope=employee&month=2026-11&employeeId=${field._id}`]) {
      for (const format of ["xlsx", "pdf"]) {
        const response = await adminAgent.get(`/api/v1/attendance/export?${query}&format=${format}`).buffer(true).parse(bufferParser);
        expect(response.status).toBe(200);
        expect(response.headers["content-type"]).toMatch(format === "pdf" ? /pdf/ : /spreadsheet/);
        expect(response.body.length).toBeGreaterThan(500);
      }
    }
  });
});

describe("Bug (item 1): a person deactivated while checked in", () => {
  it("has the open shift closed, and no longer counts on the Live Map", async () => {
    const checkIn = await otherAgent.post("/api/v1/attendance/check-in").send({ coords: { lat: 28.7, lng: 77.1 }, photo: PHOTO_A });
    let live = await adminAgent.get("/api/v1/location/live");
    expect(live.body.data.openShiftCount).toBe(1);

    const deactivated = await adminAgent.patch(`/api/v1/users/${other._id}/deactivate`).send({});
    expect(deactivated.status).toBe(200);

    const record = await Attendance.findById(checkIn.body.data._id);
    expect(record.checkOut.time).not.toBeNull();
    expect(record.adjustmentReason).toMatch(/deactivated/);

    live = await adminAgent.get("/api/v1/location/live");
    expect(live.body.data.openShiftCount).toBe(0);
  });

  it("an open shift left behind by a removed account is not shown as an open shift", async () => {
    const ghostId = new User()._id;
    await Attendance.create({ employeeId: ghostId, date: new Date(2026, 11, 10), checkIn: { time: new Date(), coords: { lat: 28.7, lng: 77.1 } } });

    const live = await adminAgent.get("/api/v1/location/live");
    expect(live.body.data.openShiftCount).toBe(0);
  });
});
