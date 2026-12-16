import { Linking, PermissionsAndroid } from "react-native";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import ClaimExpenseScreen from "./ClaimExpenseScreen";
import MyExpensesScreen from "./MyExpensesScreen";
import ExpenseCard from "../components/ExpenseCard";
import TeamClaimsSection from "../../team/components/TeamClaimsSection";
import { availableSegments } from "../../team/screens/TeamScreen";
import { approveExpense, getLinkOptions, listMyExpenses, rejectExpense, submitClaim, withdrawClaim } from "../api/expenseApi";
import { formatAmount, parseAmount } from "../expenses.utils";

jest.mock("../api/expenseApi", () => ({
  listMyExpenses: jest.fn(),
  listTeamExpenses: jest.fn(),
  getLinkOptions: jest.fn(),
  submitClaim: jest.fn(),
  approveExpense: jest.fn(),
  rejectExpense: jest.fn(),
  withdrawClaim: jest.fn(),
}));
jest.mock("@react-navigation/native", () => ({
  useFocusEffect: (effect) => require("react").useEffect(effect, []),
  useIsFocused: () => true,
}));

/**
 * Expenses in the app (2026-12-07): a claim with a receipt photo taken by the
 * in-app camera (mocked in jest.setup.js), my claims with their statuses, and
 * the manager's Approve / Reject-with-a-reason.
 */
const navigation = { navigate: jest.fn(), goBack: jest.fn() };
const ok = (data) => Promise.resolve({ data: { data } });
function serverError(message) {
  const error = new Error(message);
  error.response = { status: 400, data: { success: false, message } };
  return error;
}

const CLAIM = {
  _id: "x1",
  kind: "claim",
  status: "pending",
  date: "2026-12-05T00:00:00.000Z",
  amount: 450,
  categoryLabel: "Fuel / Travel",
  paymentModeLabel: "UPI",
  paidTo: "HP pump",
  employeeId: { _id: "e1", name: "Deepak" },
  receiptUrl: "https://signed.test/r.jpg",
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(PermissionsAndroid, "request").mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
  getLinkOptions.mockReturnValue(ok({ customers: [{ _id: "c1", name: "Sharma Residence" }], projects: [] }));
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("amounts", () => {
  test("typed amounts: commas fine, nothing else", () => {
    expect(parseAmount("1,250")).toBe(1250);
    expect(parseAmount("99.50")).toBe(99.5);
    expect(parseAmount("0")).toBeNull();
    expect(parseAmount("12abc")).toBeNull();
    expect(parseAmount("")).toBeNull();
    expect(formatAmount(125000)).toBe("₹1,25,000");
  });
});

describe("ClaimExpenseScreen", () => {
  test("says what is missing — amount, what for, the receipt — and sends nothing", async () => {
    const screen = await render(<ClaimExpenseScreen navigation={navigation} />);
    await fireEvent.press(screen.getByTestId("claim-expense-submit"));

    expect(screen.getByText("Enter the amount, e.g. 450")).toBeTruthy();
    expect(screen.getByText("Pick what it was for")).toBeTruthy();
    expect(screen.getByText("Take a photo of the receipt")).toBeTruthy();
    expect(submitClaim).not.toHaveBeenCalled();
  });

  test("a full claim: the receipt from the in-app camera, sent with the details", async () => {
    submitClaim.mockReturnValue(ok(CLAIM));
    const screen = await render(<ClaimExpenseScreen navigation={navigation} />);

    await fireEvent.changeText(screen.getByTestId("claim-expense-amount"), "1,250");
    await fireEvent.press(screen.getByTestId("claim-expense-category-fuel_travel"));
    await fireEvent.press(screen.getByTestId("claim-expense-mode-upi"));
    await fireEvent.changeText(screen.getByTestId("claim-expense-paid-to"), "HP pump");
    await waitFor(() => expect(screen.getByTestId("claim-expense-customer-c1")).toBeTruthy());
    await fireEvent.press(screen.getByTestId("claim-expense-customer-c1"));

    await fireEvent.press(screen.getByTestId("claim-expense-add-receipt"));
    await waitFor(() => expect(screen.getByTestId("receipt-take")).toBeTruthy());
    await waitFor(() => expect(screen.getByTestId("receipt-camera-view")).toBeTruthy());
    await fireEvent.press(screen.getByTestId("receipt-take"));
    await waitFor(() => expect(screen.getByTestId("claim-expense-receipt-preview")).toBeTruthy());

    await fireEvent.press(screen.getByTestId("claim-expense-submit"));
    await waitFor(() => expect(submitClaim).toHaveBeenCalledTimes(1));
    const sent = submitClaim.mock.calls[0][0];
    expect(sent).toMatchObject({
      amount: 1250,
      category: "fuel_travel",
      paymentMode: "upi",
      paidTo: "HP pump",
      customerId: "c1",
      receiptUri: "file:///tmp/photo-small.jpg",
    });
    expect(sent.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(navigation.goBack).toHaveBeenCalled();
  });

  test("the server's refusal is shown as it says it", async () => {
    submitClaim.mockRejectedValue(serverError("The date cannot be in the future."));
    const screen = await render(<ClaimExpenseScreen navigation={navigation} />);
    await fireEvent.changeText(screen.getByTestId("claim-expense-amount"), "300");
    await fireEvent.press(screen.getByTestId("claim-expense-category-tools"));
    await fireEvent.press(screen.getByTestId("claim-expense-add-receipt"));
    await waitFor(() => expect(screen.getByTestId("receipt-camera-view")).toBeTruthy());
    await fireEvent.press(screen.getByTestId("receipt-take"));
    await waitFor(() => expect(screen.getByTestId("claim-expense-receipt-preview")).toBeTruthy());
    await fireEvent.press(screen.getByTestId("claim-expense-submit"));

    await waitFor(() => expect(screen.getByText("The date cannot be in the future.")).toBeTruthy());
    expect(navigation.goBack).not.toHaveBeenCalled();
  });
});

describe("MyExpensesScreen", () => {
  test("totals, statuses in plain words (Paid back), withdraw a waiting claim", async () => {
    listMyExpenses.mockReturnValue(
      ok({
        items: [CLAIM, { ...CLAIM, _id: "x2", status: "approved", paidBackAt: "2026-12-06T00:00:00.000Z", paidTo: "Hardware shop" }],
        totals: { pending: 450, owedBack: 0 },
      })
    );
    withdrawClaim.mockReturnValue(ok(null));
    const screen = await render(<MyExpensesScreen navigation={navigation} />);

    await waitFor(() => expect(screen.getByText("Waiting for approval")).toBeTruthy());
    expect(screen.getByText("Paid back")).toBeTruthy();
    expect(screen.getAllByText("₹450").length).toBeGreaterThan(0);

    await fireEvent.press(screen.getByTestId("my-expense-x1-withdraw"));
    await waitFor(() => expect(withdrawClaim).toHaveBeenCalledWith("x1"));
    expect(screen.queryByTestId("my-expense-x2-withdraw")).toBeNull();

    await fireEvent.press(screen.getByTestId("my-expenses-claim"));
    expect(navigation.navigate).toHaveBeenCalledWith("ClaimExpense");
  });
});

test("a PDF receipt (filed by the office on the web) opens outside the app", async () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  const item = { ...CLAIM, receiptUrl: null, receiptPdfUrl: "https://signed.test/r.pdf" };
  const screen = await render(<ExpenseCard expense={item} testID="card" />);

  await fireEvent.press(screen.getByTestId("card-receipt-pdf"));
  expect(open).toHaveBeenCalledWith("https://signed.test/r.pdf");
  expect(screen.queryByTestId("card-receipt")).toBeNull();
});

describe("TeamClaimsSection (manager)", () => {
  const claims = (items) => ({ data: { items }, isLoading: false, error: null, refetch: jest.fn(async () => {}) });

  test("approve a waiting claim", async () => {
    approveExpense.mockReturnValue(ok({}));
    const list = claims([CLAIM]);
    const screen = await render(<TeamClaimsSection claims={list} canApprove />);

    expect(screen.getByText("Deepak")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("team-claim-x1-approve"));
    expect(approveExpense).not.toHaveBeenCalled();
    expect(screen.getByText("Approve this claim?")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("team-claim-confirm-yes"));
    await waitFor(() => expect(approveExpense).toHaveBeenCalledWith("x1"));
    expect(list.refetch).toHaveBeenCalled();
  });

  test("reject needs a reason, which is sent", async () => {
    rejectExpense.mockReturnValue(ok({}));
    const screen = await render(<TeamClaimsSection claims={claims([CLAIM])} canApprove />);

    await fireEvent.press(screen.getByTestId("team-claim-x1-reject"));
    expect(screen.getByTestId("team-claim-x1-reject-confirm").props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByTestId("team-claim-x1-reason"), "Receipt unreadable");
    await fireEvent.press(screen.getByTestId("team-claim-x1-reject-confirm"));
    await waitFor(() => expect(rejectExpense).toHaveBeenCalledWith("x1", "Receipt unreadable"));
  });

  // 16 Dec 2026: the reason typed for one claim showed under the next one.
  test("a reason typed for one claim does not follow to another", async () => {
    const screen = await render(<TeamClaimsSection claims={claims([CLAIM, { ...CLAIM, _id: "x2" }])} canApprove />);
    await fireEvent.press(screen.getByTestId("team-claim-x1-reject"));
    await fireEvent.changeText(screen.getByTestId("team-claim-x1-reason"), "Receipt unreadable");
    await fireEvent.press(screen.getByTestId("team-claim-x2-reject"));
    expect(screen.getByTestId("team-claim-x2-reason").props.value).toBe("");
  });

  test("the server's refusal shows inside that claim", async () => {
    approveExpense.mockRejectedValue(serverError("You cannot approve your own claim."));
    const screen = await render(<TeamClaimsSection claims={claims([CLAIM])} canApprove />);
    await fireEvent.press(screen.getByTestId("team-claim-x1-approve"));
    await fireEvent.press(screen.getByTestId("team-claim-confirm-yes"));
    await waitFor(() => expect(screen.getByText("You cannot approve your own claim.")).toBeTruthy());
  });

  test("without expenses.approve: view only", async () => {
    const screen = await render(<TeamClaimsSection claims={claims([CLAIM])} />);
    expect(screen.queryByTestId("team-claim-x1-approve")).toBeNull();
  });

  test("the Team screen offers Claims only with expenses.view_team", () => {
    expect(availableSegments({ expenses: { view_team: true } }).map((s) => s.label)).toEqual(["Claims"]);
    expect(availableSegments({ expenses: { view: true } })).toEqual([]);
  });
});
