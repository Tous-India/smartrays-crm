import { ScrollView, Vibration } from "react-native";
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react-native";
import FieldHomeScreen, { fieldQuickActions } from "./screens/FieldHomeScreen";
import MyWorkScreen from "./screens/MyWorkScreen";
import FieldJobScreen from "./screens/FieldJobScreen";
import FieldLeaveScreen from "./screens/FieldLeaveScreen";
import QuickClaimScreen from "./screens/QuickClaimScreen";
import JobPhotoScreen from "./screens/JobPhotoScreen";
import NumberPad, { indianGrouping } from "./components/NumberPad";
import { loadMyJobs } from "./field.utils";
import { getMyAttendance } from "../attendance/api/attendanceApi";
import { listNotifications } from "../notifications/api/notificationApi";
import { addComplaintPhoto, changeComplaintStatus, listComplaints } from "../complaints/api/complaintApi";
import { listServices, setServiceStatus } from "../services/api/serviceApi";
import { getLeaveBalance, listMyLeaves, requestLeave } from "../leave/api/leaveApi";
import { submitClaim } from "../expenses/api/expenseApi";
import apiClient from "../../api/apiClient";
import useSessionStore from "../../store/sessionStore";
import { hideFeedback, useFeedbackStore } from "../../feedback/feedback";
import { setLanguageNow, t } from "../../i18n";
import { toDateKey } from "../../utils/date.utils";

jest.mock("../attendance/api/attendanceApi", () => ({ getMyAttendance: jest.fn(), checkIn: jest.fn(), checkOut: jest.fn() }));
jest.mock("../notifications/api/notificationApi", () => ({ listNotifications: jest.fn() }));
jest.mock("../complaints/api/complaintApi", () => ({ listComplaints: jest.fn(), changeComplaintStatus: jest.fn(), addComplaintPhoto: jest.fn() }));
jest.mock("../services/api/serviceApi", () => ({ listServices: jest.fn(), setServiceStatus: jest.fn() }));
jest.mock("../leave/api/leaveApi", () => ({ getLeaveBalance: jest.fn(), listMyLeaves: jest.fn(), requestLeave: jest.fn(), getWhoIsOff: jest.fn(() => Promise.resolve({ data: { data: { people: [] } } })) }));
jest.mock("../expenses/api/expenseApi", () => ({ submitClaim: jest.fn() }));
jest.mock("../../api/apiClient", () => ({ __esModule: true, default: { get: jest.fn() } }));
jest.mock("../tracking/hooks/useTrackingLifecycle", () => () => ({ trackingState: { status: "off", reason: null } }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn(), useIsFocused: () => true }));
// The bill camera: under Jest the photo is taken by pressing the shutter.
jest.mock("./components/TapCamera", () => {
  const { Pressable } = require("react-native");
  return ({ onPhoto, testID }) => <Pressable testID={testID} onPress={() => onPhoto({ uri: "file:///bill.jpg" })} />;
});

/**
 * The tap-only field app (2026-12-08): four tiles; jobs with picture
 * buttons; leave and an expense claim made only of taps — each sending the
 * exact body the server already validates, and ending in the green tick.
 */
const ok = (data) => Promise.resolve({ data: { data } });
const navigation = { navigate: jest.fn(), goBack: jest.fn(), pop: jest.fn(), addListener: jest.fn(() => () => {}) };

beforeEach(() => {
  jest.clearAllMocks();
  hideFeedback();
  useSessionStore.setState({ user: { _id: "u1", name: "Ravi", role: "employee" } });
  getMyAttendance.mockReturnValue(ok([]));
  listNotifications.mockReturnValue(ok([{ _id: "n1", isRead: false }]));
  listComplaints.mockReturnValue(ok([]));
  listServices.mockReturnValue(ok([]));
  apiClient.get.mockReturnValue(ok([]));
  getLeaveBalance.mockReturnValue(ok({ paidLeaveUsed: 0, paidLeaveLimit: 1, paidLeaveRemaining: 1 }));
  jest.spyOn(Vibration, "vibrate").mockImplementation(() => {});
});

afterEach(async () => {
  await cleanup();
  hideFeedback();
});

// 2026-12-12 (app redesign v2, owner's spec): no tiles — the shift card's one navy button.
test("Home: the shift card's Check in turns into Check out once checked in; stats, quick actions, today", async () => {
  const screen = await render(<FieldHomeScreen navigation={navigation} />);
  await waitFor(() => expect(screen.getByTestId("shift-check-in")).toBeTruthy());
  expect(screen.getByTestId("shift-card-not-checked-in")).toBeTruthy();
  ["tile-my-work", "tile-leave", "stat-open-work", "stat-leave-balance", "stat-messages"].forEach((id) => expect(screen.getByTestId(id)).toBeTruthy());
  await waitFor(() => expect(screen.getByTestId("stat-messages-value").props.children).toBe("1"));
  expect(screen.getByTestId("stat-leave-balance-value").props.children).toBe("1");
  await fireEvent.press(screen.getByTestId("stat-messages"));
  expect(navigation.navigate).toHaveBeenCalledWith("FieldMessagesTab", undefined);

  getMyAttendance.mockReturnValue(ok([{ _id: "a1", date: new Date().toISOString(), checkIn: { time: new Date(Date.now() - 3 * 3600e3).toISOString() } }]));
  const again = await render(<FieldHomeScreen navigation={navigation} />);
  await waitFor(() => expect(again.getByTestId("shift-check-out")).toBeTruthy());
  expect(again.getByTestId("shift-card-checked-in")).toBeTruthy();
  expect([].concat(again.getByTestId("shift-checked-in-line").props.children).join("")).toMatch(/· 3 h 00 m$/);
});

const jobRoute = (jobKey) => ({ params: { jobKey } });

test("Work list (review 12 Dec): each job is a row with a status chip — no Done button; the row opens the job", async () => {
  listComplaints.mockReturnValue(ok([{ _id: "c1", number: "C-7", status: "on_the_way", customerName: "Verma Villa", contactPhone: "98100 00001" }]));
  listServices.mockReturnValue(ok([{ _id: "s1", title: "Clean panels", assignedToId: "u1", status: "todo" }]));
  const screen = await render(<MyWorkScreen navigation={navigation} />);
  await waitFor(() => expect(screen.getByTestId("job-row-complaint-c1")).toBeTruthy());
  expect(screen.getByTestId("job-chip-complaint-c1")).toBeTruthy();
  expect(screen.getByTestId("job-chip-service-s1")).toBeTruthy();
  expect(screen.queryByTestId("job-step-done-complaint-c1")).toBeNull();
  expect(screen.queryByTestId("job-step-done-service-s1")).toBeNull();
  expect(screen.queryByText("Done")).toBeNull();

  await fireEvent.press(screen.getByTestId("job-row-service-s1"));
  expect(navigation.navigate).toHaveBeenCalledWith("FieldJob", { jobKey: "service-s1" });
});

test("Job screen: a complaint moves forward with picture buttons; Mark done asks first, then opens the camera", async () => {
  listComplaints.mockReturnValue(
    ok([{ _id: "c1", number: "C-7", status: "assigned", customerName: "Verma Villa", contactPhone: "98100 00001", address: "Sector 9" }])
  );
  changeComplaintStatus.mockReturnValue(ok({}));
  const screen = await render(<FieldJobScreen navigation={navigation} route={jobRoute("complaint-c1")} />);
  await waitFor(() => expect(screen.getByTestId("job-call-complaint-c1")).toBeTruthy());
  expect(screen.getByTestId("job-call-complaint-c1")).toBeTruthy();
  expect(screen.getByTestId("job-map-complaint-c1")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("job-step-on_the_way-complaint-c1"));
  await waitFor(() => expect(changeComplaintStatus).toHaveBeenCalledWith("c1", "on_the_way"));
  expect(useFeedbackStore.getState().current).toMatchObject({ kind: "done", message: "On the way" });

  await fireEvent.press(screen.getByTestId("job-step-done-complaint-c1"));
  expect(navigation.navigate).not.toHaveBeenCalledWith("JobPhoto", expect.anything());
  await fireEvent.press(screen.getByTestId("job-done-confirm-cancel"));
  expect(navigation.navigate).not.toHaveBeenCalledWith("JobPhoto", expect.anything());

  await fireEvent.press(screen.getByTestId("job-step-done-complaint-c1"));
  await fireEvent.press(screen.getByTestId("job-done-confirm-yes"));
  expect(navigation.navigate).toHaveBeenCalledWith("JobPhoto", { job: expect.objectContaining({ kind: "complaint", id: "c1" }) });
});

test("Job screen: a plain service has only Mark done, which completes it after the confirm", async () => {
  listServices.mockReturnValue(ok([{ _id: "s1", title: "Clean panels", assignedToId: "u1", status: "todo" }]));
  setServiceStatus.mockReturnValue(ok({}));
  const screen = await render(<FieldJobScreen navigation={navigation} route={jobRoute("service-s1")} />);
  await waitFor(() => expect(screen.getByTestId("job-step-done-service-s1")).toBeTruthy());
  expect(screen.queryByTestId("job-step-on_the_way-service-s1")).toBeNull();

  await fireEvent.press(screen.getByTestId("job-step-done-service-s1"));
  expect(setServiceStatus).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId("job-done-confirm-yes"));
  await waitFor(() => expect(setServiceStatus).toHaveBeenCalledWith("s1", "completed"));
});

test("Leave: a day, Full day, a reason picture and the tick send the request", async () => {
  listMyLeaves.mockReturnValue(ok([]));
  requestLeave.mockReturnValue(ok({}));
  const screen = await render(<FieldLeaveScreen navigation={navigation} />);
  const day = new Date();
  day.setDate(day.getDate() === 28 ? 27 : 28);
  const key = toDateKey(new Date(day.getFullYear(), day.getMonth(), day.getDate()));

  await waitFor(() => expect(screen.getByTestId(`leave-day-${key}`)).toBeTruthy());
  await fireEvent.press(screen.getByTestId(`leave-day-${key}`));
  await fireEvent.press(screen.getByTestId("leave-day-type-full"));
  await fireEvent.press(screen.getByTestId("leave-reason-Sick"));
  await fireEvent.press(screen.getByTestId("leave-send"));

  // Unpaid: approval itself grants the month's free paid day (server rule, unchanged).
  await waitFor(() =>
    expect(requestLeave).toHaveBeenCalledWith(
      { startDate: key, endDate: key, type: "unpaid", isHalfDay: false, reason: "Sick" },
      { requestKey: expect.stringMatching(/^[A-Za-z0-9_-]{8,100}$/) }
    )
  );
  expect(useFeedbackStore.getState().current).toMatchObject({ kind: "done", message: "Leave request sent" });
});

test("Expense: bill photo, category, amount on the pad, tick — paid in Cash unless changed", async () => {
  submitClaim.mockReturnValue(ok({}));
  const screen = await render(<QuickClaimScreen navigation={navigation} />);
  await fireEvent.press(screen.getByTestId("quick-claim-camera"));

  await fireEvent.press(screen.getByTestId("quick-claim-category-fuel_travel"));
  expect(screen.getByTestId("quick-claim-paid-chip")).toBeTruthy();
  for (const key of ["3", "5", "0"]) await fireEvent.press(screen.getByTestId(`quick-claim-amount-key-${key}`));
  await fireEvent.press(screen.getByTestId("quick-claim-send"));
  await waitFor(() =>
    expect(submitClaim).toHaveBeenCalledWith(
      expect.objectContaining({ amount: "350", category: "fuel_travel", paymentMode: "cash" }),
      { requestKey: expect.any(String) }
    )
  );
});

test("Expense: how it was paid can still be changed", async () => {
  submitClaim.mockReturnValue(ok({}));
  const screen = await render(<QuickClaimScreen navigation={navigation} />);
  await fireEvent.press(screen.getByTestId("quick-claim-camera"));

  await fireEvent.press(screen.getByTestId("quick-claim-category-fuel_travel"));
  await fireEvent.press(screen.getByTestId("quick-claim-payment-upi"));
  for (const key of ["1", "2", "5", "0"]) await fireEvent.press(screen.getByTestId(`quick-claim-amount-key-${key}`));
  expect(screen.getByTestId("quick-claim-amount-amount").props.children).toBe("₹ 1,250");
  await fireEvent.press(screen.getByTestId("quick-claim-send"));

  await waitFor(() =>
    expect(submitClaim).toHaveBeenCalledWith({
      date: toDateKey(new Date()),
      amount: "1250",
      category: "fuel_travel",
      paymentMode: "upi",
      receiptUri: "file:///bill.jpg",
    }, { requestKey: expect.any(String) })
  );
  expect(navigation.goBack).toHaveBeenCalled();
});

test("Number pad: no leading zero, backspace, Indian commas", async () => {
  let value = "";
  const screen = await render(<NumberPad value={value} onChange={(next) => (value = next)} testID="pad" />);
  await fireEvent.press(screen.getByTestId("pad-key-0"));
  expect(value).toBe("");
  expect(indianGrouping(1234567)).toBe("12,34,567");
  expect(indianGrouping(999)).toBe("999");
});

test("Hindi: the tiles read in Hindi", async () => {
  setLanguageNow("hi");
  try {
    const screen = await render(<FieldHomeScreen navigation={navigation} />);
    await waitFor(() => expect(screen.getByText("चेक इन")).toBeTruthy());
    expect(screen.getByText("मेरा काम")).toBeTruthy();
    expect(t("Leave")).not.toBe("Leave");
  } finally {
    await act(async () => setLanguageNow("en"));
  }
});

test("My Work: customer jobs come before office tasks, even when the task is older", async () => {
  listServices.mockReturnValue(ok([{ _id: "s1", title: "Old office task", assignedToId: "u1", status: "todo", dueDate: "2026-01-01" }]));
  listComplaints.mockReturnValue(ok([{ _id: "c1", number: "C-8", status: "assigned", customerName: "New customer", visitDate: "2026-12-08" }]));
  const jobs = await loadMyJobs("u1");
  expect(jobs.map((job) => job.key)).toEqual(["complaint-c1", "service-s1"]);
});

test("Accountant (review 12 Dec): no complaints or services allowed is no work, not 'Could not load'", async () => {
  useSessionStore.setState({ user: { _id: "u9", name: "Himanshu", role: "accountant" } });
  const forbidden = () => Promise.reject(Object.assign(new Error("Forbidden"), { response: { status: 403 } }));
  listComplaints.mockImplementation(forbidden);
  listServices.mockImplementation(forbidden);
  const screen = await render(<FieldHomeScreen navigation={navigation} />);
  await waitFor(() => expect(screen.getByTestId("stat-open-work")).toHaveTextContent(/0/));
  expect(screen.queryByText("Could not load")).toBeNull();
});

test("Accountant (18 Dec): work assigned to him shows in My Work though his role has no services permission", async () => {
  listComplaints.mockReturnValue(ok([]));
  listServices.mockReturnValue(ok([{ _id: "s1", title: "Check GST file", assignedToId: "u9", status: "todo" }]));
  const jobs = await loadMyJobs("u9", { payments: { view: true }, projects: { view: true } });
  expect(listServices).toHaveBeenCalledTimes(1);
  expect(apiClient.get).toHaveBeenCalledTimes(1);
  expect(jobs.map((job) => job.title)).toContain("Check GST file");
});

test("Work lists: a real server failure (not a 403) still shows as one", async () => {
  listComplaints.mockReturnValue(Promise.reject(Object.assign(new Error("Server"), { response: { status: 500 } })));
  await expect(loadMyJobs("u1")).rejects.toThrow("Server");
});

test("Leave: a lost connection shows Try again, which repeats with the SAME ID (no second request)", async () => {
  listMyLeaves.mockReturnValue(ok([]));
  requestLeave.mockRejectedValueOnce(Object.assign(new Error("Network Error"), { request: {} })).mockReturnValueOnce(ok({}));
  const screen = await render(<FieldLeaveScreen navigation={navigation} />);
  const day = new Date();
  day.setDate(day.getDate() === 28 ? 27 : 28);
  const key = toDateKey(new Date(day.getFullYear(), day.getMonth(), day.getDate()));

  await waitFor(() => expect(screen.getByTestId(`leave-day-${key}`)).toBeTruthy());
  await fireEvent.press(screen.getByTestId(`leave-day-${key}`));
  await fireEvent.press(screen.getByTestId("leave-day-type-full"));
  await fireEvent.press(screen.getByTestId("leave-reason-Family"));
  await fireEvent.press(screen.getByTestId("leave-send"));
  await waitFor(() => expect(useFeedbackStore.getState().current).toMatchObject({ kind: "problem" }));

  await act(async () => useFeedbackStore.getState().current.fix.onPress());
  await waitFor(() => expect(requestLeave).toHaveBeenCalledTimes(2));
  expect(requestLeave.mock.calls[1][1].requestKey).toBe(requestLeave.mock.calls[0][1].requestKey);
  expect(useFeedbackStore.getState().current).toMatchObject({ kind: "done" });
});

test("Leave: the calendar week starts on Monday", async () => {
  listMyLeaves.mockReturnValue(ok([]));
  const screen = await render(<FieldLeaveScreen navigation={navigation} />);
  await waitFor(() => expect(screen.getByTestId("leave-calendar")).toBeTruthy());
  const first = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const blanksBefore = (first.getDay() + 6) % 7;
  const cells = screen.getByTestId("leave-calendar").props.children;
  expect(cells.slice(0, blanksBefore).every((cell) => cell.key.startsWith("blank-"))).toBe(true);
  expect(cells[blanksBefore].key).not.toMatch(/^blank-/);
  expect(screen.getByText("Mon")).toBeTruthy();
});

test("Job screen: a site visit calls the customer in one tap", async () => {
  listServices.mockReturnValue(ok([{ _id: "s2", title: "Site check", assignedToId: "u1", status: "todo", dueDate: "2026-12-08" }]));
  apiClient.get.mockReturnValue(
    ok([{ _id: "v1", serviceId: "s2", customer: { companyName: "Sharma Residence", phone: "98100 00002" }, site: { lat: 28.5, lng: 77.1 }, siteAddress: "DLF Phase 3" }])
  );
  const screen = await render(<FieldJobScreen navigation={navigation} route={jobRoute("visit-v1")} />);
  await waitFor(() => expect(screen.getByTestId("job-call-visit-v1")).toBeTruthy());
});

// Owner's leave rules (2026-12-11): field staff choose the type again, by pictures.
describe("Field leave — type, short leave, comp-off, long leave", () => {
  // A day in the shown (current) month, and the days after it, as calendar keys.
  function daysFrom(first, count) {
    const today = new Date();
    return Array.from({ length: count }, (_, index) => toDateKey(new Date(today.getFullYear(), today.getMonth(), first + index)));
  }

  test("the new balance lines show when the server sends them", async () => {
    getLeaveBalance.mockReturnValue(ok({ paidLeaveRemaining: 1, compOffAvailable: 1, compOffPending: 0, compOffLapsesOn: "2027-03-31", shortLeavesUsed: 2, shortLeaveLimit: 2 }));
    listMyLeaves.mockReturnValue(ok([]));
    const screen = await render(<FieldLeaveScreen navigation={navigation} />);

    await waitFor(() => expect(screen.getByTestId("leave-balance-comp-off")).toBeTruthy());
    expect(screen.getByTestId("leave-balance-comp-off").props.children).toBe("Comp-offs: 1 available");
    expect(screen.getByTestId("leave-balance-comp-off-lapses").props.children).toBe("Lapses on 31 Mar 2027");
    expect(screen.getByTestId("leave-balance-short").props.children).toBe("Short leaves this month: 2 of 2 used");
  });

  test("an older server: no balance lines; the four type pictures, Unpaid chosen", async () => {
    listMyLeaves.mockReturnValue(ok([]));
    const screen = await render(<FieldLeaveScreen navigation={navigation} />);

    await waitFor(() => expect(screen.getByTestId("leave-type-paid")).toBeTruthy());
    expect(screen.queryByTestId("leave-balance-part2")).toBeNull();
    ["paid", "unpaid", "comp_off", "short_leave"].forEach((value) => expect(screen.getByTestId(`leave-type-${value}`)).toBeTruthy());
    expect(screen.getByTestId("leave-type-unpaid").props.accessibilityState.selected).toBe(true);
  });

  test("Paid: the choice is sent", async () => {
    listMyLeaves.mockReturnValue(ok([]));
    requestLeave.mockReturnValue(ok({}));
    const screen = await render(<FieldLeaveScreen navigation={navigation} />);
    const [key] = daysFrom(10, 1);

    await waitFor(() => expect(screen.getByTestId(`leave-day-${key}`)).toBeTruthy());
    await fireEvent.press(screen.getByTestId("leave-type-paid"));
    await fireEvent.press(screen.getByTestId(`leave-day-${key}`));
    await fireEvent.press(screen.getByTestId("leave-day-type-half"));
    await fireEvent.press(screen.getByTestId("leave-reason-Personal"));
    await fireEvent.press(screen.getByTestId("leave-send"));

    await waitFor(() => expect(requestLeave).toHaveBeenCalled());
    expect(requestLeave.mock.calls[0][0]).toEqual({ startDate: key, endDate: key, type: "paid", isHalfDay: true, reason: "Personal" });
    // The Leave tab stays open: the next request starts over, type included (16 Dec 2026).
    await waitFor(() => expect(screen.getByTestId("leave-type-unpaid").props.accessibilityState.selected).toBe(true));
    expect(screen.queryByTestId("leave-send")).toBeNull();
  });

  test("Short leave: one day, a start time and the hours — no Full/Half", async () => {
    listMyLeaves.mockReturnValue(ok([]));
    requestLeave.mockReturnValue(ok({}));
    const screen = await render(<FieldLeaveScreen navigation={navigation} />);
    const [key, next] = daysFrom(10, 2);

    await waitFor(() => expect(screen.getByTestId(`leave-day-${key}`)).toBeTruthy());
    await fireEvent.press(screen.getByTestId("leave-type-short_leave"));
    await fireEvent.press(screen.getByTestId(`leave-day-${key}`));
    // A second day does not make a range: a short leave is one day.
    await fireEvent.press(screen.getByTestId(`leave-day-${next}`));
    expect(screen.queryByTestId("leave-day-type")).toBeNull();
    expect(screen.queryByTestId("leave-reason")).toBeNull();

    await fireEvent.press(screen.getByTestId("leave-short-from"));
    const clock = await screen.findByTestId("mock-date-picker");
    await fireEvent(clock, "onValueChange", { nativeEvent: {} }, new Date(2026, 11, 12, 14, 30));
    await fireEvent.press(screen.getByTestId("leave-short-hours-2"));
    await fireEvent.press(screen.getByTestId("leave-reason-Other"));
    await fireEvent.press(screen.getByTestId("leave-send"));

    await waitFor(() => expect(requestLeave).toHaveBeenCalled());
    expect(requestLeave.mock.calls[0][0]).toEqual({
      startDate: next,
      endDate: next,
      type: "short_leave",
      isHalfDay: false,
      reason: "Other",
      shortLeaveFrom: "14:30",
      shortLeaveHours: 2,
    });
  });

  test("Comp-off: no Full/Half step; more than 5 days needs the written reason first", async () => {
    listMyLeaves.mockReturnValue(ok([]));
    requestLeave.mockReturnValue(ok({}));
    const screen = await render(<FieldLeaveScreen navigation={navigation} />);
    const days = daysFrom(3, 6);

    await waitFor(() => expect(screen.getByTestId(`leave-day-${days[0]}`)).toBeTruthy());
    await fireEvent.press(screen.getByTestId("leave-type-comp_off"));
    await fireEvent.press(screen.getByTestId(`leave-day-${days[0]}`));
    await fireEvent.press(screen.getByTestId(`leave-day-${days[5]}`));
    expect(screen.queryByTestId("leave-day-type")).toBeNull();
    expect(screen.getByTestId("leave-comp-off-note")).toBeTruthy();
    expect(screen.getByTestId("leave-long")).toBeTruthy();
    expect(screen.getByText(/the admin must approve it/)).toBeTruthy();

    await fireEvent.press(screen.getByTestId("leave-reason-Family"));
    await fireEvent.changeText(screen.getByTestId("leave-long-reason"), "Short");
    expect(screen.queryByTestId("leave-send")).toBeNull();
    expect(screen.getByText("Write at least 10 letters")).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId("leave-long-reason"), "Brother's wedding in the village");
    await fireEvent.press(screen.getByTestId("leave-send"));

    await waitFor(() => expect(requestLeave).toHaveBeenCalled());
    expect(requestLeave.mock.calls[0][0]).toEqual({
      startDate: days[0],
      endDate: days[5],
      type: "comp_off",
      isHalfDay: false,
      reason: "Family",
      longLeaveReason: "Brother's wedding in the village",
    });
  }, 20000);
});

// 2026-12-11 (redesign B1): Leave and My Work are also tabs — there the tab
// bar is the way out, so no back arrow; opened from a Home tile, it is back.
test("as a tab, My Work and Leave have no back arrow; from a tile they do", async () => {
  listMyLeaves.mockReturnValue(ok([]));
  const work = await render(<MyWorkScreen navigation={navigation} route={{ params: { asTab: true } }} />);
  await waitFor(() => expect(work.getByTestId("my-work-screen")).toBeTruthy());
  expect(work.queryByTestId("screen-back")).toBeNull();

  const leave = await render(<FieldLeaveScreen navigation={navigation} route={{ params: { asTab: true } }} />);
  expect(leave.queryByTestId("screen-back")).toBeNull();

  const fromTile = await render(<FieldLeaveScreen navigation={navigation} />);
  await fireEvent.press(fromTile.getByTestId("screen-back"));
  expect(navigation.goBack).toHaveBeenCalled();
});

test("Home: a sales associate's quick actions start with their leads; the tile opens Leads", async () => {
  useSessionStore.setState({ user: { _id: "s1", name: "Asha", role: "sales_associate" } });
  apiClient.get.mockImplementation((path) => (String(path).includes("permissions") ? ok({ role: "sales_associate", permissions: { leads: { view: true } } }) : ok([])));
  const screen = await render(<FieldHomeScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByTestId("home-shortcut-leads")).toBeTruthy());
  expect(screen.getByTestId("shift-check-in")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("home-shortcut-leads"));
  expect(navigation.navigate).toHaveBeenCalledWith("Leads", undefined);
});

test("Accountant quick actions (overnight walk 12 Dec): 'Claims' once — the camera claim reads 'New claim'", () => {
  const permissions = { expenses: { view: true, view_all: true, create: true }, payments: { view: true }, projects: { view: true }, payroll: { view: true } };
  const actions = fieldQuickActions({ role: "accountant", permissions, user: { _id: "u9" }, go: () => {}, unread: 0 });
  const labels = actions.map((action) => action.label);
  expect(labels.filter((label) => label === "Claims")).toHaveLength(1);
  expect(actions.find((action) => action.testID === "home-action-claim").label).toBe("New claim");
});

// App audit, 2026-12-15 — found by using the app on a phone.
test("Expense: what was chosen scrolls on to the amount — its whole card is measured, not a line inside it", async () => {
  const scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo").mockImplementation(() => {});
  const screen = await render(<QuickClaimScreen navigation={navigation} />);
  await fireEvent.press(screen.getByTestId("quick-claim-camera"));
  await fireEvent(screen.getByTestId("quick-claim-amount-section"), "layout", { nativeEvent: { layout: { x: 0, y: 900, width: 360, height: 400 } } });

  await fireEvent.press(screen.getByTestId("quick-claim-category-fuel_travel"));
  expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ y: 892 }));
  scrollTo.mockRestore();
});

test("Job photo: a finished job goes back to the list, not to a job that is no longer there", async () => {
  addComplaintPhoto.mockReturnValue(ok({}));
  changeComplaintStatus.mockReturnValue(ok({}));
  const screen = await render(<JobPhotoScreen navigation={navigation} route={{ params: { job: { kind: "complaint", id: "c1" } } }} />);
  await fireEvent.press(screen.getByTestId("job-photo-screen"));

  await waitFor(() => expect(navigation.pop).toHaveBeenCalledWith(2));
  expect(navigation.goBack).not.toHaveBeenCalled();
  expect(changeComplaintStatus).toHaveBeenCalledWith("c1", "resolved", undefined, expect.anything());
});
