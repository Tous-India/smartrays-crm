import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockModal } from "antd";
import DailyAttendanceView, { REFRESH_MS } from "./DailyAttendanceView";
import LateReviewView from "./LateReviewView";
import MonthlySheetView from "./MonthlySheetView";
import * as attendanceApi from "../api/attendanceApi";
import { countRows, rowMatchesTab } from "../attendanceRules.constants";

vi.mock("antd", async (importOriginal) => {
  const actual = await importOriginal();
  const mockMessage = { success: vi.fn(), error: vi.fn() };
  const mockModal = { confirm: vi.fn() };
  actual.App.useApp = () => ({ message: mockMessage, modal: mockModal });
  return { ...actual, message: mockMessage, mockModal };
});

vi.mock("../api/attendanceApi", () => ({
  getAttendanceDay: vi.fn(),
  getLateReview: vi.fn(),
  getAttendanceMonthSheet: vi.fn(),
  decideLate: vi.fn(),
  decideEarly: vi.fn(),
  reviewSuspicion: vi.fn(),
  markByAdmin: vi.fn(),
  getAttendanceSettings: vi.fn(),
  saveAttendanceSettings: vi.fn(),
  downloadAttendance: vi.fn(),
  approveSundayCompOff: vi.fn(),
  adjustAttendance: vi.fn(),
  resetUserDevice: vi.fn(),
}));

// An instant as India wall-clock "YYYY-MM-DDTHH:MM".
const dayjsIndia = (iso) => new Date(new Date(iso).getTime() + 330 * 60 * 1000).toISOString().slice(0, 16);

vi.mock("../../../hooks/useUserDirectory", () => ({
  default: () => ({ users: STAFF }),
  useUserDirectory: () => ({ users: STAFF }),
}));

const STAFF = [
  { _id: "admin-1", name: "Owner", role: "admin" },
  { _id: "emp-1", name: "Ravi Field", role: "employee" },
];

const ON_TIME = {
  employee: { _id: "emp-1", name: "Ravi Field", department: "service", workType: "field" },
  record: { _id: "rec-1", checkIn: { time: "2026-11-10T04:00:00Z" }, late: { level: "on_time", minutesLate: 0 } },
  state: "present",
  flags: [],
  hours: 8.6,
  suspicious: false,
};

const RED_LATE = {
  employee: { _id: "emp-2", name: "Jyoti Office", department: "sales", workType: "office" },
  record: {
    _id: "rec-2",
    checkIn: { time: "2026-11-10T05:00:00Z" },
    late: { level: "red", minutesLate: 30, reason: "Bus was late" },
  },
  state: "late",
  flags: [{ code: "outside_office", detail: "1.2 km from the office" }],
  hours: null,
  stillOpen: true,
  suspicious: true,
};

const NOT_IN = {
  employee: { _id: "emp-3", name: "Himanshu Rajput", department: "accounts", workType: "office" },
  record: null,
  state: "not_checked_in",
  flags: [],
  hours: null,
  suspicious: false,
};

/** Opens a row's Review or ⋯ menu and picks one entry. */
async function pick(menu, entry, employeeId) {
  await userEvent.click(await screen.findByTestId(`${menu}-${employeeId}`));
  await userEvent.click(await screen.findByTestId(`${entry}-${employeeId}`));
}

beforeEach(() => {
  vi.clearAllMocks();
  attendanceApi.getAttendanceDay.mockResolvedValue({
    data: { data: { date: "2026-11-10", rows: [ON_TIME, RED_LATE, NOT_IN] } },
  });
  attendanceApi.decideLate.mockResolvedValue({ data: { data: {} } });
  attendanceApi.reviewSuspicion.mockResolvedValue({ data: { data: {} } });
  attendanceApi.markByAdmin.mockResolvedValue({ data: { data: {} } });
});

// Close shift tests pin Date.now.
afterEach(() => {
  vi.restoreAllMocks();
});

describe("attendance day tabs", () => {
  it("puts a suspicious late person under both Late and Suspicious, and counts each tab", () => {
    expect(rowMatchesTab(RED_LATE, "late")).toBe(true);
    expect(rowMatchesTab(RED_LATE, "suspicious")).toBe(true);
    expect(rowMatchesTab(RED_LATE, "present")).toBe(false);
    expect(countRows([ON_TIME, RED_LATE, NOT_IN])).toMatchObject({
      present: 1,
      late: 1,
      orange: 0,
      suspicious: 1,
      not_checked_in: 1,
    });
  });
});

describe("DailyAttendanceView", () => {
  // Overnight walk 12 Dec: beside many buttons the late/early note was squeezed
  // to one word per line. Owner, 15 Dec: the columns line up across all rows.
  it("uses the same fixed columns in every row, with the note and flags on their own line", async () => {
    render(<DailyAttendanceView />);
    const row = await screen.findByTestId("day-row-emp-2");
    const columns = (element) => element.className.match(/xl:grid-cols-\S+/)[0];
    expect(columns(row)).toBe(columns(screen.getByTestId("day-row-emp-1")));
    expect(columns(row)).toBe(columns(screen.getByTestId("day-row-emp-3")));

    const details = screen.getByTestId("day-details-emp-2");
    expect(details).toHaveTextContent("Late 30 min: Bus was late");
    expect(within(details).getByText("Outside office")).toBeInTheDocument();
    expect(details.className).toMatch(/\bbasis-full\b/);
    expect(details.className).toMatch(/xl:row-start-2/);
    // Someone with nothing to say has no second line.
    expect(screen.queryByTestId("day-details-emp-3")).not.toBeInTheDocument();
  });

  it("times never wrap; someone still at work has an On shift chip", async () => {
    render(<DailyAttendanceView />);
    const open = await screen.findByTestId("day-row-emp-2");
    expect(open).toHaveTextContent("On shift");
    expect(open).not.toHaveTextContent("at work");
    const out = within(screen.getByTestId("day-row-emp-3")).getByText("Out");
    expect(out.parentElement).toHaveTextContent("Out —");
    expect(out.parentElement.className).toMatch(/whitespace-nowrap/);
    expect(out.parentElement.className).toMatch(/tabular-nums/);
  });

  describe("after the admin decides, only what is still open stays red", () => {
    const FLAGS = [{ code: "late_no_reason", detail: "" }, { code: "no_face", detail: "No face in the check-in selfie." }];
    async function rowWith(record, extra = {}) {
      const row = { ...RED_LATE, flags: FLAGS, ...extra, record: { ...RED_LATE.record, late: { level: "red", minutesLate: 30 }, ...record } };
      attendanceApi.getAttendanceDay.mockResolvedValue({ data: { data: { date: "2026-11-10", rows: [row] } } });
      render(<DailyAttendanceView />);
      return screen.findByTestId("day-row-emp-2");
    }

    it("undecided: the missing reason and both flags show", async () => {
      const row = await rowWith({});
      expect(row).toHaveTextContent("no reason yet");
      expect(row).toHaveTextContent("No late reason");
      expect(row).toHaveTextContent("No face in the selfie");
    });

    it.each([
      ["ignored", "Late · excused", false],
      ["confirmed", "Late · confirmed", true],
    ])("late %s: one chip, no missing-reason warnings; the reason is in its tooltip", async (decision, label, red) => {
      const row = await rowWith({ late: { level: "red", minutesLate: 30, decision } });
      const chip = within(row).getByText(label);
      expect(chip.className.includes("ant-tag-red")).toBe(red);
      expect(row).not.toHaveTextContent("no reason yet");
      expect(row).not.toHaveTextContent("No late reason");
      // Not decided yet, so it stays.
      expect(row).toHaveTextContent("No face in the selfie");
      await userEvent.hover(chip);
      expect(await screen.findByText(/Late 30 min\. No reason was given/)).toBeInTheDocument();
    });

    it("genuine: the face warning leaves the row and is kept in the tooltip", async () => {
      const row = await rowWith({ suspicionReview: { decision: "genuine" } }, { suspicious: false });
      expect(row).not.toHaveTextContent("No face in the selfie");
      await userEvent.hover(within(row).getByText("Admin: genuine"));
      expect(await screen.findByText(/No face in the selfie: No face in the check-in selfie/)).toBeInTheDocument();
    });
  });

  it("shows one row per person with the count tabs, and filters by tab", async () => {
    render(<DailyAttendanceView />);

    expect(await screen.findByTestId("day-row-emp-1")).toBeInTheDocument();
    expect(screen.getByTestId("day-row-emp-2")).toHaveTextContent("Bus was late");
    expect(screen.getByTestId("day-row-emp-2")).toHaveTextContent("Outside office");
    expect(screen.getByTestId("day-tab-late")).toHaveTextContent("1");
    expect(screen.getByTestId("day-tab-not_checked_in")).toHaveTextContent("1");

    await userEvent.click(screen.getByTestId("day-tab-not_checked_in"));

    expect(screen.getByTestId("day-row-emp-3")).toBeInTheDocument();
    expect(screen.queryByTestId("day-row-emp-1")).not.toBeInTheDocument();
  });

  it("shows the selfie face-check reasons on a suspicious row", async () => {
    const faceFlags = {
      ...ON_TIME,
      flags: [
        { code: "no_face", detail: "No face in the check-out selfie." },
        { code: "multiple_faces", detail: "More than one face in the selfie (2 found)." },
      ],
      suspicious: true,
    };
    attendanceApi.getAttendanceDay.mockResolvedValue({ data: { data: { date: "2026-11-10", rows: [faceFlags] } } });
    render(<DailyAttendanceView />);

    const row = await screen.findByTestId("day-row-emp-1");
    expect(row).toHaveTextContent("No face in the selfie");
    expect(row).toHaveTextContent("More than one face in the selfie");
  });

  it("shows Confirm/Ignore only on a late that is waiting, and sends the decision", async () => {
    render(<DailyAttendanceView />);
    await screen.findByTestId("day-row-emp-2");

    expect(screen.queryByTestId("review-emp-1")).not.toBeInTheDocument();
    await pick("review", "late-confirm", "emp-2");

    await waitFor(() => expect(attendanceApi.decideLate).toHaveBeenCalledWith("rec-2", "confirmed"));
    // Reloads the day after a decision.
    expect(attendanceApi.getAttendanceDay).toHaveBeenCalledTimes(2);
  });

  // Owner, 15 Dec 2026: never more than three controls on a row.
  it("keeps a busy row to Photo, Review and ⋯; a settled one to Photo and ⋯", async () => {
    const withPhoto = (row, record) => ({ ...row, record: { ...row.record, ...record, checkIn: { ...row.record.checkIn, photoUrl: "https://signed.test/p.jpg" } } });
    const busy = withPhoto(RED_LATE, { earlyCheckOut: { hours: 6 } });
    attendanceApi.getAttendanceDay.mockResolvedValue({ data: { data: { date: "2026-11-10", rows: [withPhoto(ON_TIME), busy, NOT_IN] } } });
    render(<DailyAttendanceView onViewMonth={vi.fn()} />);
    const controls = (id) => [...screen.getByTestId(`day-row-${id}`).querySelectorAll("a, button")].map((control) => control.getAttribute("aria-label"));
    await screen.findByTestId("day-row-emp-2");

    expect(controls("emp-1")).toEqual(["Check-in photo of Ravi Field", "More for Ravi Field"]);
    expect(controls("emp-2")).toEqual(["Check-in photo of Jyoti Office", "Review Jyoti Office: decision needed", "More for Jyoti Office"]);
    expect(controls("emp-3")).toEqual(["More for Himanshu Rajput"]);

    await userEvent.click(screen.getByTestId("review-emp-2"));
    for (const entry of ["late-confirm", "late-ignore", "early-half", "early-ignore", "suspicion-genuine", "suspicion-fake"]) {
      expect(await screen.findByTestId(`${entry}-emp-2`)).toBeInTheDocument();
    }
    // Close shift only for a shift still open.
    await userEvent.click(screen.getByTestId("more-emp-1"));
    expect(await screen.findByTestId("mark-emp-1")).toBeInTheDocument();
    expect(screen.queryByTestId("close-shift-emp-1")).not.toBeInTheDocument();
  });

  it("⋯ opens the person's month, and resets a registered phone after asking", async () => {
    const onViewMonth = vi.fn();
    attendanceApi.resetUserDevice.mockResolvedValue({ data: { data: {} } });
    const registered = { ...ON_TIME, employee: { ...ON_TIME.employee, hasPhone: true } };
    attendanceApi.getAttendanceDay.mockResolvedValue({ data: { data: { date: "2026-11-10", rows: [registered, NOT_IN] } } });
    render(<DailyAttendanceView onViewMonth={onViewMonth} />);

    await pick("more", "view-month", "emp-1");
    expect(onViewMonth).toHaveBeenCalledWith("emp-1", expect.anything());

    await pick("more", "reset-phone", "emp-1");
    expect(attendanceApi.resetUserDevice).not.toHaveBeenCalled();
    const [question] = mockModal.confirm.mock.calls[0];
    expect(question.title).toBe("Reset Ravi Field's phone?");
    await act(async () => question.onOk());
    expect(attendanceApi.resetUserDevice).toHaveBeenCalledWith("emp-1");

    await userEvent.click(screen.getByTestId("more-emp-3"));
    expect((await screen.findByTestId("reset-phone-emp-3")).closest("li")).toHaveAttribute("aria-disabled", "true");
  });

  it("marks a suspicious check-in genuine from Review", async () => {
    render(<DailyAttendanceView />);
    await screen.findByTestId("day-row-emp-2");

    await pick("review", "suspicion-genuine", "emp-2");

    await waitFor(() => expect(attendanceApi.reviewSuspicion).toHaveBeenCalledWith("rec-2", "genuine", ""));
  });

  // Audit, 2026-12-14: the forgotten check-out. The server already accepts a
  // check-out time from the admin (PATCH /attendance/:id) but no screen used
  // it, so a shift left open stayed open until the employee next opened the
  // app — and their check-out then stamped the next morning.
  it("lets the admin close a shift left open, at the time they give, with a reason", async () => {
    attendanceApi.adjustAttendance.mockResolvedValue({ data: { data: {} } });
    // Late evening on the day shown, so 18:45 is already past.
    vi.spyOn(Date, "now").mockReturnValue(new Date(`${new Date().toLocaleDateString("en-CA")}T23:59:00+05:30`).getTime());
    render(<DailyAttendanceView />);
    await pick("more", "close-shift", "emp-2");
    const dialog = await screen.findByRole("dialog");

    await userEvent.click(within(dialog).getByRole("button", { name: /Close shift/ }));
    expect(await within(dialog).findByText(/Give the time they left and a reason/)).toBeInTheDocument();
    expect(attendanceApi.adjustAttendance).not.toHaveBeenCalled();

    await userEvent.type(within(dialog).getByLabelText("Left at"), "18:45");
    await userEvent.type(within(dialog).getByLabelText("Reason"), "Forgot to check out, confirmed by phone");
    await userEvent.click(within(dialog).getByRole("button", { name: /Close shift/ }));

    await waitFor(() => expect(attendanceApi.adjustAttendance).toHaveBeenCalledTimes(1));
    const [id, payload] = attendanceApi.adjustAttendance.mock.calls[0];
    expect(id).toBe("rec-2");
    expect(payload.reason).toBe("Forgot to check out, confirmed by phone");
    // 18:45 India time on the day shown.
    expect(dayjsIndia(payload.checkOut.time)).toMatch(/T18:45/);
  });

  it("will not close a shift at a time that has not come yet", async () => {
    vi.spyOn(Date, "now").mockReturnValue(new Date(`${new Date().toLocaleDateString("en-CA")}T00:01:00+05:30`).getTime());
    render(<DailyAttendanceView />);
    await pick("more", "close-shift", "emp-2");
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Left at"), "18:45");
    await userEvent.type(within(dialog).getByLabelText("Reason"), "Forgot");
    await userEvent.click(within(dialog).getByRole("button", { name: /Close shift/ }));

    expect(await within(dialog).findByText(/has not come yet/)).toBeInTheDocument();
    expect(attendanceApi.adjustAttendance).not.toHaveBeenCalled();
  });

  it("will not save an admin mark without a note", async () => {
    render(<DailyAttendanceView />);
    await screen.findByTestId("day-row-emp-3");

    await pick("more", "mark", "emp-3");
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: /Save mark/ }));

    expect(await within(dialog).findByText(/Write a note/)).toBeInTheDocument();
    expect(attendanceApi.markByAdmin).not.toHaveBeenCalled();

    await userEvent.type(within(dialog).getByLabelText("Note"), "Was at the bank for the company");
    await userEvent.click(within(dialog).getByRole("button", { name: /Save mark/ }));

    await waitFor(() =>
      expect(attendanceApi.markByAdmin).toHaveBeenCalledWith(
        expect.objectContaining({ employeeId: "emp-3", status: "present", note: "Was at the bank for the company" })
      )
    );
  });

  it("refreshes itself every minute while today is shown, so a new check-in appears (owner, 2026-12-11)", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    try {
      render(<DailyAttendanceView />);
      await screen.findByTestId("day-row-emp-1");
      expect(attendanceApi.getAttendanceDay).toHaveBeenCalledTimes(1);

      attendanceApi.getAttendanceDay.mockResolvedValue({
        data: { data: { date: "2026-11-10", rows: [{ ...NOT_IN, state: "present", record: { _id: "rec-3", checkIn: { time: "2026-11-10T04:00:00Z" } } }] } },
      });
      await act(async () => vi.advanceTimersByTime(REFRESH_MS));

      await waitFor(() => expect(attendanceApi.getAttendanceDay).toHaveBeenCalledTimes(2));
      expect(await screen.findByTestId("day-row-emp-3")).toHaveTextContent("Present");
      // A quiet refresh: no spinner replaced the rows.
      expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("hides every admin button from a non-admin", async () => {
    render(<DailyAttendanceView isAdmin={false} />);
    await screen.findByTestId("day-row-emp-2");

    expect(screen.queryByTestId("review-emp-2")).not.toBeInTheDocument();
    expect(screen.queryByTestId("more-emp-2")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Office location/ })).not.toBeInTheDocument();
  });
});

describe("LateReviewView", () => {
  it("lists each person's lates with the deduction, and confirms a waiting late", async () => {
    attendanceApi.getLateReview.mockResolvedValue({
      data: {
        data: [
          {
            employeeId: "emp-2",
            name: "Jyoti Office",
            confirmedLates: 3,
            lateDeductionDays: 0.5,
            waiting: 1,
            lates: [
              { recordId: "rec-9", date: "2026-11-12", checkIn: "2026-11-12T05:00:00Z", level: "red", minutesLate: 30, reason: "Rain" },
            ],
            earlyCheckOuts: [],
          },
        ],
      },
    });

    render(<LateReviewView />);
    const person = await screen.findByTestId("late-person-emp-2");

    expect(person).toHaveTextContent("3 confirmed");
    expect(person).toHaveTextContent("Deduction: 0.5 days");
    expect(person).toHaveTextContent("1 waiting for you");

    await userEvent.click(within(person).getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(attendanceApi.decideLate).toHaveBeenCalledWith("rec-9", "confirmed"));
  });

  // Audit, 2026-12-14: once decided, a late or early check-out showed only a
  // tag — a wrong tap could not be put right from the screen.
  it("lets the admin change a decision already made", async () => {
    attendanceApi.getLateReview.mockResolvedValue({
      data: {
        data: [
          {
            employeeId: "emp-3",
            name: "Imran",
            confirmedLates: 1,
            lateDeductionDays: 0,
            waiting: 0,
            lates: [{ recordId: "rec-1", date: "2026-11-12", checkIn: "2026-11-12T05:00:00Z", level: "red", minutesLate: 30, reason: "Rain", decision: "confirmed" }],
            earlyCheckOuts: [{ recordId: "rec-2", date: "2026-11-13", checkOut: "2026-11-13T11:00:00Z", hours: 6.5, reason: "Doctor", decision: "ignored" }],
          },
        ],
      },
    });

    render(<LateReviewView />);
    const person = await screen.findByTestId("late-person-emp-3");

    await userEvent.click(within(person).getByRole("button", { name: "Excuse instead" }));
    await waitFor(() => expect(attendanceApi.decideLate).toHaveBeenCalledWith("rec-1", "ignored"));

    await userEvent.click(within(person).getByRole("button", { name: "Make half day" }));
    await waitFor(() => expect(attendanceApi.decideEarly).toHaveBeenCalledWith("rec-2", "half_day"));
  });

  it("says so when nobody was late", async () => {
    attendanceApi.getLateReview.mockResolvedValue({ data: { data: [] } });

    render(<LateReviewView />);

    expect(await screen.findByText("No lates or early check-outs")).toBeInTheDocument();
  });
});

describe("MonthlySheetView", () => {
  it("loads the first staff member (never an admin) and colours each day", async () => {
    attendanceApi.getAttendanceMonthSheet.mockResolvedValue({
      data: {
        data: {
          employee: { _id: "emp-1", name: "Ravi Field", department: "service", workType: "field" },
          confirmedLates: 1,
          lateDeductionDays: 0,
          days: [
            { day: 1, weekday: 0, state: "present", checkIn: "2026-11-01T04:00:00Z" },
            { day: 2, weekday: 1, state: "late", checkIn: "2026-11-02T05:00:00Z", lateReason: "Traffic" },
            { day: 3, weekday: 2, state: "absent", markedByAdmin: true, note: "No show" },
          ],
        },
      },
    });

    render(<MonthlySheetView />);

    expect(await screen.findByTestId("sheet-day-2")).toHaveAttribute("data-state", "late");
    expect(attendanceApi.getAttendanceMonthSheet).toHaveBeenCalledWith("emp-1", expect.stringMatching(/^\d{4}-\d{2}$/));
    expect(screen.getByTestId("sheet-day-3")).toHaveTextContent("✎");
    expect(screen.getByText("1 confirmed lates")).toBeInTheDocument();
  });

  // Audit, 2026-12-14: a Sunday nobody worked read "Not checked in".
  it("shows a Sunday off as Sunday off, with its own legend entry", async () => {
    attendanceApi.getAttendanceMonthSheet.mockResolvedValue({
      data: {
        data: {
          employee: { _id: "emp-1", name: "Ravi Field", department: "service", workType: "field" },
          confirmedLates: 0,
          lateDeductionDays: 0,
          days: [
            { day: 1, weekday: 0, state: "weekly_off" },
            { day: 2, weekday: 1, state: "not_checked_in" },
          ],
        },
      },
    });

    render(<MonthlySheetView />);

    expect(await screen.findByTestId("sheet-day-1")).toHaveTextContent("Sunday off");
    expect(screen.getByTestId("sheet-day-1")).not.toHaveTextContent("Not checked in");
    expect(screen.getAllByText("Sunday off").length).toBeGreaterThanOrEqual(2); // the day and the legend
  });
});

describe("Part 2 on the day view (owner, 2026-12-11)", () => {
  const SUNDAY = {
    ...ON_TIME,
    employee: { _id: "emp-4", name: "Sunday Worker", department: "service", workType: "field" },
    record: { ...ON_TIME.record, _id: "rec-4" },
    sundayWorked: true,
    compOffCredited: false,
  };
  const SHORT = {
    ...NOT_IN,
    employee: { _id: "emp-5", name: "Short Leaver", department: "sales", workType: "office" },
    shortLeave: { from: "14:00", hours: 2, reason: "Bank" },
  };

  it("offers Approve comp-off on a worked Sunday and shows a short leave", async () => {
    attendanceApi.getAttendanceDay.mockResolvedValue({ data: { data: { date: "2026-11-08", rows: [SUNDAY, SHORT] } } });
    attendanceApi.approveSundayCompOff.mockResolvedValue({ data: { data: {} } });
    render(<DailyAttendanceView />);

    await pick("review", "sunday-approve", "emp-4");
    await waitFor(() => expect(attendanceApi.approveSundayCompOff).toHaveBeenCalledWith("rec-4"));

    await userEvent.click(screen.getByTestId("day-tab-not_checked_in"));
    expect(screen.getByTestId("short-leave-emp-5")).toHaveTextContent("Short leave from 14:00 for 2 h: Bank");
  });

  it("hides the button once the comp-off is given", async () => {
    attendanceApi.getAttendanceDay.mockResolvedValue({
      data: { data: { date: "2026-11-08", rows: [{ ...SUNDAY, compOffCredited: true }] } },
    });
    render(<DailyAttendanceView />);

    expect(await screen.findByTestId("day-row-emp-4")).toHaveTextContent("Comp-off given");
    expect(screen.queryByTestId("review-emp-4")).not.toBeInTheDocument();
  });
});
