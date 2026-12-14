import NetInfo from "@react-native-community/netinfo";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import LeaveScreen from "./LeaveScreen";
import ApplyLeaveScreen from "./ApplyLeaveScreen";
import { getLeaveBalance, listMyLeaves, requestLeave } from "../api/leaveApi";
import useSessionStore from "../../../store/sessionStore";

jest.mock("../api/leaveApi", () => ({ getLeaveBalance: jest.fn(), listMyLeaves: jest.fn(), requestLeave: jest.fn() }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn() }));

/**
 * The balance and the statuses are the server's figures shown as given; a
 * request is the exact body the endpoint validates; refusals are verbatim.
 */
const navigation = { navigate: jest.fn(), goBack: jest.fn() };

function ok(data) {
  return Promise.resolve({ data: { data } });
}

function serverError(status, message) {
  const error = new Error(message);
  error.response = { status, data: { success: false, message } };
  return error;
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("LeaveScreen", () => {
  test("shows the server's balance and each request with its status", async () => {
    getLeaveBalance.mockReturnValue(ok({ paidLeaveUsed: 1, paidLeaveLimit: 2, paidLeaveRemaining: 1 }));
    listMyLeaves.mockReturnValue(
      ok([
        { _id: "l1", startDate: "2026-09-25T00:00:00.000Z", endDate: "2026-09-25T00:00:00.000Z", type: "paid", status: "pending", reason: "Family", isHalfDay: true },
        { _id: "l2", startDate: "2026-09-01T00:00:00.000Z", endDate: "2026-09-02T00:00:00.000Z", type: "unpaid", status: "rejected", reason: "Trip", declineReason: "Peak week" },
      ])
    );
    const screen = await render(<LeaveScreen navigation={navigation} />);

    await waitFor(() => expect(screen.getByTestId("leave-balance-remaining")).toBeTruthy());
    expect([].concat(screen.getByTestId("leave-balance-remaining").props.children).join("")).toBe("1 of 2 left");
    // Plain words, the same as the web (2026-12-07): "Declined", never the
    // server's "rejected"; the type reads "Paid"/"Unpaid", not "paid".
    expect(screen.getByTestId("leave-status-l1").props.children).toBe("Pending");
    expect(screen.getByTestId("leave-status-l2").props.children).toBe("Declined");
    // No provisional type before a decision (owner, 2026-12-10): just the reason.
    expect(screen.getByText("Trip")).toBeTruthy();
    expect(screen.queryByText("Unpaid · Trip")).toBeNull();
    expect(screen.getByText(/\(half day\)/)).toBeTruthy();
    expect(screen.getByText("Declined: Peak week")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("leave-apply"));
    expect(navigation.navigate).toHaveBeenCalledWith("ApplyLeave");
  });

  test("no requests yet → the empty line; a failed balance → its message, the list still drawn", async () => {
    getLeaveBalance.mockRejectedValue(serverError(500, "Balance service down"));
    listMyLeaves.mockReturnValue(ok([]));
    const screen = await render(<LeaveScreen navigation={navigation} />);

    await waitFor(() => expect(screen.getByTestId("leave-list-empty")).toBeTruthy());
    expect(screen.getByText("No leave requests yet.")).toBeTruthy();
    expect(screen.getByTestId("leave-balance-error").props.children).toBe("Balance service down");
  });

  test("offline: Apply stays, disabled, with the reason", async () => {
    // Two listeners: the screen's own, and the shared frame's offline banner.
    const offline = (listener) => {
      listener({ isConnected: false, isInternetReachable: false });
      return () => {};
    };
    NetInfo.addEventListener.mockImplementationOnce(offline).mockImplementationOnce(offline);
    getLeaveBalance.mockReturnValue(ok({ paidLeaveUsed: 0, paidLeaveLimit: 2, paidLeaveRemaining: 2 }));
    listMyLeaves.mockReturnValue(ok([]));
    const screen = await render(<LeaveScreen navigation={navigation} />);

    await waitFor(() => expect(screen.getByTestId("leave-list-empty")).toBeTruthy());
    expect(screen.getByTestId("leave-apply").props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText("No connection — applying for leave needs the server.")).toBeTruthy();
  });
});

describe("ApplyLeaveScreen", () => {
  async function pickDate(screen, fieldTestId, date) {
    await fireEvent.press(screen.getByTestId(fieldTestId));
    const picker = await screen.findByTestId("mock-date-picker");
    await fireEvent(picker, "onValueChange", { nativeEvent: {} }, date);
  }

  test("an empty submit shows the field messages and sends nothing", async () => {
    const screen = await render(<ApplyLeaveScreen navigation={navigation} />);

    await fireEvent.press(screen.getByTestId("apply-leave-submit"));

    expect(await screen.findByText("Pick the first day")).toBeTruthy();
    expect(screen.getByText("Pick the last day")).toBeTruthy();
    expect(screen.getByText("A reason is required")).toBeTruthy();
    expect(requestLeave).not.toHaveBeenCalled();
  });

  test("sends the range as YYYY-MM-DD with the half-day flag, type and reason, then goes back", async () => {
    requestLeave.mockReturnValue(ok({ _id: "new" }));
    const screen = await render(<ApplyLeaveScreen navigation={navigation} />);

    await pickDate(screen, "apply-leave-start", new Date(2026, 8, 28));
    await pickDate(screen, "apply-leave-end", new Date(2026, 8, 29));
    await fireEvent.press(screen.getByTestId("apply-leave-type-unpaid"));
    await fireEvent.changeText(screen.getByTestId("apply-leave-reason"), "  Wedding  ");
    await fireEvent.press(screen.getByTestId("apply-leave-submit"));

    await waitFor(() =>
      expect(requestLeave).toHaveBeenCalledWith({
        startDate: "2026-09-28",
        endDate: "2026-09-29",
        type: "unpaid",
        isHalfDay: false,
        reason: "Wedding",
      }, { requestKey: expect.any(String) })
    );
    expect(navigation.goBack).toHaveBeenCalled();
  });

  test("half day pins the end date to the start date", async () => {
    requestLeave.mockReturnValue(ok({ _id: "new" }));
    const screen = await render(<ApplyLeaveScreen navigation={navigation} />);

    await pickDate(screen, "apply-leave-start", new Date(2026, 8, 28));
    await pickDate(screen, "apply-leave-end", new Date(2026, 8, 30));
    await fireEvent(screen.getByTestId("apply-leave-half-day"), "onValueChange", true);
    await fireEvent.changeText(screen.getByTestId("apply-leave-reason"), "Doctor");
    await fireEvent.press(screen.getByTestId("apply-leave-submit"));

    // Opens on Unpaid (2026-12-08): approval grants the free paid day by itself.
    await waitFor(() =>
      expect(requestLeave).toHaveBeenCalledWith(expect.objectContaining({ startDate: "2026-09-28", endDate: "2026-09-28", isHalfDay: true, type: "unpaid" }), {
        requestKey: expect.any(String),
      })
    );
  });

  test("the server's refusal is shown word for word and the screen stays", async () => {
    requestLeave.mockRejectedValue(serverError(400, "You have already used your paid leave for this month"));
    const screen = await render(<ApplyLeaveScreen navigation={navigation} />);

    await pickDate(screen, "apply-leave-start", new Date(2026, 8, 28));
    await fireEvent.changeText(screen.getByTestId("apply-leave-reason"), "Rest");
    await fireEvent.press(screen.getByTestId("apply-leave-submit"));

    expect(await screen.findByText("You have already used your paid leave for this month")).toBeTruthy();
    expect(navigation.goBack).not.toHaveBeenCalled();
  });
});

// Owner decision 2026-12-10: employees and sales associates never choose Paid or
// Unpaid; they see "Pending", then "Approved · Paid/Unpaid".
describe("Leave type — everyone chooses again (2026-12-10 rule reverted 2026-12-11)", () => {
  afterEach(() => useSessionStore.setState({ user: null }));

  async function pickDate(screen, fieldTestId, date) {
    await fireEvent.press(screen.getByTestId(fieldTestId));
    const picker = await screen.findByTestId("mock-date-picker");
    await fireEvent(picker, "onValueChange", { nativeEvent: {} }, date);
  }

  test("an approved request reads Approved · Paid / Approved · Unpaid", async () => {
    getLeaveBalance.mockReturnValue(ok({ paidLeaveUsed: 1, paidLeaveLimit: 1, paidLeaveRemaining: 0 }));
    listMyLeaves.mockReturnValue(
      ok([
        { _id: "a1", startDate: "2026-09-25T00:00:00.000Z", endDate: "2026-09-25T00:00:00.000Z", type: "paid", status: "approved", reason: "Doctor" },
        { _id: "a2", startDate: "2026-09-01T00:00:00.000Z", endDate: "2026-09-03T00:00:00.000Z", type: "unpaid", status: "approved", reason: "Wedding" },
      ])
    );
    const screen = await render(<LeaveScreen navigation={navigation} />);

    await waitFor(() => expect(screen.getByTestId("leave-status-a1")).toBeTruthy());
    expect(screen.getByTestId("leave-status-a1").props.children).toBe("Approved · Paid");
    expect(screen.getByTestId("leave-status-a2").props.children).toBe("Approved · Unpaid");
  });

  test.each(["employee", "sales_associate"])("%s: chooses Paid/Unpaid again (reverted 2026-12-11) and the choice is sent", async (role) => {
    useSessionStore.setState({ user: { _id: "u1", role } });
    requestLeave.mockReturnValue(ok({ _id: "new" }));
    const screen = await render(<ApplyLeaveScreen navigation={navigation} />);

    expect(screen.queryByTestId("apply-leave-paid-note")).toBeNull();
    await fireEvent.press(screen.getByTestId("apply-leave-type-unpaid"));
    await pickDate(screen, "apply-leave-start", new Date(2026, 8, 28));
    await pickDate(screen, "apply-leave-end", new Date(2026, 8, 30));
    await fireEvent.changeText(screen.getByTestId("apply-leave-reason"), "Wedding");
    await fireEvent.press(screen.getByTestId("apply-leave-submit"));

    await waitFor(() => expect(requestLeave).toHaveBeenCalled());
    expect(requestLeave.mock.calls[0][0]).toEqual({ startDate: "2026-09-28", endDate: "2026-09-30", isHalfDay: false, reason: "Wedding", type: "unpaid" });
  });
});

// Owner's leave rules, Part 2 (2026-12-11): comp-off, short leave, long leave.
describe("Leave Part 2 — comp-off, short leave, long leave", () => {
  async function pickDate(screen, fieldTestId, date) {
    await fireEvent.press(screen.getByTestId(fieldTestId));
    const picker = await screen.findByTestId("mock-date-picker");
    await fireEvent(picker, "onValueChange", { nativeEvent: {} }, date);
  }

  test("the balance shows comp-offs (+waiting), when they lapse, and short leaves used", async () => {
    getLeaveBalance.mockReturnValue(
      ok({
        paidLeaveUsed: 0,
        paidLeaveLimit: 1,
        paidLeaveRemaining: 1,
        compOffAvailable: 2,
        compOffPending: 1,
        compOffLapsesOn: "2027-03-31",
        shortLeavesUsed: 1,
        shortLeaveLimit: 2,
      })
    );
    listMyLeaves.mockReturnValue(
      ok([
        { _id: "s1", startDate: "2026-12-12T00:00:00.000Z", endDate: "2026-12-12T00:00:00.000Z", type: "short_leave", status: "pending", reason: "Bank", shortLeaveFrom: "10:30", shortLeaveHours: 1.5 },
        { _id: "g1", startDate: "2026-12-14T00:00:00.000Z", endDate: "2026-12-21T00:00:00.000Z", type: "unpaid", status: "pending", reason: "Village", longLeaveReason: "Sister's wedding in the village" },
      ])
    );
    const screen = await render(<LeaveScreen navigation={navigation} />);

    await waitFor(() => expect(screen.getByTestId("leave-balance-comp-off")).toBeTruthy());
    expect(screen.getByTestId("leave-balance-comp-off").props.children).toBe("Comp-offs: 2 available (+1 waiting)");
    expect(screen.getByTestId("leave-balance-comp-off-lapses").props.children).toBe("Lapses on 31 Mar 2027");
    expect(screen.getByTestId("leave-balance-short").props.children).toBe("Short leaves this month: 1 of 2 used");
    expect(screen.getByText(/from 10:30 for 1\.5 h/)).toBeTruthy();
    expect(screen.getByTestId("leave-type-s1").props.children).toBe("Short leave");
    expect(screen.getByTestId("leave-long-reason-g1").props.children).toBe("Long leave: Sister's wedding in the village");
  });

  test("an older server without comp-offs: no Part 2 lines", async () => {
    getLeaveBalance.mockReturnValue(ok({ paidLeaveUsed: 0, paidLeaveLimit: 1, paidLeaveRemaining: 1 }));
    listMyLeaves.mockReturnValue(ok([]));
    const screen = await render(<LeaveScreen navigation={navigation} />);

    await waitFor(() => expect(screen.getByTestId("leave-balance-remaining")).toBeTruthy());
    expect(screen.queryByTestId("leave-balance-part2")).toBeNull();
  });

  test("short leave: one day, a start time and hours; no end date, no half day", async () => {
    requestLeave.mockReturnValue(ok({ _id: "new" }));
    const screen = await render(<ApplyLeaveScreen navigation={navigation} />);

    await fireEvent.press(screen.getByTestId("apply-leave-type-short_leave"));
    expect(screen.queryByTestId("apply-leave-end")).toBeNull();
    expect(screen.queryByTestId("apply-leave-half-day")).toBeNull();

    await fireEvent.changeText(screen.getByTestId("apply-leave-reason"), "Bank work");
    await fireEvent.press(screen.getByTestId("apply-leave-submit"));
    expect(await screen.findByText("Pick the time the short leave starts")).toBeTruthy();
    expect(screen.getByText("Pick how many hours")).toBeTruthy();
    expect(requestLeave).not.toHaveBeenCalled();

    await pickDate(screen, "apply-leave-start", new Date(2026, 11, 12));
    await fireEvent.press(screen.getByTestId("apply-leave-short-from"));
    const clock = await screen.findByTestId("mock-date-picker");
    await fireEvent(clock, "onValueChange", { nativeEvent: {} }, new Date(2026, 11, 12, 9, 5));
    await fireEvent.press(screen.getByTestId("apply-leave-short-hours-1.5"));
    await fireEvent.press(screen.getByTestId("apply-leave-submit"));

    await waitFor(() => expect(requestLeave).toHaveBeenCalled());
    expect(requestLeave.mock.calls[0][0]).toEqual({
      startDate: "2026-12-12",
      endDate: "2026-12-12",
      type: "short_leave",
      isHalfDay: false,
      reason: "Bank work",
      shortLeaveFrom: "09:05",
      shortLeaveHours: 1.5,
    });
  });

  test("comp-off has no half day", async () => {
    requestLeave.mockReturnValue(ok({ _id: "new" }));
    const screen = await render(<ApplyLeaveScreen navigation={navigation} />);

    await fireEvent(screen.getByTestId("apply-leave-half-day"), "onValueChange", true);
    await fireEvent.press(screen.getByTestId("apply-leave-type-comp_off"));
    expect(screen.queryByTestId("apply-leave-half-day")).toBeNull();
    expect(screen.getByTestId("apply-leave-comp-off-note")).toBeTruthy();

    await pickDate(screen, "apply-leave-start", new Date(2026, 11, 15));
    await fireEvent.changeText(screen.getByTestId("apply-leave-reason"), "Rest");
    await fireEvent.press(screen.getByTestId("apply-leave-submit"));

    await waitFor(() => expect(requestLeave).toHaveBeenCalled());
    expect(requestLeave.mock.calls[0][0]).toEqual({ startDate: "2026-12-15", endDate: "2026-12-15", type: "comp_off", isHalfDay: false, reason: "Rest" });
  });

  test("more than 5 days needs a written reason of 10 letters, sent as longLeaveReason", async () => {
    requestLeave.mockReturnValue(ok({ _id: "new" }));
    const screen = await render(<ApplyLeaveScreen navigation={navigation} />);

    await pickDate(screen, "apply-leave-start", new Date(2026, 11, 14));
    await pickDate(screen, "apply-leave-end", new Date(2026, 11, 18));
    // 5 days: no extra reason.
    expect(screen.queryByTestId("apply-leave-long")).toBeNull();

    await pickDate(screen, "apply-leave-end", new Date(2026, 11, 19));
    expect(screen.getByTestId("apply-leave-long")).toBeTruthy();
    expect(screen.getByText(/the admin must approve it/)).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId("apply-leave-reason"), "Wedding");
    await fireEvent.changeText(screen.getByTestId("apply-leave-long-reason"), "Too short");
    await fireEvent.press(screen.getByTestId("apply-leave-submit"));
    expect(await screen.findByText("Write at least 10 letters")).toBeTruthy();
    expect(requestLeave).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId("apply-leave-long-reason"), "  Sister's wedding in the village  ");
    await fireEvent.press(screen.getByTestId("apply-leave-submit"));

    await waitFor(() => expect(requestLeave).toHaveBeenCalled());
    expect(requestLeave.mock.calls[0][0]).toEqual({
      startDate: "2026-12-14",
      endDate: "2026-12-19",
      type: "unpaid",
      isHalfDay: false,
      reason: "Wedding",
      longLeaveReason: "Sister's wedding in the village",
    });
  });
});
