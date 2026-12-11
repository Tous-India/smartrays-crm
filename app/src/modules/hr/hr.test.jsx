import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { Linking } from "react-native";
import AttendanceOfficeScreen from "../office/screens/AttendanceOfficeScreen";
import MonthSheetScreen from "./screens/MonthSheetScreen";
import UsersScreen from "./screens/UsersScreen";
import UserDetailScreen from "./screens/UserDetailScreen";
import AddUserScreen from "./screens/AddUserScreen";
import MyTeamScreen from "./screens/MyTeamScreen";
import HrLinks, { visibleHrLinks } from "./components/HrLinks";
import {
  approveSunday,
  createUser,
  deactivateUser,
  decideEarly,
  decideLate,
  getAttendanceDay,
  getMonthSheet,
  getMyTeam,
  getUser,
  listUsers,
  markByAdmin,
  reactivateUser,
  resendWelcomeEmail,
  resetDevice,
  reviewSuspicion,
  updateUser,
} from "./api/hrApi";
import { addMonths, countRows, rowMatchesTab } from "./hr.utils";
import { todayKey } from "../live/live.utils";
import useSessionStore from "../../store/sessionStore";
import { clearPermissionsCache } from "../../hooks/useMyPermissions";
import apiClient from "../../api/apiClient";
import { hideFeedback } from "../../feedback/feedback";

jest.mock("./api/hrApi", () => ({
  getAttendanceDay: jest.fn(),
  getMonthSheet: jest.fn(),
  decideLate: jest.fn(),
  decideEarly: jest.fn(),
  reviewSuspicion: jest.fn(),
  markByAdmin: jest.fn(),
  approveSunday: jest.fn(),
  listUsers: jest.fn(),
  getUser: jest.fn(),
  createUser: jest.fn(),
  updateUser: jest.fn(),
  resendWelcomeEmail: jest.fn(),
  resetDevice: jest.fn(),
  deactivateUser: jest.fn(),
  reactivateUser: jest.fn(),
  getMyTeam: jest.fn(),
}));
jest.mock("../../hooks/useUserDirectory", () => () => ({ users: [], nameById: new Map([["m1", "Manoj Manager"]]) }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn() }));

/**
 * Team & HR on the phone (2026-12-11, app parity B5): the admin's day view
 * with its decisions, a person's month, people (list, detail, add), and
 * My team. Every request is mocked; the server's rules are not re-made here.
 */
const navigation = { goBack: jest.fn(), navigate: jest.fn(), replace: jest.fn() };
const ADMIN = { _id: "admin-1", name: "Asha Admin", role: "admin" };
const MANAGER = { _id: "m1", name: "Manoj Manager", role: "manager" };

const ok = (data) => Promise.resolve({ data: { data } });
function refusal(status, message) {
  const error = new Error(message);
  error.response = { status, data: { message } };
  return error;
}

function signedInAs(user, permissions = {}) {
  clearPermissionsCache();
  useSessionStore.getState().setSignedIn(user);
  apiClient.defaults.adapter = async (config) => ({ status: 200, statusText: "200", headers: {}, config, data: { data: { role: user.role, permissions } } });
}

const person = (id, name, extra = {}) => ({ _id: id, name, role: "employee", department: "sales", workType: "field" });

function dayRows() {
  return [
    {
      employee: person("e1", "Deepak Yadav"),
      state: "late",
      suspicious: false,
      record: { _id: "r1", checkIn: { time: "2026-12-11T05:10:00.000Z" }, late: { level: "red", minutesLate: 40, reason: "Traffic" } },
      hours: 6.5,
      stillOpen: true,
      flags: [],
      leave: null,
      shortLeave: { from: "15:00", hours: 1.5, reason: "Bank" },
    },
    {
      employee: person("e2", "Ritu Chauhan"),
      state: "present",
      suspicious: true,
      record: { _id: "r2", checkIn: { time: "2026-12-11T03:30:00.000Z" }, checkOut: { time: "2026-12-11T08:00:00.000Z" }, earlyCheckOut: { hours: 4.5, reason: "" } },
      hours: 4.5,
      flags: [{ code: "mock_location" }],
    },
    { employee: person("e3", "Sunil Kumar"), state: "not_checked_in", suspicious: false, record: null, hours: null, flags: [] },
    {
      employee: person("e4", "Vimla Devi"),
      state: "present",
      suspicious: false,
      record: { _id: "r4", checkIn: { time: "2026-12-11T03:30:00.000Z" } },
      hours: 8,
      flags: [],
      sundayWorked: true,
      compOffCredited: false,
    },
  ];
}

// The machine is shared and the first render compiles a lot: give a slow run room.
jest.setTimeout(30000);

// The green tick keeps a 15 s timer; clear it so Jest can exit.
afterEach(() => hideFeedback());

beforeEach(() => {
  jest.clearAllMocks();
  signedInAs(ADMIN, { attendance: { view_all: true }, users: { view_all: true }, leave: { view_all: true }, payroll: { run: true } });
  getAttendanceDay.mockImplementation(() => ok({ date: todayKey(), counts: {}, rows: dayRows() }));
  jest.spyOn(Linking, "openURL").mockResolvedValue(true);
});

describe("count tabs", () => {
  test("the web's rule: half day counts as present; suspicious sits on top", () => {
    const rows = [{ state: "half_day" }, { state: "late", suspicious: true }, { state: "orange" }];
    expect(rowMatchesTab(rows[0], "present")).toBe(true);
    expect(countRows(rows)).toEqual({ present: 1, late: 1, orange: 1, absent: 0, on_leave: 0, suspicious: 1, not_checked_in: 0 });
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2026-12", 1)).toBe("2027-01");
  });
});

describe("attendance for the day", () => {
  test("counts per tab, filter by tab, the late and short-leave lines, a name opens the month", async () => {
    const screen = await render(<AttendanceOfficeScreen navigation={navigation} />);

    await waitFor(() => expect(screen.getByTestId("day-row-e1")).toBeTruthy());
    expect(getAttendanceDay).toHaveBeenCalledWith(todayKey());
    expect(screen.getByLabelText("Everyone: 4")).toBeTruthy();
    expect(screen.getByLabelText("Late: 1")).toBeTruthy();
    expect(screen.getByLabelText("Present: 2")).toBeTruthy();
    expect(screen.getByLabelText("Suspicious: 1")).toBeTruthy();
    expect(screen.getByLabelText("Not checked in: 1")).toBeTruthy();
    expect(screen.getByTestId("day-row-late-e1").props.children).toEqual(expect.arrayContaining(["Late 40 min:", "Traffic"]));
    expect(screen.getByTestId("short-leave-e1")).toBeTruthy();
    expect(screen.getByText(/Short leave from 15:00 for 1.5 h/)).toBeTruthy();
    expect(screen.getByText("Fake GPS")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("attendance-count-suspicious"));
    expect(screen.queryByTestId("day-row-e1")).toBeNull();
    expect(screen.getByTestId("day-row-e2")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("day-row-open-e2"));
    expect(navigation.navigate).toHaveBeenCalledWith("MonthSheet", { employeeId: "e2", name: "Ritu Chauhan", month: todayKey().slice(0, 7) });
  });

  test("admin: Confirm late asks first, then saves and reloads", async () => {
    decideLate.mockReturnValue(ok({}));
    const screen = await render(<AttendanceOfficeScreen navigation={navigation} />);
    await waitFor(() => expect(screen.getByTestId("late-confirm-e1")).toBeTruthy());

    await fireEvent.press(screen.getByTestId("late-confirm-e1"));
    expect(decideLate).not.toHaveBeenCalled();
    expect(screen.getByText("It counts toward the month's late deduction.")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("attendance-confirm-yes"));

    await waitFor(() => expect(decideLate).toHaveBeenCalledWith("r1", "confirmed"));
    await waitFor(() => expect(getAttendanceDay).toHaveBeenCalledTimes(2));
  });

  test("admin: Ignore late, Half day, Genuine and comp-off send the web's decisions", async () => {
    decideLate.mockReturnValue(ok({}));
    decideEarly.mockReturnValue(ok({}));
    reviewSuspicion.mockReturnValue(ok({}));
    approveSunday.mockReturnValue(ok({}));
    const screen = await render(<AttendanceOfficeScreen navigation={navigation} />);
    await waitFor(() => expect(screen.getByTestId("late-ignore-e1")).toBeTruthy());

    for (const [button, check] of [
      ["late-ignore-e1", () => expect(decideLate).toHaveBeenCalledWith("r1", "ignored")],
      ["early-half-e2", () => expect(decideEarly).toHaveBeenCalledWith("r2", "half_day")],
      ["suspicion-genuine-e2", () => expect(reviewSuspicion).toHaveBeenCalledWith("r2", "genuine", "")],
      ["sunday-approve-e4", () => expect(approveSunday).toHaveBeenCalledWith("r4")],
    ]) {
      await fireEvent.press(screen.getByTestId(button));
      await fireEvent.press(screen.getByTestId("attendance-confirm-yes"));
      await waitFor(check);
    }
  });

  test("admin: a refusal stays in the sheet in the server's words", async () => {
    approveSunday.mockRejectedValue(refusal(409, "This Sunday already gave a comp-off."));
    const screen = await render(<AttendanceOfficeScreen navigation={navigation} />);
    await waitFor(() => expect(screen.getByTestId("sunday-approve-e4")).toBeTruthy());

    await fireEvent.press(screen.getByTestId("sunday-approve-e4"));
    await fireEvent.press(screen.getByTestId("attendance-confirm-yes"));

    await waitFor(() => expect(screen.getByTestId("attendance-confirm-error").props.children).toBeTruthy());
    expect(screen.getByText("This Sunday already gave a comp-off.")).toBeTruthy();
  });

  test("admin: Mark needs a note, then sends the day, the status and the note", async () => {
    markByAdmin.mockReturnValue(ok({}));
    const screen = await render(<AttendanceOfficeScreen navigation={navigation} />);
    await waitFor(() => expect(screen.getByTestId("mark-e3")).toBeTruthy());

    await fireEvent.press(screen.getByTestId("mark-e3"));
    await fireEvent.press(screen.getByTestId("mark-sheet-choice-absent"));
    await fireEvent.press(screen.getByTestId("mark-sheet-save"));
    expect(screen.getByText("Please write a note.")).toBeTruthy();
    expect(markByAdmin).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId("mark-sheet-note"), "  Phoned in sick ");
    await fireEvent.press(screen.getByTestId("mark-sheet-save"));
    await waitFor(() => expect(markByAdmin).toHaveBeenCalledWith({ employeeId: "e3", date: todayKey(), status: "absent", note: "Phoned in sick" }));
  });

  test("admin: Fake needs words and sends them", async () => {
    reviewSuspicion.mockReturnValue(ok({}));
    const screen = await render(<AttendanceOfficeScreen navigation={navigation} />);
    await waitFor(() => expect(screen.getByTestId("suspicion-fake-e2")).toBeTruthy());

    await fireEvent.press(screen.getByTestId("suspicion-fake-e2"));
    await fireEvent.changeText(screen.getByTestId("fake-sheet-note"), "GPS app on the phone");
    await fireEvent.press(screen.getByTestId("fake-sheet-save"));
    await waitFor(() => expect(reviewSuspicion).toHaveBeenCalledWith("r2", "fake", "GPS app on the phone"));
  });

  test("manager: the same day, read only — no decision buttons", async () => {
    signedInAs(MANAGER, { attendance: { view_team: true } });
    const screen = await render(<AttendanceOfficeScreen navigation={navigation} />);
    await waitFor(() => expect(screen.getByTestId("day-row-e1")).toBeTruthy());

    expect(screen.getByText("Your team")).toBeTruthy();
    expect(screen.queryByTestId("late-confirm-e1")).toBeNull();
    expect(screen.queryByTestId("mark-e3")).toBeNull();
    expect(screen.queryByTestId("sunday-approve-e4")).toBeNull();
  });

  test("Open in CRM opens the web's attendance page", async () => {
    const screen = await render(<AttendanceOfficeScreen navigation={navigation} />);
    await waitFor(() => expect(screen.getByTestId("day-row-e1")).toBeTruthy());
    await fireEvent.press(screen.getByTestId("attendance-open-crm"));
    expect(Linking.openURL).toHaveBeenCalledWith("https://web.test/attendance");
  });
});

describe("a person's month", () => {
  test("totals, lates, one line per past day; Previous asks for the month before", async () => {
    getMonthSheet.mockImplementation(() =>
      ok({
        employee: { _id: "e1", name: "Deepak Yadav", department: "sales", workType: "field" },
        month: "2026-11",
        days: [
          { day: 1, weekday: 0, state: "present", checkIn: "2026-11-01T03:30:00.000Z", checkOut: null, lateReason: "", markedByAdmin: false, flagCount: 0 },
          { day: 2, weekday: 1, state: "late", checkIn: "2026-11-02T05:00:00.000Z", lateReason: "Bus late", markedByAdmin: false, flagCount: 2 },
          { day: 3, weekday: 2, state: "absent", markedByAdmin: true, note: "Did not come", flagCount: 0 },
          { day: 30, weekday: 1, state: "future" },
        ],
        summary: { present: 1, late: 1, absent: 1, future: 1 },
        confirmedLates: 1,
        lateDeductionDays: 0,
      })
    );
    const screen = await render(<MonthSheetScreen navigation={navigation} route={{ params: { employeeId: "e1", name: "Deepak Yadav", month: "2026-11" } }} />);

    await waitFor(() => expect(screen.getByTestId("month-sheet-day-2")).toBeTruthy());
    expect(getMonthSheet).toHaveBeenCalledWith("e1", "2026-11");
    expect(screen.queryByTestId("month-sheet-day-30")).toBeNull();
    expect(screen.getByTestId("month-sheet-count-absent")).toBeTruthy();
    expect(screen.getByText("Late reason: Bus late")).toBeTruthy();
    expect(screen.getByText("2 warning(s)")).toBeTruthy();
    expect(screen.getByText(/Did not come/)).toBeTruthy();
    expect(screen.getByText("Confirmed lates: 1 · deduction 0 day(s)")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("month-sheet-prev"));
    await waitFor(() => expect(getMonthSheet).toHaveBeenCalledWith("e1", "2026-10"));
  });
});

describe("people", () => {
  const LIST = [
    { _id: "e1", name: "Deepak Yadav", email: "deepak@x.in", phone: "98100", role: "employee", department: "sales", workType: "field", isActive: true },
    { _id: "e2", name: "Ritu Chauhan", email: "ritu@x.in", role: "manager", department: "service", workType: "office", isActive: true },
    { _id: "c1", name: "A Customer", role: "customer", isActive: true },
  ];

  test("admin: the list with search, Active / Inactive, Add person; a row opens the person", async () => {
    listUsers.mockImplementation(() => ok(LIST));
    const screen = await render(<UsersScreen navigation={navigation} />);

    await waitFor(() => expect(screen.getByTestId("users-row-e1")).toBeTruthy());
    expect(listUsers).toHaveBeenCalledWith({ isActive: "true" });
    expect(screen.queryByTestId("users-row-c1")).toBeNull();

    await fireEvent.changeText(screen.getByTestId("users-search"), "98100");
    expect(screen.queryByTestId("users-row-e2")).toBeNull();
    expect(screen.getByTestId("users-row-e1")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("users-row-e1"));
    expect(navigation.navigate).toHaveBeenCalledWith("UserDetail", { userId: "e1", name: "Deepak Yadav" });

    await fireEvent.press(screen.getByTestId("users-add"));
    expect(navigation.navigate).toHaveBeenCalledWith("AddUser");

    await fireEvent.press(screen.getByTestId("users-active-false"));
    await waitFor(() => expect(listUsers).toHaveBeenCalledWith({ isActive: "false" }));

    await fireEvent.press(screen.getByTestId("users-teams-crm"));
    expect(Linking.openURL).toHaveBeenCalledWith("https://web.test/settings/teams");
  });

  test("manager: their team, read only — no Add person", async () => {
    signedInAs(MANAGER, { users: { view_team: true } });
    listUsers.mockImplementation(() => ok([LIST[0]]));
    const screen = await render(<UsersScreen navigation={navigation} />);

    await waitFor(() => expect(screen.getByTestId("users-row-e1")).toBeTruthy());
    expect(screen.getByText("Your team")).toBeTruthy();
    expect(screen.queryByTestId("users-add")).toBeNull();
    expect(screen.queryByTestId("users-teams-crm")).toBeNull();
  });
});

describe("one person", () => {
  const DEEPAK = { _id: "e1", name: "Deepak Yadav", email: "deepak@x.in", phone: "98100", role: "employee", department: "sales", workType: "field", isActive: true, managerId: "m1", boundDeviceId: "dev-1", boundDeviceAt: "2026-12-01T00:00:00.000Z" };
  const route = { params: { userId: "e1", name: "Deepak Yadav" } };

  test("details for everyone who may see them; the month opens", async () => {
    getUser.mockImplementation(() => ok(DEEPAK));
    const screen = await render(<UserDetailScreen navigation={navigation} route={route} />);

    await waitFor(() => expect(screen.getByText("deepak@x.in")).toBeTruthy());
    expect(screen.getByText("Manoj Manager")).toBeTruthy();
    expect(screen.getByText(/Registered since/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId("user-detail-month"));
    expect(navigation.navigate).toHaveBeenCalledWith("MonthSheet", { employeeId: "e1", name: "Deepak Yadav" });
  });

  test("admin: change department and work type", async () => {
    getUser.mockImplementation(() => ok(DEEPAK));
    updateUser.mockReturnValue(ok({}));
    const screen = await render(<UserDetailScreen navigation={navigation} route={route} />);
    await waitFor(() => expect(screen.getByTestId("user-detail-edit-work")).toBeTruthy());

    await fireEvent.press(screen.getByTestId("user-detail-edit-work"));
    await fireEvent.press(screen.getByTestId("user-work-department-service"));
    await fireEvent.press(screen.getByTestId("user-work-type-office"));
    await fireEvent.press(screen.getByTestId("user-work-save"));

    await waitFor(() => expect(updateUser).toHaveBeenCalledWith("e1", { department: "service", workType: "office" }));
  });

  test("admin: welcome email, reset phone and deactivate each ask first", async () => {
    getUser.mockImplementation(() => ok(DEEPAK));
    resendWelcomeEmail.mockReturnValue(ok({ sent: true }));
    resetDevice.mockReturnValue(ok({}));
    deactivateUser.mockReturnValue(ok({}));
    const screen = await render(<UserDetailScreen navigation={navigation} route={route} />);
    await waitFor(() => expect(screen.getByTestId("user-detail-welcome")).toBeTruthy());

    await fireEvent.press(screen.getByTestId("user-detail-welcome"));
    expect(resendWelcomeEmail).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("user-action-confirm-yes"));
    await waitFor(() => expect(resendWelcomeEmail).toHaveBeenCalledWith("e1"));

    await fireEvent.press(screen.getByTestId("user-detail-reset-device"));
    await fireEvent.press(screen.getByTestId("user-action-confirm-yes"));
    await waitFor(() => expect(resetDevice).toHaveBeenCalledWith("e1"));

    await fireEvent.press(screen.getByTestId("user-detail-deactivate"));
    await fireEvent.press(screen.getByTestId("user-action-confirm-yes"));
    await waitFor(() => expect(deactivateUser).toHaveBeenCalledWith("e1"));
  });

  test("admin: an email that could not go, and a deactivation the server refuses, are said in the sheet", async () => {
    getUser.mockImplementation(() => ok(DEEPAK));
    resendWelcomeEmail.mockReturnValue(ok({ sent: false }));
    deactivateUser.mockRejectedValue(refusal(400, "Cannot deactivate: this person owns 3 active lead(s) needing a new owner. Provide reassignment info to continue."));
    const screen = await render(<UserDetailScreen navigation={navigation} route={route} />);
    await waitFor(() => expect(screen.getByTestId("user-detail-welcome")).toBeTruthy());

    await fireEvent.press(screen.getByTestId("user-detail-welcome"));
    await fireEvent.press(screen.getByTestId("user-action-confirm-yes"));
    await waitFor(() => expect(screen.getByText("The email could not be sent. Please try again later.")).toBeTruthy());
    await fireEvent.press(screen.getByTestId("user-action-confirm-cancel"));

    await fireEvent.press(screen.getByTestId("user-detail-deactivate"));
    await fireEvent.press(screen.getByTestId("user-action-confirm-yes"));
    await waitFor(() => expect(screen.getByText(/Cannot deactivate/)).toBeTruthy());
    expect(screen.getByText("To hand over their team or leads first, use Open in CRM.")).toBeTruthy();
  });

  test("admin: an inactive person can be reactivated; Open in CRM goes to their web page", async () => {
    getUser.mockImplementation(() => ok({ ...DEEPAK, isActive: false }));
    reactivateUser.mockReturnValue(ok({}));
    const screen = await render(<UserDetailScreen navigation={navigation} route={route} />);
    await waitFor(() => expect(screen.getByTestId("user-detail-reactivate")).toBeTruthy());
    expect(screen.queryByTestId("user-detail-welcome")).toBeNull();

    await fireEvent.press(screen.getByTestId("user-detail-reactivate"));
    await fireEvent.press(screen.getByTestId("user-action-confirm-yes"));
    await waitFor(() => expect(reactivateUser).toHaveBeenCalledWith("e1"));

    await fireEvent.press(screen.getByTestId("user-detail-open-crm"));
    expect(Linking.openURL).toHaveBeenCalledWith("https://web.test/settings/users/e1");
  });

  test("manager: details only — no admin buttons", async () => {
    signedInAs(MANAGER, { users: { view_team: true }, attendance: { view_team: true } });
    getUser.mockImplementation(() => ok(DEEPAK));
    const screen = await render(<UserDetailScreen navigation={navigation} route={route} />);
    await waitFor(() => expect(screen.getByText("deepak@x.in")).toBeTruthy());

    expect(screen.getByTestId("user-detail-month")).toBeTruthy();
    expect(screen.queryByTestId("user-detail-edit-work")).toBeNull();
    expect(screen.queryByTestId("user-detail-reset-device")).toBeNull();
    expect(screen.queryByTestId("user-detail-deactivate")).toBeNull();
  });
});

describe("add a person", () => {
  test("checks the fields, then sends POST /auth/register's body and opens the new person", async () => {
    createUser.mockReturnValue(ok({ _id: "new-1", name: "Kavita Singh", welcomeEmail: { sent: true } }));
    const screen = await render(<AddUserScreen navigation={navigation} />);

    await fireEvent.press(screen.getByTestId("add-user-save"));
    expect(screen.getByText("Write the name.")).toBeTruthy();
    expect(screen.getByText("Write a correct email.")).toBeTruthy();
    expect(screen.getByText("At least 8 letters or numbers.")).toBeTruthy();
    expect(createUser).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId("add-user-name"), " Kavita Singh ");
    await fireEvent.changeText(screen.getByTestId("add-user-email"), "Kavita@Example.com");
    await fireEvent.changeText(screen.getByTestId("add-user-password"), "secret123");
    await fireEvent.press(screen.getByTestId("add-user-role-manager"));
    await fireEvent.press(screen.getByTestId("add-user-department-service"));
    await fireEvent.press(screen.getByTestId("add-user-work-type-office"));
    await fireEvent.press(screen.getByTestId("add-user-save"));

    await waitFor(() =>
      expect(createUser).toHaveBeenCalledWith({ name: "Kavita Singh", email: "kavita@example.com", password: "secret123", role: "manager", department: "service", workType: "office" })
    );
    expect(navigation.replace).toHaveBeenCalledWith("UserDetail", { userId: "new-1", name: "Kavita Singh" });
  });

  test("a refusal is shown in the server's words", async () => {
    createUser.mockRejectedValue(refusal(409, "A user with this email already exists"));
    const screen = await render(<AddUserScreen navigation={navigation} />);
    await fireEvent.changeText(screen.getByTestId("add-user-name"), "Kavita");
    await fireEvent.changeText(screen.getByTestId("add-user-email"), "k@x.in");
    await fireEvent.changeText(screen.getByTestId("add-user-password"), "secret123");
    await fireEvent.press(screen.getByTestId("add-user-save"));

    await waitFor(() => expect(screen.getByText("A user with this email already exists")).toBeTruthy());
    expect(createUser.mock.calls[0][0]).toEqual({ name: "Kavita", email: "k@x.in", password: "secret123", role: "employee", workType: "field" });
    expect(navigation.replace).not.toHaveBeenCalled();
  });
});

describe("my team", () => {
  test("the head first, then the members; a shared phone is one tap to call", async () => {
    getMyTeam.mockImplementation(() =>
      ok({ name: "Service North", head: { _id: "m1", name: "Manoj Manager", phone: "98111" }, members: [{ _id: "e1", name: "Deepak Yadav" }, { _id: "m1", name: "Manoj Manager" }] })
    );
    const screen = await render(<MyTeamScreen navigation={navigation} />);

    await waitFor(() => expect(screen.getByTestId("my-team-person-m1")).toBeTruthy());
    expect(screen.getByText("Service North")).toBeTruthy();
    expect(screen.getAllByTestId(/^my-team-person-/).map((row) => row.props.testID)).toEqual(["my-team-person-m1", "my-team-person-e1"]);
    await fireEvent.press(screen.getByTestId("my-team-call-m1"));
    expect(Linking.openURL).toHaveBeenCalledWith("tel:98111");
  });

  test("not in a team yet", async () => {
    getMyTeam.mockImplementation(() => ok(null));
    const screen = await render(<MyTeamScreen navigation={navigation} />);
    await waitFor(() => expect(screen.getByText("You are not in a team yet.")).toBeTruthy());
  });
});

describe("Team & HR links on the Team tab", () => {
  test("only what the permissions allow; a tap opens the screen", async () => {
    expect(visibleHrLinks({ attendance: { view_team: true }, leave: { view_team: true } }).map((link) => link.key)).toEqual(["attendance", "leave"]);
    expect(visibleHrLinks({ attendance: { view_all: true }, users: { view_all: true }, leave: { view_all: true }, payroll: { run: true } }).map((link) => link.key)).toEqual([
      "attendance",
      "people",
      "leave",
      "payroll",
    ]);

    const onOpen = jest.fn();
    const screen = await render(<HrLinks permissions={{ users: { view_team: true } }} onOpen={onOpen} />);
    await fireEvent.press(screen.getByTestId("hr-link-people"));
    expect(onOpen).toHaveBeenCalledWith("Users");
    expect(screen.queryByTestId("hr-link-payroll")).toBeNull();
  });
});
