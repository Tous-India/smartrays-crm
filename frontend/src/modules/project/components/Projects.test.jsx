import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import useSessionStore from "../../../store/sessionStore";
import * as projectApi from "../api/projectApi";
import * as paymentApi from "../../payment/api/paymentApi";
import * as customerApi from "../../customer/api/customerApi";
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

vi.mock("../../payment/api/paymentApi", () => ({ createPayment: vi.fn() }));
vi.mock("../../customer/api/customerApi", () => ({ listCustomers: vi.fn(), listContacts: vi.fn() }));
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
  receipts: [{ _id: "r-1", date: "2026-12-11", amount: 60000, paymentMode: "upi", referenceNo: "UTR77", hasProof: true, proofUrl: "https://signed.test/r-1.jpg" }],
  expenses: [{ _id: "e-1", date: "2026-12-11", amount: 15000, category: "material", paidTo: "Panel shop" }],
};

const PROJECT_2 = {
  ...PROJECT,
  _id: "p-9",
  name: "3 kW villa",
  site: "Rohtak",
  customerId: { _id: "c-9", companyName: "Verma Villa" },
  projectManagerId: { _id: "pm-9", name: "Aman" },
  money: { ...MONEY, total: 50000, received: 50000, pending: 0, expenses: 5000, profit: 45000, overdue: false, dueDate: null },
};

/** The text of each table row, top to bottom. */
const rowNames = () => screen.getAllByTestId(/^money-row-/).map((row) => row.getAttribute("data-testid").replace("money-row-", ""));

function usePhone(isPhone) {
  window.matchMedia = (query) => ({
    matches: isPhone && query.includes("max-width: 767px"),
    media: query,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
  });
}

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
  usePhone(false);
  localStorage.clear();
  projectApi.listProjects.mockResolvedValue({ data: { data: [PROJECT] } });
  projectApi.getProject.mockResolvedValue({ data: { data: PROJECT } });
  projectApi.addProjectReceipt.mockResolvedValue({ data: { data: PROJECT } });
  projectApi.getCustomerMoney.mockResolvedValue({
    data: {
      data: [
        { customerId: "c-1", name: "Sharma Farm", projects: 1, total: 108900, received: 60000, pending: 48900, expenses: 15000, profit: 45000, overdue: true, earlierPayments: 0, earlierPaymentCount: 0 },
        { customerId: "c-2", name: "Old Customer", projects: 0, total: 0, received: 0, pending: 0, expenses: 0, profit: 0, overdue: false, earlierPayments: 7000, earlierPaymentCount: 1 },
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
  // Owner, 15 Dec 2026: rows, not cards.
  it("shows ongoing projects as table rows with every column, and an overdue due date", async () => {
    useSessionStore.setState({ user: ADMIN });
    renderAt("/projects", <ProjectsPage />, "/projects");

    const row = await screen.findByTestId("money-row-p-1");
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Project", "Customer", "Status", "Total (with GST)", "Received", "Pending", "Expenses", "Profit", "PM", "Sales", "Due date",
    ]);
    expect(within(row).getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
      "10 kW rooftopHisar · 10 kW", "Sharma Farm", "Ongoing", "₹1,08,900", "₹60,000", "₹48,900", "₹15,000", "₹45,000", "Priya PM", "Sunil", "10 Dec 2026Overdue",
    ]);
    expect(projectApi.listProjects).toHaveBeenCalledWith({ status: "ongoing" });
  });

  it("the last row adds up the rows shown, and follows the search and Overdue", async () => {
    const user = userEvent.setup();
    projectApi.listProjects.mockResolvedValue({ data: { data: [PROJECT, PROJECT_2] } });
    useSessionStore.setState({ user: ADMIN });
    renderAt("/projects", <ProjectsPage />, "/projects");

    const totals = async (text) => waitFor(() => expect(screen.getByTestId("money-totals")).toHaveTextContent(text));
    await screen.findByTestId("money-row-p-9");
    await totals("Total (2)₹1,58,900₹1,10,000₹48,900₹20,000₹90,000");

    await user.type(screen.getByPlaceholderText("Search project or customer"), "verma");
    await totals("Total (1)₹50,000₹50,000₹0₹5,000₹45,000");
    expect(rowNames()).toEqual(["p-9"]);

    await user.clear(screen.getByPlaceholderText("Search project or customer"));
    await user.click(screen.getByRole("checkbox", { name: "Overdue" }));
    await waitFor(() => expect(rowNames()).toEqual(["p-1"]));

    // The download carries the same filters as the rows on screen.
    await user.click(screen.getByRole("button", { name: /download/i }));
    await waitFor(() => expect(mockReportApi.generateReport).toHaveBeenCalledWith({ module: "projects", filters: { status: "ongoing", overdue: true }, format: "xlsx" }));
  }, 60000);

  it("sorts by a column, and a click on a row opens the project", async () => {
    const user = userEvent.setup();
    projectApi.listProjects.mockResolvedValue({ data: { data: [PROJECT, PROJECT_2] } });
    useSessionStore.setState({ user: ADMIN });
    render(
      <MemoryRouter initialEntries={["/projects"]}>
        <Routes>
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<div>project opened</div>} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByTestId("money-row-p-1");
    await user.click(screen.getByRole("columnheader", { name: "Total (with GST)" }));
    expect(rowNames()).toEqual(["p-9", "p-1"]);
    await user.click(screen.getByRole("columnheader", { name: "Total (with GST)" }));
    expect(rowNames()).toEqual(["p-1", "p-9"]);

    await user.click(within(screen.getByTestId("money-row-p-9")).getByText("Ongoing"));
    expect(await screen.findByText("project opened")).toBeInTheDocument();
  }, 60000);

  it("has no money columns and no totals when the server sends no money", async () => {
    const noMoney = { ...PROJECT, money: undefined, baseAmount: undefined };
    projectApi.listProjects.mockResolvedValue({ data: { data: [noMoney] } });
    useSessionStore.setState({ user: ADMIN });
    renderAt("/projects", <ProjectsPage />, "/projects");

    await screen.findByTestId("money-row-p-1");
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Project", "Customer", "Status", "PM", "Sales"]);
    expect(screen.queryByTestId("money-totals")).not.toBeInTheDocument();
  });

  it("on a phone: project, customer and pending; a tap shows the rest", async () => {
    usePhone(true);
    const user = userEvent.setup();
    useSessionStore.setState({ user: ADMIN });
    renderAt("/projects", <ProjectsPage />, "/projects");

    const row = await screen.findByTestId("money-row-p-1");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(row).toHaveTextContent("10 kW rooftop");
    expect(row).toHaveTextContent("Sharma Farm");
    expect(row).toHaveTextContent("₹48,900");
    expect(row).not.toHaveTextContent("₹60,000");

    await user.click(within(row).getByRole("button"));
    expect(row).toHaveTextContent("Received₹60,000");
    expect(within(row).getByRole("link", { name: "Open" })).toHaveAttribute("href", "/projects/p-1");
    expect(screen.getByTestId("money-totals")).toHaveTextContent("₹48,900");
  }, 60000);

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

    await screen.findByTestId("money-row-p-1");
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

    const card = await screen.findByTestId("money-row-p-2");
    expect(card).toHaveTextContent("Amount not set");
  });

  // 18 Dec 2026: closed only once we know no project is theirs.
  it("is closed to an employee (project money is not theirs to see)", async () => {
    useSessionStore.setState({ user: EMPLOYEE });
    renderAt("/projects", <ProjectsPage />, "/projects");
    expect(await screen.findByText("Not authorized")).toBeInTheDocument();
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
    expect(screen.getByText("UTR77")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View proof" })).toHaveAttribute("href", "https://signed.test/r-1.jpg");

    await user.click(screen.getByTestId("add-receipt"));
    const dialog = await screen.findByRole("dialog");
    const amount = within(dialog).getByTestId("money-amount");
    await user.type(amount.querySelector("input") || amount, "5000");
    await user.click(within(dialog).getByRole("combobox"));
    await user.click(await screen.findByTitle("UPI"));
    await user.type(within(dialog).getByLabelText("Reference no."), "UTR900");
    const proof = new File(["x"], "shot.png", { type: "image/png" });
    await user.upload(within(dialog).getByTestId("proof-input"), proof);
    await user.click(within(dialog).getByRole("button", { name: "Add" }));

    await waitFor(() =>
      expect(projectApi.addProjectReceipt).toHaveBeenCalledWith(
        "p-1",
        expect.objectContaining({ amount: 5000, paymentMode: "upi", referenceNo: "UTR900", proof }),
        { requestKey: expect.any(String) }
      )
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
    expect(await screen.findByTestId("money-row-p-1")).toBeInTheDocument();
    expect(screen.getByTestId("money-totals")).toHaveTextContent("₹1,08,900");

    await user.click(screen.getByRole("tab", { name: "Customer-wise" }));
    expect(await screen.findByTestId("money-row-c-2")).toHaveTextContent("₹7,000");
    expect(screen.getByTestId("money-row-c-1")).toHaveTextContent("Overdue");
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Customer", "Projects", "Total (with GST)", "Received", "Pending", "Expenses", "Profit", "Earlier payments",
    ]);
    expect(screen.getByTestId("money-totals")).toHaveTextContent("Total (2)1₹1,08,900₹60,000₹48,900₹15,000₹45,000₹7,000");
  });

  // Owner, 15 Dec 2026: one button above the tabs, for whoever may record.
  it("has Record payment at the top, and the open tab reloads after a save", async () => {
    const user = userEvent.setup();
    customerApi.listCustomers.mockResolvedValue({ data: { data: [{ _id: "c-1", companyName: "Sharma Farm" }] } });
    customerApi.listContacts.mockResolvedValue({ data: { data: [] } });
    paymentApi.createPayment.mockResolvedValue({ data: { data: { _id: "new" } } });
    useSessionStore.setState({ user: ACCOUNTANT });
    renderAt("/payments", <PaymentsPage />, "/payments");
    await screen.findByTestId("money-row-p-1");

    await user.click(screen.getByRole("button", { name: /Record payment/ }));
    const dialog = within(await screen.findByRole("dialog"));
    await user.type(dialog.getByLabelText("Customer"), "Sharma");
    await user.click(await screen.findByTitle("Sharma Farm"));
    await user.type(dialog.getByLabelText("Amount"), "2500");
    await user.click(dialog.getByLabelText("Payment method"));
    await user.click(await screen.findByTitle("UPI"));
    const before = projectApi.listProjects.mock.calls.length;
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(paymentApi.createPayment).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(projectApi.listProjects.mock.calls.length).toBeGreaterThan(before));
  }, 60000);

  it("hides Record payment from someone who may only look", async () => {
    useSessionStore.setState({ user: { ...ACCOUNTANT, permissions: { ...ACCOUNTANT.permissions, payments: { view: true } } } });
    renderAt("/payments", <PaymentsPage />, "/payments");
    await screen.findByTestId("money-row-p-1");
    expect(screen.queryByRole("button", { name: /Record payment/ })).not.toBeInTheDocument();
  });
});
