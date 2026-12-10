import { fireEvent, render, waitFor } from "@testing-library/react-native";
import MoneyScreen from "./screens/MoneyScreen";
import PaymentsScreen from "./screens/PaymentsScreen";
import ExpensesOfficeScreen from "./screens/ExpensesOfficeScreen";
import TeamClaimsSection from "../team/components/TeamClaimsSection";
import { periodRange } from "./money.utils";
import { getMoneySummary, listExpenses, listPayments, markExpensePaidBack } from "./api/moneyApi";
import { listCustomers } from "../sales/api/salesApi";
import { clearPermissionsCache } from "../../hooks/useMyPermissions";
import apiClient from "../../api/apiClient";

jest.mock("./api/moneyApi", () => ({ getMoneySummary: jest.fn(), listPayments: jest.fn(), listExpenses: jest.fn(), markExpensePaidBack: jest.fn() }));
jest.mock("../sales/api/salesApi", () => ({ listCustomers: jest.fn() }));
jest.mock("../expenses/api/expenseApi", () => ({ approveExpense: jest.fn(), rejectExpense: jest.fn() }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn() }));

/**
 * App redesign phase D (2026-12-10): money on the phone. Payments and Money
 * In vs Out are read only; every money action asks first.
 */
const navigation = { goBack: jest.fn(), navigate: jest.fn() };

function signedInAs(role, permissions = {}) {
  clearPermissionsCache();
  apiClient.defaults.adapter = async (config) => ({ status: 200, statusText: "200", headers: {}, config, data: { data: { role, permissions } } });
}

beforeEach(() => jest.clearAllMocks());

test("periods are India's calendar months, both ends included", () => {
  const now = new Date("2026-12-10T20:00:00Z"); // 11 Dec, 1:30 AM in India
  expect(periodRange("this_month", now)).toEqual({ from: "2026-12-01", to: "2026-12-11" });
  expect(periodRange("last_month", now)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
  expect(periodRange("last_3_months", now)).toEqual({ from: "2026-10-01", to: "2026-12-11" });
  expect(periodRange("this_year", now)).toEqual({ from: "2026-01-01", to: "2026-12-11" });
  expect(periodRange("last_month", new Date("2027-01-15T06:00:00Z"))).toEqual({ from: "2026-12-01", to: "2026-12-31" });
});

test("Money In vs Out: totals, net, months as bars, where it went; the period goes to the server", async () => {
  getMoneySummary.mockResolvedValue({
    data: {
      data: {
        totals: { moneyIn: 250000, moneyOut: 40000, net: 210000 },
        byMonth: [{ month: "2026-12", moneyIn: 250000, moneyOut: 40000, net: 210000 }],
        byCategory: [{ category: "fuel", label: "Fuel", total: 40000 }],
        byCustomer: [{ customerId: "k1", name: "Sharma Residence", moneyIn: 250000, moneyOut: 5000 }],
      },
    },
  });
  const screen = await render(<MoneyScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByText("₹2,10,000")).toBeTruthy());
  expect(screen.getAllByText("₹2,50,000").length).toBeGreaterThan(0);
  expect(screen.getByText("Fuel")).toBeTruthy();
  expect(screen.getByTestId("money-month-2026-12")).toBeTruthy();
  expect(screen.getByText("In ₹2,50,000 · Out ₹5,000")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("money-period-last_month"));
  await waitFor(() => expect(getMoneySummary).toHaveBeenLastCalledWith(periodRange("last_month")));
});

test("Payments: the period's total and each payment with the customer's name, read only", async () => {
  signedInAs("admin");
  listCustomers.mockResolvedValue({ data: { data: [{ _id: "k1", companyName: "Sharma Residence" }] } });
  listPayments.mockResolvedValue({
    data: { data: { items: [{ _id: "p1", customerId: "k1", amount: 125000, date: "2026-12-02", notes: "First part" }, { _id: "p2", customerId: null, manualClientName: "Walk-in", amount: 5000, date: "2026-12-01" }], total: 2 } },
  });
  const screen = await render(<PaymentsScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByText("Sharma Residence")).toBeTruthy());
  expect(screen.getByText("₹1,30,000")).toBeTruthy();
  expect(screen.getByText("Walk-in")).toBeTruthy();
  expect(listPayments).toHaveBeenCalledWith(periodRange("this_month"));

  await fireEvent.press(screen.getByTestId("payment-row-p1"));
  expect(navigation.navigate).toHaveBeenCalledWith("CustomerDetail", { customerId: "k1" });
  expect(screen.queryByText(/Record payment/)).toBeNull();
});

const CLAIM = { _id: "x1", kind: "claim", status: "approved", paidBackAt: null, amount: 1250, category: "fuel", categoryLabel: "Fuel", date: "2026-12-09", employeeId: { name: "Deepak" } };

test("Mark paid back asks first, showing the amount and the person", async () => {
  markExpensePaidBack.mockResolvedValue({ data: { data: {} } });
  const claims = { data: { items: [CLAIM] }, isLoading: false, error: null, refetch: jest.fn(async () => {}) };
  const screen = await render(<TeamClaimsSection claims={claims} canRecord />);

  await fireEvent.press(screen.getByTestId("team-claim-x1-paid-back"));
  expect(markExpensePaidBack).not.toHaveBeenCalled();
  expect(screen.getByText("Mark this claim paid back?")).toBeTruthy();
  expect(screen.getAllByText("₹1,250").length).toBe(2);

  await fireEvent.press(screen.getByTestId("team-claim-confirm-cancel"));
  expect(markExpensePaidBack).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByTestId("team-claim-x1-paid-back"));
  await fireEvent.press(screen.getByTestId("team-claim-confirm-yes"));
  await waitFor(() => expect(markExpensePaidBack).toHaveBeenCalledWith("x1"));
  expect(claims.refetch).toHaveBeenCalled();
});

test("Expenses for the office: everyone's with view_all, by what needs doing", async () => {
  signedInAs("admin");
  listExpenses.mockResolvedValue({
    data: { data: { items: [{ ...CLAIM, _id: "w1", status: "pending" }, CLAIM, { ...CLAIM, _id: "r1", status: "rejected" }], totals: { pending: 1250, approved: 1250, rejected: 1250, owedBack: 1250 } } },
  });
  const screen = await render(<ExpensesOfficeScreen navigation={navigation} />);

  await waitFor(() => expect(listExpenses).toHaveBeenCalledWith({ scope: "all" }));
  await waitFor(() => expect(screen.getByTestId("team-claim-w1")).toBeTruthy());
  expect(screen.queryByTestId("team-claim-x1")).toBeNull();

  await fireEvent.press(screen.getByTestId("expenses-view-owed"));
  expect(screen.getByTestId("team-claim-x1")).toBeTruthy();
  expect(screen.getByTestId("team-claim-x1-paid-back")).toBeTruthy();
});
