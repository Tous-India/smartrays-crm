import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import useSessionStore from "../../../store/sessionStore";
import * as projectApi from "../api/projectApi";
import ProjectsPage from "./ProjectsPage";
import ProjectDetailView from "./ProjectDetailView";
import PaymentsPage from "../../../pages/PaymentsPage";
import { gstBreakup } from "../projectMoney";

const mockMessage = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("antd", async (importOriginal) => {
  const actual = await importOriginal();
  actual.App.useApp = () => ({ message: mockMessage });
  return actual;
});

vi.mock("../api/projectApi", () => ({
  listProjects: vi.fn(),
  getProject: vi.fn(),
  createProject: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
  addProjectReceipt: vi.fn(),
  addProjectExpense: vi.fn(),
  getCustomerMoney: vi.fn(),
}));

vi.mock("../../../hooks/useUserDirectory", () => ({
  default: () => ({ users: [{ _id: "pm-1", name: "Priya PM", role: "manager" }] }),
  useUserDirectory: () => ({ users: [{ _id: "pm-1", name: "Priya PM", role: "manager" }] }),
}));

vi.mock("../../payment/hooks/useCustomerDirectory", () => ({
  default: () => ({ customers: [{ _id: "c-1", companyName: "Sharma Farm" }] }),
  useCustomerDirectory: () => ({ customers: [{ _id: "c-1", companyName: "Sharma Farm" }] }),
}));

// The "All payments" and Money tabs are covered by their own tests.
// Audit 15 Dec 2026: the projects list as an Excel/PDF file.
const mockReportApi = vi.hoisted(() => ({
  generateReport: vi.fn(() => Promise.resolve({ data: new Blob(["x"]) })),
  triggerBlobDownload: vi.fn(),
}));
vi.mock("../../../services/reportApi", () => mockReportApi);

vi.mock("../../payment/components/PaymentsListPage", () => ({ default: () => <div>all payments list</div> }));
vi.mock("../../expense/components/MoneyInOutView", () => ({ default: () => <div>money in vs out</div> }));

const ADMIN = { _id: "admin", role: "admin", permissions: {} };
const ACCOUNTANT = {
  _id: "acc",
  role: "accountant",
  permissions: {
    projects: { view: true, create: true, edit: true },
    payments: { view: true, create: true, edit: true },
    expenses: { view: true, view_all: true, record: true },
  },
};
const EMPLOYEE = { _id: "emp", role: "employee", permissions: { projects: { view: true } } };

const MONEY = {
  base: 100000,
  lines: [
    { label: "70% at 5%", base: 70000, tax: 3500 },
    { label: "30% at 18%", base: 30000, tax: 5400 },
  ],
  gstTotal: 8900,
  total: 108900,
  received: 60000,
  expenses: 15000,
  pending: 48900,
  dueDate: "2026-12-10T00:00:00.000Z",
  overdue: true,
  profit: 45000,
};
const PROJECT = {
  _id: "p-1",
  name: "10 kW rooftop",
  site: "Hisar",
  systemSizeKw: 10,
  status: "active",
  customerId: { _id: "c-1", companyName: "Sharma Farm" },
  projectManagerId: { _id: "pm-1", name: "Priya PM" },
  salesPersonId: { _id: "s-1", name: "Sunil" },
  baseAmount: 100000,
  gst: { mode: "split", splitLowPercent: 70, lowRate: 5, highRate: 18 },
  money: MONEY,
  receipts: [{ _id: "r-1", date: "2026-12-11", amount: 60000, paymentMode: "upi" }],
  expenses: [{ _id: "e-1", date: "2026-12-11", amount: 15000, category: "material", paidTo: "Panel shop" }],
};

function renderAt(path, element, routePath) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={routePath} element={element} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  projectApi.listProjects.mockResolvedValue({ data: { data: [PROJECT] } });
  projectApi.getProject.mockResolvedValue({ data: { data: PROJECT } });
  projectApi.addProjectReceipt.mockResolvedValue({ data: { data: PROJECT } });
  projectApi.getCustomerMoney.mockResolvedValue({
    data: {
      data: [
        { customerId: "c-1", name: "Sharma Farm", projects: 1, total: 108900, received: 60000, pending: 48900, profit: 45000, overdue: true, earlierPayments: 0, earlierPaymentCount: 0 },
        { customerId: "c-2", name: "Old Customer", projects: 0, total: 0, received: 0, pending: 0, profit: 0, overdue: false, earlierPayments: 7000, earlierPaymentCount: 1 },
      ],
    },
  });
});

describe("GST preview arithmetic (web copy)", () => {
  it("matches the server: default split and a single rate", () => {
    expect(gstBreakup(100000).total).toBe(108900);
    expect(gstBreakup(100000, { mode: "single", rate: 18 }).total).toBe(118000);
  });
});

describe("Projects page", () => {
  it("shows ongoing projects as cards with their money, and an overdue due date", async () => {
    useSessionStore.setState({ user: ADMIN });
    renderAt("/projects", <ProjectsPage />, "/projects");

    const card = await screen.findByTestId("project-card-p-1");
    expect(card.parentElement).toHaveClass("grid-cols-1");
    expect(card).toHaveTextContent("Sharma Farm · Hisar · 10 kW");
    expect(card).toHaveTextContent("₹1,08,900");
    expect(card).toHaveTextContent("₹48,900");
    expect(card).toHaveTextContent("Overdue since 10 Dec 2026");
    expect(projectApi.listProjects).toHaveBeenCalledWith({ status: "ongoing" });
  });

  it("the new project form previews GST with the 70/30 split", async () => {
    const user = userEvent.setup();
    useSessionStore.setState({ user: ACCOUNTANT });
    renderAt("/projects", <ProjectsPage />, "/projects");

    await user.click(await screen.findByTestId("new-project"));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByTestId("project-base-amount").querySelector("input") || within(dialog).getByTestId("project-base-amount"), "100000");
    await waitFor(() => expect(within(dialog).getByTestId("gst-preview")).toHaveTextContent("₹1,08,900"));
    expect(within(dialog).getByTestId("gst-preview")).toHaveTextContent("70% at 5% on ₹70,000");
  }, 60000);

  it("downloads the projects shown, with the same filters, as a report", async () => {
    const user = userEvent.setup();
    useSessionStore.setState({ user: ACCOUNTANT });
    renderAt("/projects", <ProjectsPage />, "/projects");

    await screen.findByTestId("project-card-p-1");
    await user.click(screen.getByRole("button", { name: /download/i }));

    await waitFor(() =>
      expect(mockReportApi.generateReport).toHaveBeenCalledWith({ module: "projects", filters: { status: "ongoing" }, format: "xlsx" })
    );
  });

  // Audit 15 Dec 2026: projects made from a contract have no amount yet and
  // read "Total ₹0, Pending ₹0" as if fully paid.
  it("says the amount is not set on a project without one, instead of ₹0", async () => {
    projectApi.listProjects.mockResolvedValue({
      data: { data: [{ ...PROJECT, _id: "p-2", baseAmount: undefined, money: { ...MONEY, base: 0, total: 0, pending: 0, received: 0, overdue: false } }] },
    });
    useSessionStore.setState({ user: ADMIN });
    renderAt("/projects", <ProjectsPage />, "/projects");

    const card = await screen.findByTestId("project-card-p-2");
    expect(card).toHaveTextContent("Amount not set");
  });

  it("is closed to an employee (project money is not theirs to see)", () => {
    useSessionStore.setState({ user: EMPLOYEE });
    renderAt("/projects", <ProjectsPage />, "/projects");
    expect(screen.getByText("Not authorized")).toBeInTheDocument();
  });
});

describe("Project detail", () => {
  it("shows the GST breakup, profit, receipts and expenses, and adds money received", async () => {
    const user = userEvent.setup();
    useSessionStore.setState({ user: ACCOUNTANT });
    renderAt("/projects/p-1", <ProjectDetailView />, "/projects/:id");

    const money = await screen.findByTestId("project-money");
    expect(money).toHaveTextContent("GST 70% at 5% on ₹70,000₹3,500");
    expect(money).toHaveTextContent("Profit (received − expenses)₹45,000");
    expect(money).toHaveTextContent("Overdue");
    expect(screen.getByText("Panel shop")).toBeInTheDocument();

    await user.click(screen.getByTestId("add-receipt"));
    const dialog = await screen.findByRole("dialog");
    const amount = within(dialog).getByTestId("money-amount");
    await user.type(amount.querySelector("input") || amount, "5000");
    await user.click(within(dialog).getByRole("combobox"));
    await user.click(await screen.findByTitle("UPI"));
    await user.click(within(dialog).getByRole("button", { name: "Add" }));

    await waitFor(() =>
      expect(projectApi.addProjectReceipt).toHaveBeenCalledWith("p-1", expect.objectContaining({ amount: 5000, paymentMode: "upi" }))
    );
    await waitFor(() => expect(mockMessage.success).toHaveBeenCalledWith("Payment added"));
    expect(mockMessage.error).not.toHaveBeenCalled();
  }, 60000);

  // Owner walk-through (11 Dec 2026): after adding ₹50,000 received by
  // cheque, "Add project expense" opened already filled with ₹50,000, Cheque
  // and the receipt's note — one click from saving a wrong expense.
  it("opens the expense form empty after money received was added", async () => {
    const user = userEvent.setup();
    useSessionStore.setState({ user: ACCOUNTANT });
    renderAt("/projects/p-1", <ProjectDetailView />, "/projects/:id");

    await user.click(await screen.findByTestId("add-receipt"));
    let dialog = await screen.findByRole("dialog");
    const amount = within(dialog).getByTestId("money-amount");
    await user.type(amount.querySelector("input") || amount, "5000");
    await user.type(within(dialog).getByLabelText("Notes"), "second instalment");
    await user.click(within(dialog).getByRole("combobox"));
    await user.click(await screen.findByTitle("UPI"));
    await user.click(within(dialog).getByRole("button", { name: "Add" }));
    await waitFor(() => expect(mockMessage.success).toHaveBeenCalledWith("Payment added"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await user.click(screen.getByTestId("add-expense"));
    dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Add project expense")).toBeInTheDocument();
    const expenseAmount = within(dialog).getByTestId("money-amount");
    expect(expenseAmount.querySelector("input") || expenseAmount).toHaveValue("");
    expect(within(dialog).getByLabelText("Notes")).toHaveValue("");
    expect(within(dialog).queryByTitle("UPI")).not.toBeInTheDocument();
  }, 60000);
});

describe("Delete project", () => {
  it("the admin confirms first, then the project is deleted and the list opens", async () => {
    const user = userEvent.setup();
    projectApi.deleteProject.mockResolvedValue({ data: {} });
    useSessionStore.setState({ user: ADMIN });
    render(
      <MemoryRouter initialEntries={["/projects/p-1"]}>
        <Routes>
          <Route path="/projects/:id" element={<ProjectDetailView />} />
          <Route path="/projects" element={<div>projects list</div>} />
        </Routes>
      </MemoryRouter>
    );

    await user.click(await screen.findByTestId("delete-project"));
    expect(projectApi.deleteProject).not.toHaveBeenCalled();
    const popover = await screen.findByRole("tooltip");
    expect(popover).toHaveTextContent(/Deleted items/);
    await user.click(within(popover).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(projectApi.deleteProject).toHaveBeenCalledWith("p-1"));
    expect(await screen.findByText("projects list")).toBeInTheDocument();
  }, 60000);

  it("nobody else sees the button", async () => {
    useSessionStore.setState({ user: ACCOUNTANT });
    renderAt("/projects/p-1", <ProjectDetailView />, "/projects/:id");
    await screen.findByTestId("project-money");
    expect(screen.queryByTestId("delete-project")).not.toBeInTheDocument();
  });
});

describe("Payments page", () => {
  it("has project-wise, customer-wise, all payments and Money In vs Out", async () => {
    const user = userEvent.setup();
    useSessionStore.setState({ user: ACCOUNTANT });
    renderAt("/payments", <PaymentsPage />, "/payments");

    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Project-wise", "Customer-wise", "All payments", "Money In vs Out"]);
    expect(await screen.findByTestId("project-card-p-1")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Customer-wise" }));
    expect(await screen.findByTestId("customer-money-c-2")).toHaveTextContent("Earlier payments (before projects): ₹7,000 in 1");
    expect(screen.getByTestId("customer-money-c-1")).toHaveTextContent("Overdue");
  });

  it("keeps the project and customer cards inside a phone screen (long names cannot widen the column)", async () => {
    const user = userEvent.setup();
    useSessionStore.setState({ user: ACCOUNTANT });
    renderAt("/payments", <PaymentsPage />, "/payments");

    const projectCard = await screen.findByTestId("project-card-p-1");
    expect(projectCard.parentElement).toHaveClass("grid-cols-1");

    await user.click(screen.getByRole("tab", { name: "Customer-wise" }));
    expect((await screen.findByTestId("customer-money-c-1")).parentElement).toHaveClass("grid-cols-1");
  });
});
