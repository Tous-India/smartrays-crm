import { fireEvent, render, waitFor } from "@testing-library/react-native";
import TeamLeaveSection from "./TeamLeaveSection";
import { approveLeave, declineLeave, getLeaveApprovalPreview } from "../api/teamApi";

jest.mock("../api/teamApi", () => ({ approveLeave: jest.fn(), declineLeave: jest.fn(), getLeaveApprovalPreview: jest.fn() }));

/**
 * Leave decisions in the app (2026-10-23, owner's brief: "leave apply /
 * approve"): a manager approves or declines a pending request right from the
 * Team tab — the same server rules as the web.
 */
const LEAVES = [
  { _id: "l1", employeeId: "e1", status: "pending", type: "paid", startDate: "2026-10-26", endDate: "2026-10-26", reason: "Family function" },
  { _id: "l2", employeeId: "e2", status: "approved", type: "unpaid", startDate: "2026-10-20", endDate: "2026-10-20" },
];
const leaves = { data: LEAVES, isLoading: false, error: null, refetch: jest.fn(() => Promise.resolve()) };
const nameById = new Map([["e1", "Deepak Yadav"], ["e2", "Ritu Chauhan"]]);
const ok = () => Promise.resolve({ data: { data: {} } });

beforeEach(() => {
  jest.clearAllMocks();
  getLeaveApprovalPreview.mockResolvedValue({ data: { data: { willBePaid: true, days: 1, type: "unpaid" } } });
});

test("approve a pending request; decided ones have no buttons", async () => {
  approveLeave.mockImplementation(ok);
  const screen = await render(<TeamLeaveSection leaves={leaves} nameById={nameById} canApprove canDecline isOnline />);

  expect(screen.queryByTestId("team-leave-approve-l2")).toBeNull();
  await fireEvent.press(screen.getByTestId("team-leave-approve-l1"));
  // 2026-12-10: it asks first, saying whether the day will be paid.
  expect(approveLeave).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.getByText("Recorded as Paid: this uses their one free paid day for the month.")).toBeTruthy());
  expect(getLeaveApprovalPreview).toHaveBeenCalledWith("l1");
  await fireEvent.press(screen.getByTestId("team-leave-confirm-yes"));
  await waitFor(() => expect(approveLeave).toHaveBeenCalledWith("l1"));
  expect(leaves.refetch).toHaveBeenCalled();
});

test("decline with an optional reason", async () => {
  declineLeave.mockImplementation(ok);
  const screen = await render(<TeamLeaveSection leaves={leaves} nameById={nameById} canApprove canDecline isOnline />);

  await fireEvent.press(screen.getByTestId("team-leave-decline-l1"));
  await fireEvent.changeText(screen.getByTestId("team-leave-decline-reason-l1"), "Team is short that day");
  await fireEvent.press(screen.getByTestId("team-leave-decline-confirm-l1"));
  await waitFor(() => expect(declineLeave).toHaveBeenCalledWith("l1", "Team is short that day"));
});

// 16 Dec 2026: the reason typed for one person showed under the next one.
test("a reason typed for one request does not follow to another", async () => {
  const two = { ...leaves, data: [LEAVES[0], { ...LEAVES[0], _id: "l3", employeeId: "e2" }] };
  const screen = await render(<TeamLeaveSection leaves={two} nameById={nameById} canApprove canDecline isOnline />);

  await fireEvent.press(screen.getByTestId("team-leave-decline-l1"));
  await fireEvent.changeText(screen.getByTestId("team-leave-decline-reason-l1"), "Team is short that day");
  await fireEvent.press(screen.getByTestId("team-leave-decline-l3"));
  expect(screen.getByTestId("team-leave-decline-reason-l3").props.value).toBe("");
});

test("without the permissions, the list stays view only", async () => {
  const screen = await render(<TeamLeaveSection leaves={leaves} nameById={nameById} isOnline />);
  expect(screen.queryByTestId("team-leave-approve-l1")).toBeNull();
  expect(screen.queryByTestId("team-leave-decline-l1")).toBeNull();
});

// Found in the 2026-10-26 demo: the refusal showed at the TOP of a long list,
// off-screen, so the manager saw nothing happen. It belongs in the row.
test("a refusal is shown in the row that was decided, in the server's words", async () => {
  const error = new Error("refused");
  error.response = { status: 400, data: { success: false, message: "This employee has already used their one paid leave for this month." } };
  approveLeave.mockRejectedValue(error);
  const screen = await render(<TeamLeaveSection leaves={leaves} nameById={nameById} canApprove canDecline isOnline />);

  await fireEvent.press(screen.getByTestId("team-leave-approve-l1"));
  await fireEvent.press(screen.getByTestId("team-leave-confirm-yes"));

  await waitFor(() => expect(screen.getByTestId("team-leave-error-l1")).toBeTruthy());
  expect(screen.getByText("This employee has already used their one paid leave for this month.")).toBeTruthy();
});

// 2026-12-07: statuses and types in plain words, the same as the web.
test("statuses and types read in plain words", async () => {
  const declined = { ...LEAVES[1], _id: "l3", status: "rejected" };
  const screen = await render(<TeamLeaveSection leaves={{ ...leaves, data: [...LEAVES, declined] }} nameById={nameById} isOnline />);

  expect(screen.getByText("Pending")).toBeTruthy();
  expect(screen.getByText("Approved")).toBeTruthy();
  expect(screen.getByText("Declined")).toBeTruthy();
  expect(screen.queryByText("rejected")).toBeNull();
  expect(screen.getByText(/· Paid · Family function/)).toBeTruthy();
});

// Owner's leave rules, Part 2 (2026-12-11).
test("short leave shows its time and hours, a long leave its written reason; a comp-off's approval says so", async () => {
  const part2 = {
    ...leaves,
    data: [
      { _id: "s1", employeeId: "e1", status: "pending", type: "short_leave", startDate: "2026-12-12", endDate: "2026-12-12", reason: "Bank", shortLeaveFrom: "10:30", shortLeaveHours: 2 },
      { _id: "c1", employeeId: "e2", status: "pending", type: "comp_off", startDate: "2026-12-14", endDate: "2026-12-21", reason: "Trip", longLeaveReason: "Family trip planned long ago" },
    ],
  };
  getLeaveApprovalPreview.mockResolvedValue({ data: { data: { willBePaid: false, days: 8, type: "comp_off" } } });
  const screen = await render(<TeamLeaveSection leaves={part2} nameById={nameById} canApprove canDecline isOnline />);

  expect(screen.getByText(/from 10:30 for 2 h · Short leave · Bank/)).toBeTruthy();
  expect(screen.getByText(/Comp-off · Trip/)).toBeTruthy();
  expect(screen.getByTestId("team-leave-long-reason-c1").props.children).toBe("Long leave: Family trip planned long ago");

  await fireEvent.press(screen.getByTestId("team-leave-approve-c1"));
  await waitFor(() => expect(screen.getByText("Recorded as Comp-off: one earned comp-off is used for each day.")).toBeTruthy());
});

// App audit, 2026-12-15: the sheet promised "Recorded as Unpaid" and the
// server then refused the approval. The server says why beforehand.
test("a paid request the server would refuse says so before approving, not 'Recorded as Unpaid'", async () => {
  getLeaveApprovalPreview.mockResolvedValue({
    data: { data: { willBePaid: false, days: 2, type: "paid", blockedReason: "A single paid leave request cannot exceed 1 day — only one paid leave is provided per month." } },
  });
  const paid = { ...leaves, data: [{ _id: "p1", employeeId: "e1", status: "pending", type: "paid", startDate: "2026-12-18", endDate: "2026-12-19", reason: "Family" }] };
  const screen = await render(<TeamLeaveSection leaves={paid} nameById={nameById} canApprove canDecline isOnline />);

  await fireEvent.press(screen.getByTestId("team-leave-approve-p1"));
  await waitFor(() => expect(screen.getByTestId("leave-approval-preview")).toHaveTextContent(/^This can't be approved as Paid: A single paid leave request cannot exceed 1 day/));
  expect(screen.getByTestId("leave-approval-preview")).toHaveTextContent(/Decline it so they can ask again as Unpaid\.$/);
});
