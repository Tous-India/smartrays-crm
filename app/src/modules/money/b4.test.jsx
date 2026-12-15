import fs from "fs";
import path from "path";
import { Linking } from "react-native";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import ProjectDetailScreen from "./screens/ProjectDetailScreen";
import ProjectEntryScreen from "./screens/ProjectEntryScreen";
import ProjectsScreen from "./screens/ProjectsScreen";
import PaymentsScreen from "./screens/PaymentsScreen";
import ExpensesOfficeScreen from "./screens/ExpensesOfficeScreen";
import MoneyScreen from "./screens/MoneyScreen";
import PayrollScreen from "../office/screens/PayrollScreen";
import { addProjectExpense, addProjectReceipt, getCustomerMoney, getMoneySummary, getProject, listExpenses, listPayments, listProjects } from "./api/moneyApi";
import { approveExpense, rejectExpense } from "../expenses/api/expenseApi";
import { getPayrollPeriods } from "../office/api/officeApi";
import { crmUrl } from "./crmLink";
import { hubItems, fieldTabKeys, fieldWorkExtras } from "../../navigation/tabs.config";
import { fieldRouteForNotification, rootRouteForNotification } from "../push/pushNavigation";
import { clearPermissionsCache } from "../../hooks/useMyPermissions";
import useSessionStore from "../../store/sessionStore";
import apiClient from "../../api/apiClient";

jest.mock("./api/moneyApi", () => ({
  addProjectReceipt: jest.fn(),
  addProjectExpense: jest.fn(),
  getCustomerMoney: jest.fn(),
  getMoneySummary: jest.fn(),
  getProject: jest.fn(),
  listExpenses: jest.fn(),
  listPayments: jest.fn(),
  listProjects: jest.fn(),
  markExpensePaidBack: jest.fn(),
}));
jest.mock("../expenses/api/expenseApi", () => ({ approveExpense: jest.fn(), rejectExpense: jest.fn() }));
// The camera itself is covered by the claim screen's tests.
jest.mock("../expenses/components/ReceiptCamera", () => {
  const { Text } = require("react-native");
  return ({ onTaken }) => (
    <>
      <Text testID="fake-camera" onPress={() => onTaken({ uri: "file:///proof.jpg", sizeBytes: 200000 })}>camera</Text>
      <Text testID="fake-camera-big" onPress={() => onTaken({ uri: "file:///big.jpg", sizeBytes: 4 * 1024 * 1024 + 1 })}>big</Text>
    </>
  );
});
jest.mock("../office/api/officeApi", () => ({ getPayrollPeriods: jest.fn() }));
jest.mock("../sales/api/salesApi", () => ({ listCustomers: jest.fn(() => Promise.resolve({ data: { data: [] } })) }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn() }));

/**
 * App parity B4 — money (2026-12-11): whatever a person may do with money in
 * the CRM, they can do on the phone — record money received and a project
 * expense, see payments by project and by customer, decide claims, read
 * payroll — with the web's permissions; what needs the big screen opens it.
 */
const navigation = { goBack: jest.fn(), navigate: jest.fn() };

const ACCOUNTANT = {
  customers: { view: true },
  projects: { view: true, create: true, edit: true },
  payments: { view: true, create: true, edit: true },
  expenses: { view: true, create: true, view_all: true, record: true, approve: true },
  payroll: { view: true, run: true },
};

function signedInAs(role, permissions = {}, id = "me1") {
  clearPermissionsCache();
  useSessionStore.setState({ user: { _id: id, role, name: "Asha" } });
  apiClient.defaults.adapter = async (config) => ({ status: 200, statusText: "200", headers: {}, config, data: { data: { role, permissions } } });
}

const PROJECT = {
  _id: "p1",
  name: "Sharma rooftop",
  status: "active",
  customerId: { _id: "k1", companyName: "Sharma Residence" },
  money: { base: 271000, lines: [], total: 300000, received: 180000, pending: 120000, expenses: 40000, profit: 140000, overdue: true, dueDate: "2026-12-01T00:00:00.000Z" },
  receipts: [],
  expenses: [],
};

beforeEach(() => jest.clearAllMocks());

describe("project detail: the money buttons follow the web's grants", () => {
  test("the accountant: Record receipt, Add expense, Edit project in CRM", async () => {
    signedInAs("accountant", ACCOUNTANT);
    getProject.mockResolvedValue({ data: { data: PROJECT } });
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    const screen = await render(<ProjectDetailScreen navigation={navigation} route={{ params: { projectId: "p1" } }} />);

    await waitFor(() => expect(screen.getByTestId("project-record-receipt")).toBeTruthy());
    await fireEvent.press(screen.getByTestId("project-record-receipt"));
    expect(navigation.navigate).toHaveBeenCalledWith("ProjectEntry", { projectId: "p1", kind: "receipt", projectName: "Sharma rooftop" });
    await fireEvent.press(screen.getByTestId("project-add-expense"));
    expect(navigation.navigate).toHaveBeenCalledWith("ProjectEntry", { projectId: "p1", kind: "expense", projectName: "Sharma rooftop" });

    await fireEvent.press(screen.getByTestId("project-edit-in-crm"));
    expect(openURL).toHaveBeenCalledWith("https://web.test/projects/p1");
    openURL.mockRestore();
  });

  test("payments.create alone: Record receipt only", async () => {
    signedInAs("manager", { projects: { view: true }, payments: { view: true, create: true } });
    getProject.mockResolvedValue({ data: { data: PROJECT } });
    const screen = await render(<ProjectDetailScreen navigation={navigation} route={{ params: { projectId: "p1" } }} />);

    await waitFor(() => expect(screen.getByTestId("project-record-receipt")).toBeTruthy());
    expect(screen.queryByTestId("project-add-expense")).toBeNull();
    expect(screen.queryByTestId("project-edit-in-crm")).toBeNull();
  });
});

describe("a payment's method, reference and proof", () => {
  const PAID = { amount: 900, date: "2026-12-11T00:00:00.000Z", paymentMode: "cheque", referenceNo: "000123", hasProof: true, proofUrl: "https://signed.test/x.pdf" };
  const OLD = { _id: "old", amount: 700, date: "2026-07-11T00:00:00.000Z", manualClientName: "Walk-in" };

  test("on the Payments rows; an older payment without them still shows", async () => {
    signedInAs("accountant", ACCOUNTANT);
    listPayments.mockResolvedValue({ data: { data: { items: [{ _id: "pay1", manualClientName: "Sharma", ...PAID }, OLD], total: 2 } } });
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    const screen = await render(<PaymentsScreen navigation={navigation} />);

    expect(await screen.findByText(/Cheque · 000123/)).toBeTruthy();
    expect(screen.getByText("Walk-in")).toBeTruthy();
    expect(screen.queryByTestId("payment-proof-old")).toBeNull();
    await fireEvent.press(screen.getByTestId("payment-proof-pay1"));
    expect(openURL).toHaveBeenCalledWith("https://signed.test/x.pdf");
    openURL.mockRestore();
  });

  test("on the project's receipts", async () => {
    signedInAs("accountant", ACCOUNTANT);
    getProject.mockResolvedValue({ data: { data: { ...PROJECT, receipts: [{ _id: "r1", ...PAID }] } } });
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    const screen = await render(<ProjectDetailScreen navigation={navigation} route={{ params: { projectId: "p1" } }} />);
    expect(await screen.findByText(/Cheque · 000123/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId("payment-proof-r1"));
    expect(openURL).toHaveBeenCalledWith("https://signed.test/x.pdf");
    openURL.mockRestore();
  });
});

describe("Record receipt / Add expense", () => {
  const receiptRoute = { params: { projectId: "p1", kind: "receipt", projectName: "Sharma rooftop" } };

  test("receipt: says what is missing, asks first, then sends once and goes back", async () => {
    addProjectReceipt.mockResolvedValue({ data: { data: PROJECT } });
    const screen = await render(<ProjectEntryScreen navigation={navigation} route={receiptRoute} />);

    await fireEvent.press(screen.getByTestId("project-entry-submit"));
    expect(screen.getByText("Enter the amount, e.g. 450")).toBeTruthy();
    expect(screen.getByText("Pick how it was paid")).toBeTruthy();
    expect(addProjectReceipt).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId("project-entry-amount"), "50,000");
    await fireEvent.press(screen.getByTestId("project-entry-mode-cheque"));
    await fireEvent.changeText(screen.getByTestId("project-entry-notes"), "  Second part  ");
    await fireEvent.press(screen.getByTestId("project-entry-submit"));

    // The "Sure?" sheet: the amount large, the project and the mode.
    expect(screen.getByText("Record this receipt?")).toBeTruthy();
    expect(screen.getByText("₹50,000")).toBeTruthy();
    expect(screen.getAllByText("Cheque").length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId("project-entry-confirm-cancel"));
    expect(addProjectReceipt).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId("project-entry-submit"));
    await fireEvent.press(screen.getByTestId("project-entry-confirm-yes"));
    await waitFor(() => expect(addProjectReceipt).toHaveBeenCalledTimes(1));
    const [projectId, body] = addProjectReceipt.mock.calls[0];
    expect(projectId).toBe("p1");
    expect(body).toEqual({ amount: 50000, date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), paymentMode: "cheque", notes: "Second part" });
    expect(addProjectReceipt.mock.calls[0][2]).toEqual({ requestKey: expect.any(String) });
    expect(navigation.goBack).toHaveBeenCalled();
  });

  // Owner, 15 Dec 2026: the reference no. and a proof photo, as on the web.
  test("receipt: the reference no. and a proof photo go with it; nothing typed is lost to the camera", async () => {
    addProjectReceipt.mockResolvedValue({ data: { data: PROJECT } });
    const screen = await render(<ProjectEntryScreen navigation={navigation} route={receiptRoute} />);
    await fireEvent.changeText(screen.getByTestId("project-entry-amount"), "900");
    await fireEvent.press(screen.getByTestId("project-entry-mode-upi"));
    await fireEvent.changeText(screen.getByTestId("project-entry-reference"), " UTR900 ");
    await fireEvent.press(screen.getByTestId("project-entry-proof"));
    await fireEvent.press(screen.getByTestId("fake-camera"));
    expect(screen.getByTestId("project-entry-proof-image")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("project-entry-submit"));
    await fireEvent.press(screen.getByTestId("project-entry-confirm-yes"));
    await waitFor(() => expect(addProjectReceipt).toHaveBeenCalledTimes(1));
    expect(addProjectReceipt.mock.calls[0][1]).toEqual(expect.objectContaining({ amount: 900, referenceNo: "UTR900", proofUri: "file:///proof.jpg" }));
  });

  test("receipt: a proof over 4 MB is refused with the reason, never sent", async () => {
    const screen = await render(<ProjectEntryScreen navigation={navigation} route={receiptRoute} />);
    await fireEvent.press(screen.getByTestId("project-entry-proof"));
    await fireEvent.press(screen.getByTestId("fake-camera-big"));
    expect(screen.getByText("The photo is too big (4 MB at most). Take it again.")).toBeTruthy();
    expect(screen.queryByTestId("project-entry-proof-image")).toBeNull();

    await fireEvent.press(screen.getByTestId("project-entry-proof"));
    await fireEvent.press(screen.getByTestId("fake-camera"));
    expect(screen.getByTestId("project-entry-proof-image")).toBeTruthy();
    expect(screen.queryByText("The photo is too big (4 MB at most). Take it again.")).toBeNull();
  });

  // Audit 15 Dec 2026: the first answer can be lost after the money was saved.
  test("receipt: Save again after a lost answer sends the same key", async () => {
    addProjectReceipt
      .mockImplementationOnce(() => Promise.reject(Object.assign(new Error("Network Error"), { request: {} })))
      .mockResolvedValueOnce({ data: { data: PROJECT } });
    const screen = await render(<ProjectEntryScreen navigation={navigation} route={receiptRoute} />);
    await fireEvent.changeText(screen.getByTestId("project-entry-amount"), "1000");
    await fireEvent.press(screen.getByTestId("project-entry-mode-cash"));
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      await fireEvent.press(screen.getByTestId("project-entry-submit"));
      await fireEvent.press(screen.getByTestId("project-entry-confirm-yes"));
      await waitFor(() => expect(addProjectReceipt).toHaveBeenCalledTimes(attempt));
    }
    const [first, second] = addProjectReceipt.mock.calls.map((call) => call[2].requestKey);
    expect(second).toBe(first);
  });

  test("expense: no reference or proof; sent with a key too", async () => {
    addProjectExpense.mockResolvedValue({ data: { data: PROJECT } });
    const screen = await render(<ProjectEntryScreen navigation={navigation} route={{ params: { projectId: "p1", kind: "expense" } }} />);
    expect(screen.queryByTestId("project-entry-reference")).toBeNull();
    expect(screen.queryByTestId("project-entry-proof")).toBeNull();
    await fireEvent.changeText(screen.getByTestId("project-entry-amount"), "500");
    await fireEvent.press(screen.getByTestId("project-entry-mode-cash"));
    await fireEvent.press(screen.getByTestId("project-entry-category-material"));
    await fireEvent.press(screen.getByTestId("project-entry-submit"));
    await fireEvent.press(screen.getByTestId("project-entry-confirm-yes"));
    await waitFor(() => expect(addProjectExpense).toHaveBeenCalledTimes(1));
    expect(addProjectExpense.mock.calls[0][2]).toEqual({ requestKey: expect.any(String) });
  });

  test("expense: the category is required; paid to goes with it", async () => {
    addProjectExpense.mockResolvedValue({ data: { data: PROJECT } });
    const screen = await render(<ProjectEntryScreen navigation={navigation} route={{ params: { projectId: "p1", kind: "expense" } }} />);

    await fireEvent.changeText(screen.getByTestId("project-entry-amount"), "12000");
    await fireEvent.press(screen.getByTestId("project-entry-mode-upi"));
    await fireEvent.press(screen.getByTestId("project-entry-submit"));
    expect(screen.getByText("Pick what it was for")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("project-entry-category-material"));
    await fireEvent.changeText(screen.getByTestId("project-entry-paid-to"), "Solar Mart");
    await fireEvent.press(screen.getByTestId("project-entry-submit"));
    expect(screen.getByText("Add this expense?")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("project-entry-confirm-yes"));

    await waitFor(() => expect(addProjectExpense).toHaveBeenCalledTimes(1));
    expect(addProjectExpense.mock.calls[0][1]).toEqual(expect.objectContaining({ amount: 12000, paymentMode: "upi", category: "material", paidTo: "Solar Mart" }));
    expect(addProjectReceipt).not.toHaveBeenCalled();
  });

  test("a refusal from the server stays on the form, in the server's words", async () => {
    addProjectReceipt.mockRejectedValue({ response: { status: 403, data: { message: "You do not have permission to do this" } } });
    const screen = await render(<ProjectEntryScreen navigation={navigation} route={receiptRoute} />);

    await fireEvent.changeText(screen.getByTestId("project-entry-amount"), "1000");
    await fireEvent.press(screen.getByTestId("project-entry-mode-cash"));
    await fireEvent.press(screen.getByTestId("project-entry-submit"));
    await fireEvent.press(screen.getByTestId("project-entry-confirm-yes"));

    await waitFor(() => expect(screen.getByTestId("project-entry-error")).toBeTruthy());
    expect(navigation.goBack).not.toHaveBeenCalled();
  });
});

test("projects list: 'New project in CRM' with projects.create, none without", async () => {
  listProjects.mockResolvedValue({ data: { data: [] } });
  signedInAs("accountant", ACCOUNTANT);
  const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  const screen = await render(<ProjectsScreen navigation={navigation} />);
  await waitFor(() => expect(screen.getByTestId("projects-new-in-crm")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("projects-new-in-crm"));
  expect(openURL).toHaveBeenCalledWith("https://web.test/projects");
  openURL.mockRestore();
  await screen.unmount();

  signedInAs("manager", { projects: { view: true }, payments: { view: true } });
  const other = await render(<ProjectsScreen navigation={navigation} />);
  await waitFor(() => expect(listProjects).toHaveBeenCalled());
  await waitFor(() => expect(other.getByText("No ongoing projects.")).toBeTruthy());
  expect(other.queryByTestId("projects-new-in-crm")).toBeNull();
});

describe("Payments: by project and by customer", () => {
  test("by project: the server's project money; a card opens the project", async () => {
    signedInAs("accountant", ACCOUNTANT);
    listPayments.mockResolvedValue({ data: { data: { items: [], total: 0 } } });
    listProjects.mockResolvedValue({ data: { data: [PROJECT] } });
    const screen = await render(<PaymentsScreen navigation={navigation} />);

    await fireEvent.press(screen.getByTestId("payments-view-projects"));
    await waitFor(() => expect(screen.getByTestId("project-card-p1")).toBeTruthy());
    expect(listProjects).toHaveBeenCalledWith({ status: "ongoing" });
    expect(screen.getByTestId("project-overdue-p1")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("project-card-p1"));
    expect(navigation.navigate).toHaveBeenCalledWith("ProjectDetail", { projectId: "p1" });
  });

  test("by customer: sums from the server, overdue tagged, earlier payments, a tap opens the customer", async () => {
    signedInAs("accountant", ACCOUNTANT);
    listPayments.mockResolvedValue({ data: { data: { items: [], total: 0 } } });
    getCustomerMoney.mockResolvedValue({
      data: {
        data: [
          { customerId: "k1", name: "Sharma Residence", projects: 2, total: 500000, received: 200000, pending: 300000, expenses: 50000, profit: 150000, overdue: true, earlierPayments: 25000, earlierPaymentCount: 1 },
          { customerId: "k2", name: "Nobody Yet", projects: 0, total: 0, received: 0, pending: 0, expenses: 0, profit: 0, overdue: false, earlierPayments: 0, earlierPaymentCount: 0 },
        ],
      },
    });
    const screen = await render(<PaymentsScreen navigation={navigation} />);

    await fireEvent.press(screen.getByTestId("payments-view-customers"));
    await waitFor(() => expect(screen.getByTestId("customer-money-k1")).toBeTruthy());
    expect(screen.getByText("₹5,00,000")).toBeTruthy();
    expect(screen.getByText("₹3,00,000")).toBeTruthy();
    expect(screen.getByText("Overdue")).toBeTruthy();
    expect(screen.getByText("Earlier payments (before projects): ₹25,000 in 1")).toBeTruthy();
    // A customer with no project money waits for a search.
    expect(screen.queryByTestId("customer-money-k2")).toBeNull();
    await fireEvent.changeText(screen.getByTestId("payments-customer-search"), "nobody");
    expect(screen.getByTestId("customer-money-k2")).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId("payments-customer-search"), "");

    await fireEvent.press(screen.getByTestId("customer-money-k1"));
    expect(navigation.navigate).toHaveBeenCalledWith("CustomerDetail", { customerId: "k1" });
  });
});

describe("Claims: the accountant decides, as on the web", () => {
  const claim = (id, employeeId, extra = {}) => ({ _id: id, kind: "claim", status: "pending", amount: 900, category: "fuel_travel", date: "2026-12-09", employeeId: { _id: employeeId, name: `P ${id}` }, ...extra });

  test("Approve / Reject on someone else's waiting claim, never on your own; Reject needs a reason", async () => {
    signedInAs("accountant", ACCOUNTANT, "me1");
    listExpenses.mockResolvedValue({ data: { data: { items: [claim("c1", "u2"), claim("c2", "me1")], totals: { pending: 1800 } } } });
    approveExpense.mockResolvedValue({ data: { data: {} } });
    rejectExpense.mockResolvedValue({ data: { data: {} } });
    const screen = await render(<ExpensesOfficeScreen navigation={navigation} />);

    await waitFor(() => expect(screen.getByTestId("team-claim-c1-approve")).toBeTruthy());
    expect(screen.getByText("Claims")).toBeTruthy();
    expect(listExpenses).toHaveBeenCalledWith({ scope: "all" });
    expect(screen.queryByTestId("team-claim-c2-approve")).toBeNull();
    expect(screen.queryByTestId("team-claim-c2-reject")).toBeNull();

    await fireEvent.press(screen.getByTestId("team-claim-c1-approve"));
    await fireEvent.press(screen.getByTestId("team-claim-confirm-yes"));
    await waitFor(() => expect(approveExpense).toHaveBeenCalledWith("c1"));

    await fireEvent.press(screen.getByTestId("team-claim-c1-reject"));
    await fireEvent.changeText(screen.getByTestId("team-claim-c1-reason"), "Receipt not readable");
    await fireEvent.press(screen.getByTestId("team-claim-c1-reject-confirm"));
    await waitFor(() => expect(rejectExpense).toHaveBeenCalledWith("c1", "Receipt not readable"));
  });

  test("an admin may decide their own claim (the web's rule)", async () => {
    signedInAs("admin", {}, "me1");
    listExpenses.mockResolvedValue({ data: { data: { items: [claim("c1", "u2"), claim("c2", "me1")], totals: { pending: 1800 } } } });
    const screen = await render(<ExpensesOfficeScreen navigation={navigation} />);

    await waitFor(() => expect(screen.getByTestId("team-claim-c1-approve")).toBeTruthy());
    expect(screen.getByTestId("team-claim-c2-approve")).toBeTruthy();
  });
});

test("Money In vs Out: In and Out are KPI cards with the server's totals", async () => {
  getMoneySummary.mockResolvedValue({ data: { data: { totals: { moneyIn: 250000, moneyOut: 40000, net: 210000 }, byMonth: [], byCategory: [], byCustomer: [] } } });
  const screen = await render(<MoneyScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByTestId("money-in-value")).toBeTruthy());
  expect(screen.getByTestId("money-in-value").props.children).toBe("₹2,50,000");
  expect(screen.getByTestId("money-out-value").props.children).toBe("₹40,000");
});

describe("Payroll for the accountant's field app", () => {
  test("the Money tab lists Payroll for payroll.run, and the field stack registers its screens", () => {
    expect(hubItems("fieldMoney", ACCOUNTANT).map((item) => item.key)).toEqual(["payments", "expenses", "money", "projects", "payroll"]);
    expect(hubItems("fieldMoney", { ...ACCOUNTANT, payroll: { view: true } }).map((item) => item.key)).not.toContain("payroll");
    // 2026-12-12: the same five tabs for everyone; the money screens are rows of Work.
    expect(fieldTabKeys("accountant", ACCOUNTANT)).toEqual(["home", "work", "leave", "messages", "me"]);
    expect(fieldWorkExtras("accountant", ACCOUNTANT).map((item) => item.key)).toContain("payroll");

    const source = fs.readFileSync(path.join(__dirname, "../../navigation/EmployeeNavigator.jsx"), "utf8");
    ["PAYROLL_OFFICE", "PAYROLL_MONTH", "PROJECT_ENTRY"].forEach((name) => expect(source).toContain(`name={SCREENS.${name}}`));
    const office = fs.readFileSync(path.join(__dirname, "../../navigation/ManagerNavigator.jsx"), "utf8");
    expect(office).toContain("name={SCREENS.PROJECT_ENTRY}");
  });

  test("read only on the phone; running or approving opens the CRM", async () => {
    getPayrollPeriods.mockResolvedValue({ data: { data: { rows: [], years: [2026] } } });
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    const screen = await render(<PayrollScreen navigation={navigation} />);

    await waitFor(() => expect(screen.getByTestId("payroll-open-in-crm")).toBeTruthy());
    await fireEvent.press(screen.getByTestId("payroll-open-in-crm"));
    expect(openURL).toHaveBeenCalledWith("https://web.test/payroll");
    openURL.mockRestore();
  });
});

test("the CRM address is built from WEB_APP_URL", () => {
  expect(crmUrl("projects/p1")).toBe("https://web.test/projects/p1");
  expect(crmUrl("/payroll")).toBe("https://web.test/payroll");
});

test("a payment-due tap opens the project (or the list without an id), in both apps", () => {
  expect(rootRouteForNotification({ type: "project_payment_due", id: "p9" }, "admin")).toEqual({ name: "ProjectDetail", params: { projectId: "p9" } });
  expect(rootRouteForNotification({ type: "project_payment_due" }, "manager")).toEqual({ name: "Projects", params: undefined });
  expect(fieldRouteForNotification({ type: "project_payment_due", id: "p9" })).toEqual({ name: "ProjectDetail", params: { projectId: "p9" } });
  expect(fieldRouteForNotification({ type: "project_payment_due" })).toEqual({ name: "Projects" });
});
