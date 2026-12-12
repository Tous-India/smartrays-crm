import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ExpensesPage from "./ExpensesPage";
import MoneyInOutView from "./MoneyInOutView";
import useSessionStore from "../../../store/sessionStore";
import * as expenseApi from "../api/expenseApi";

const mockMessage = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }));
vi.mock("antd", async (importOriginal) => {
  const actual = await importOriginal();
  actual.App.useApp = () => ({ message: mockMessage, modal: actual.Modal });
  return { ...actual, message: mockMessage };
});
vi.mock("../api/expenseApi", () => ({
  listExpenses: vi.fn(),
  getExpense: vi.fn(),
  getLinkOptions: vi.fn(),
  getMoneySummary: vi.fn(),
  submitClaim: vi.fn(),
  recordExpense: vi.fn(),
  approveExpense: vi.fn(),
  rejectExpense: vi.fn(),
  markPaidBack: vi.fn(),
  deleteExpense: vi.fn(),
}));
vi.mock("../../../services/reportApi", () => ({ generateReport: vi.fn(), triggerBlobDownload: vi.fn() }));

const EMPLOYEE = { _id: "emp-1", name: "Deepak", role: "employee", managerId: "mgr-1", permissions: { expenses: { view: true, create: true } } };
const MANAGER = {
  _id: "mgr-1",
  name: "Sandeep",
  role: "manager",
  permissions: { expenses: { view: true, create: true, view_team: true, approve: true } },
};
const ADMIN = { _id: "adm-1", name: "Vinay", role: "admin", permissions: {} };

const CLAIM = {
  _id: "x1",
  kind: "claim",
  status: "pending",
  date: "2026-12-05T00:00:00.000Z",
  amount: 450,
  category: "fuel_travel",
  categoryLabel: "Fuel / Travel",
  paymentMode: "upi",
  paymentModeLabel: "UPI",
  paidTo: "HP petrol pump",
  employeeId: { _id: "emp-1", name: "Deepak" },
  recordedBy: { _id: "emp-1", name: "Deepak" },
  hasReceipt: true,
  receiptUrl: "https://signed.test/receipt.jpg",
};

function renderPage(path = "/expenses") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/expenses" element={<ExpensesPage />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  expenseApi.listExpenses.mockResolvedValue({ data: { data: { items: [CLAIM], total: 1, totals: { approved: 0, pending: 450, owedBack: 0 } } } });
  expenseApi.getLinkOptions.mockResolvedValue({ data: { data: { customers: [{ _id: "c1", name: "Sharma Residence" }], projects: [] } } });
  expenseApi.getMoneySummary.mockResolvedValue({
    data: {
      data: {
        totals: { moneyIn: 105000, moneyOut: 40500, net: 64500 },
        moneyInBreakdown: { projectReceipts: 100000, otherPayments: 5000 },
        byMonth: [{ month: "2026-12", moneyIn: 5000, moneyOut: 40000, net: -35000 }],
        byCategory: [{ category: "material", label: "Material", total: 40000, count: 1 }],
        byCustomer: [{ customerId: "c1", name: "Sharma Residence", moneyIn: 100000, moneyOut: 40500, net: 59500 }],
        byProject: [],
      },
    },
  });
});

describe("ExpensesPage — what each role sees", () => {
  it("an employee: only My claims, and a Claim button", async () => {
    useSessionStore.setState({ user: EMPLOYEE });
    renderPage();

    expect(await screen.findByRole("tab", { name: "My claims" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Team claims" })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Money In vs Out" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Claim an expense/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Record company expense/ })).not.toBeInTheDocument();
    await waitFor(() => expect(expenseApi.listExpenses).toHaveBeenCalledWith(expect.objectContaining({ scope: "own" })));
  });

  it("a manager: Team claims first, waiting ones only, then My claims", async () => {
    useSessionStore.setState({ user: MANAGER });
    renderPage();

    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Team claims", "My claims"]);
    await waitFor(() =>
      expect(expenseApi.listExpenses).toHaveBeenCalledWith(expect.objectContaining({ scope: "team", status: "pending" }))
    );
  });

  // Owner, Part 3 (2026-12-11): the general Expenses tab is gone — this page
  // is staff claims only; company spending goes inside a project, and Money
  // In vs Out moved to Payments.
  it("the admin: All claims only, no company expense button, and it asks for claims only", async () => {
    useSessionStore.setState({ user: ADMIN });
    renderPage();

    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["All claims"]);
    expect(screen.getByRole("heading", { name: "Claims" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Record company expense/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Claim an expense/ })).not.toBeInTheDocument();
    await waitFor(() => expect(expenseApi.listExpenses).toHaveBeenCalledWith(expect.objectContaining({ scope: "all", kind: "claim" })));
  });

  it("someone with no expense grant is told so", () => {
    useSessionStore.setState({ user: { _id: "c", role: "customer", permissions: {} } });
    renderPage();
    expect(screen.getByText("Not authorized")).toBeInTheDocument();
  });
});

describe("Money In vs Out", () => {
  it("shows In, Out and Net, by month and customer", async () => {
    useSessionStore.setState({ user: ADMIN });
    render(<MoneyInOutView />);

    const totals = await screen.findByTestId("money-totals");
    expect(within(totals).getByText("₹1,05,000")).toBeInTheDocument();
    expect(within(totals).getByText("₹40,500")).toBeInTheDocument();
    expect(within(totals).getByText("₹64,500")).toBeInTheDocument();
    expect(screen.getByText("Dec 2026")).toBeInTheDocument();
    // A losing month reads -₹35,000, not ₹-35,000.
    expect(screen.getByText("-₹35,000")).toBeInTheDocument();
    expect(screen.getByText("Sharma Residence")).toBeInTheDocument();
  });

  // Owner, 2026-12-12: Money In includes the older payments with no project,
  // shown as "Other payments" in the breakdown.
  it("breaks Money In down into project receipts and other payments", async () => {
    useSessionStore.setState({ user: ADMIN });
    render(<MoneyInOutView />);

    const source = await screen.findByTestId("money-in-source");
    expect(within(source).getByText("Project receipts")).toBeInTheDocument();
    expect(within(source).getByText("₹1,00,000")).toBeInTheDocument();
    expect(within(source).getByText("Other payments")).toBeInTheDocument();
    expect(within(source).getByText("₹5,000")).toBeInTheDocument();
  });
});

describe("claiming an expense", () => {
  async function fillClaim(user) {
    await user.click(screen.getByRole("button", { name: /Claim an expense/ }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Amount (₹)"), "450");
    await user.click(within(dialog).getByLabelText("Category"));
    await user.click(await screen.findByTitle("Fuel / Travel"));
    return dialog;
  }

  it("will not send without a receipt photo, and says so", async () => {
    const user = userEvent.setup();
    useSessionStore.setState({ user: EMPLOYEE });
    renderPage();
    const dialog = await fillClaim(user);

    await user.click(within(dialog).getByRole("button", { name: "Send for approval" }));

    expect(await within(dialog).findByText("Add a photo of the receipt.")).toBeInTheDocument();
    expect(expenseApi.submitClaim).not.toHaveBeenCalled();
  });

  it("sends the claim with the photo", async () => {
    const user = userEvent.setup();
    useSessionStore.setState({ user: EMPLOYEE });
    expenseApi.submitClaim.mockResolvedValue({ data: { data: CLAIM } });
    renderPage();
    const dialog = await fillClaim(user);

    const photo = new File(["jpeg"], "receipt.jpg", { type: "image/jpeg" });
    await user.upload(dialog.querySelector('input[type="file"]'), photo);
    await user.click(within(dialog).getByRole("button", { name: "Send for approval" }));

    await waitFor(() => expect(expenseApi.submitClaim).toHaveBeenCalledTimes(1));
    const [values, file] = expenseApi.submitClaim.mock.calls[0];
    expect(values).toMatchObject({ amount: 450, category: "fuel_travel", paymentMode: "cash" });
    expect(values.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(file).toBe(photo);
    expect(mockMessage.success).toHaveBeenCalledWith("Claim sent for approval");
  });

  it("shows the server's refusal in plain words", async () => {
    const user = userEvent.setup();
    useSessionStore.setState({ user: EMPLOYEE });
    expenseApi.submitClaim.mockRejectedValue({ response: { data: { message: "The date cannot be in the future." } } });
    renderPage();
    const dialog = await fillClaim(user);
    await user.upload(dialog.querySelector('input[type="file"]'), new File(["jpeg"], "r.jpg", { type: "image/jpeg" }));
    await user.click(within(dialog).getByRole("button", { name: "Send for approval" }));

    await waitFor(() => expect(mockMessage.error).toHaveBeenCalledWith("The date cannot be in the future."));
  });
});

describe("deciding a claim", () => {
  it("the manager opens a team claim, sees the receipt, and approves", async () => {
    const user = userEvent.setup();
    useSessionStore.setState({ user: MANAGER });
    expenseApi.approveExpense.mockResolvedValue({});
    expenseApi.getExpense.mockResolvedValue({ data: { data: { ...CLAIM, status: "approved", decidedBy: { name: "Sandeep" } } } });
    renderPage();

    await user.click(await screen.findByText("HP petrol pump"));
    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).getByAltText("Receipt")).toHaveAttribute("src", "https://signed.test/receipt.jpg");

    await user.click(within(drawer).getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(expenseApi.approveExpense).toHaveBeenCalledWith("x1"));
  });

  it("rejecting needs a reason", async () => {
    const user = userEvent.setup();
    useSessionStore.setState({ user: MANAGER });
    expenseApi.rejectExpense.mockResolvedValue({});
    expenseApi.getExpense.mockResolvedValue({ data: { data: CLAIM } });
    renderPage();

    await user.click(await screen.findByText("HP petrol pump"));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Reject" }));
    const ask = await screen.findByText(/Say why, so Deepak know what to fix/);
    const modal = ask.closest(".ant-modal");
    const confirm = within(modal).getByRole("button", { name: "Reject" });
    expect(confirm).toBeDisabled();

    await user.type(within(modal).getByRole("textbox"), "Receipt is unreadable");
    await user.click(confirm);
    await waitFor(() => expect(expenseApi.rejectExpense).toHaveBeenCalledWith("x1", "Receipt is unreadable"));
  });

  it("no Approve button on the manager's own claim", async () => {
    const user = userEvent.setup();
    useSessionStore.setState({ user: MANAGER });
    const own = { ...CLAIM, paidTo: "Own trip", employeeId: { _id: "mgr-1", name: "Sandeep" } };
    expenseApi.listExpenses.mockResolvedValue({ data: { data: { items: [own], total: 1, totals: {} } } });
    renderPage();

    await user.click(await screen.findByText("Own trip"));
    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: "Withdraw claim" })).toBeInTheDocument();
  });
});
