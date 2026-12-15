import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import dayjs from "dayjs";
import ExportForm from "./ExportForm";
import { EXPORT_REPORTS } from "../utils/exportReports";
import useSessionStore from "../../../store/sessionStore";
import * as reportApi from "../../../services/reportApi";

vi.mock("antd", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, message: { success: vi.fn(), error: vi.fn() } };
});

vi.mock("../../../services/reportApi", () => ({
  generateReport: vi.fn(),
  triggerBlobDownload: vi.fn(),
}));

const FAKE_BLOB = new Blob(["fake file bytes"]);

function setUser(user) {
  useSessionStore.setState({ user, isAuthenticated: true, isLoading: false });
}

async function pick(label, option) {
  await userEvent.click(screen.getByRole("combobox", { name: label }));
  await userEvent.click((await screen.findAllByTitle(option)).at(-1));
}

beforeEach(() => {
  vi.clearAllMocks();
  reportApi.generateReport.mockResolvedValue({ data: FAKE_BLOB });
});

describe("ExportForm", () => {
  it("triggers the dispatcher for the default module (Leads) with no status filter, and triggers a download from the streamed blob", async () => {
    setUser({ _id: "admin-1", role: "admin", permissions: {} });

    render(<ExportForm />);

    await userEvent.click(screen.getByRole("button", { name: /Download Report/ }));

    await waitFor(() => {
      expect(reportApi.generateReport).toHaveBeenCalledWith({ module: "leads", filters: {}, format: "xlsx" });
    });
    expect(reportApi.triggerBlobDownload).toHaveBeenCalledWith(FAKE_BLOB, "leads-report.xlsx");
  });

  // Owner, 15 Dec 2026 (item 10).
  it("report, filters, format and Download are one bar", () => {
    setUser({ _id: "admin-1", role: "admin", permissions: {} });
    render(<ExportForm />);

    const bar = screen.getByTestId("export-bar");
    expect(bar).toHaveClass("app-filter-bar");
    for (const name of ["Report", "Status", "Format"]) expect(bar).toContainElement(screen.getByRole("combobox", { name }));
    expect(bar).toContainElement(screen.getByRole("button", { name: /Download Report/ }));
  });

  it("the list holds every report for the admin, and only their own for each role", () => {
    const labels = (user) => EXPORT_REPORTS.filter((report) => report.show(user)).map((report) => report.label);
    expect(labels({ role: "admin", permissions: {} })).toEqual([
      "Leads", "Lead detailed report", "Customers", "Projects", "Payments", "Money In vs Out", "Claims", "All expenses", "AMC", "Complaints",
      "Site visits", "Attendance", "Leave", "Travel Logs", "Payroll", "Payslips",
    ]);
    const accountant = labels({
      role: "accountant",
      permissions: {
        customers: { view: true }, projects: { view: true, create: true }, payments: { view: true }, leave: { view: true },
        expenses: { view: true, view_all: true }, payroll: { view: true, run: true },
      },
    });
    expect(accountant).toEqual(["Customers", "Projects", "Payments", "Money In vs Out", "Claims", "All expenses", "Leave", "Payroll", "Payslips", "My payroll"]);
    const manager = labels({
      role: "manager",
      permissions: { leads: { view: true }, attendance: { view_team: true }, leave: { view: true, view_team: true }, expenses: { view: true, view_team: true }, amc: { view: true }, services: { view: true } },
    });
    expect(manager).toEqual(["Leads", "Lead detailed report", "Claims", "AMC", "Site visits", "Attendance", "Leave"]);
  });

  it("Payroll and Payslips are for a month, last month to start with; payslips come as a zip", async () => {
    setUser({ _id: "acc-1", role: "accountant", permissions: { payroll: { view: true, run: true } } });
    render(<ExportForm />);
    const last = dayjs().subtract(1, "month");
    const filters = { month: last.month() + 1, year: last.year() };

    await userEvent.click(screen.getByRole("button", { name: /Download Report/ }));
    await waitFor(() => expect(reportApi.generateReport).toHaveBeenLastCalledWith({ module: "payrollRun", filters, format: "xlsx" }));

    await pick("Report", "Payslips");
    await userEvent.click(screen.getByRole("button", { name: /Download Report/ }));
    await waitFor(() => expect(reportApi.generateReport).toHaveBeenLastCalledWith({ module: "payslips", filters, format: "zip" }));
    expect(reportApi.triggerBlobDownload).toHaveBeenLastCalledWith(FAKE_BLOB, "payslips-report.zip");
  });

  it("Leave offers only the lists this person may see, starting with the widest", async () => {
    setUser({ _id: "m-1", role: "manager", permissions: { leave: { view: true, view_team: true } } });
    render(<ExportForm />);
    await userEvent.click(screen.getByRole("button", { name: /Download Report/ }));
    await waitFor(() => expect(reportApi.generateReport).toHaveBeenCalledWith({ module: "leave", filters: { scope: "team" }, format: "xlsx" }));
    await userEvent.click(screen.getByRole("combobox", { name: "Whose" }));
    expect(screen.queryByTitle("Everyone")).not.toBeInTheDocument();
  });

  it("only offers modules the current user actually has view access to", async () => {
    setUser({
      _id: "manager-1",
      role: "manager",
      permissions: { attendance: { view_team: true } },
    });

    render(<ExportForm />);

    await userEvent.click(screen.getAllByRole("combobox")[0]);

    expect(screen.getAllByTitle("Attendance").length).toBeGreaterThan(0);
    expect(screen.queryByTitle("Leads")).not.toBeInTheDocument();
    expect(screen.queryByTitle("Payroll")).not.toBeInTheDocument();
  });

  it("shows an empty state instead of a broken form when the user has no report access at all", () => {
    setUser({ _id: "employee-1", role: "employee", permissions: {} });

    render(<ExportForm />);

    expect(screen.getByText("No reports available for your role")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Download Report/ })).not.toBeInTheDocument();
  });

  it("sends a status filter for Leads when one is picked", async () => {
    setUser({ _id: "admin-1", role: "admin", permissions: {} });

    render(<ExportForm />);

    // Second combobox is the status filter (module select is the first).
    const comboboxes = screen.getAllByRole("combobox");
    await userEvent.click(comboboxes[1]);
    await userEvent.click(await screen.findByTitle("Won"));

    await userEvent.click(screen.getByRole("button", { name: /Download Report/ }));

    await waitFor(() => {
      expect(reportApi.generateReport).toHaveBeenCalledWith({
        module: "leads",
        filters: { status: "won" },
        format: "xlsx",
      });
    });
  });

  it("Attendance: a month, one day or a date range", async () => {
    setUser({ _id: "admin-1", role: "admin", permissions: {} });

    render(<ExportForm />);

    await userEvent.click(screen.getAllByRole("combobox")[0]);
    await userEvent.click(await screen.findByTitle("Attendance"));

    // This month's sheet to start with; one day, or a date range, on request.
    await userEvent.click(screen.getByRole("button", { name: /Download Report/ }));
    await waitFor(() => {
      expect(reportApi.generateReport).toHaveBeenCalledWith({ module: "attendance", filters: { scope: "month", month: dayjs().format("YYYY-MM") }, format: "xlsx" });
    });

    await pick("Attendance by", "One day");
    await userEvent.click(screen.getByRole("button", { name: /Download Report/ }));
    await waitFor(() => {
      expect(reportApi.generateReport).toHaveBeenLastCalledWith({ module: "attendance", filters: { scope: "day", date: dayjs().format("YYYY-MM-DD") }, format: "xlsx" });
    });

    await pick("Attendance by", "Date range");
    await userEvent.click(screen.getByRole("button", { name: /Download Report/ }));
    await waitFor(() => {
      expect(reportApi.generateReport).toHaveBeenLastCalledWith({ module: "attendance", filters: {}, format: "xlsx" });
    });
  });

  it("uses whichever format is selected", async () => {
    setUser({ _id: "admin-1", role: "admin", permissions: {} });

    render(<ExportForm />);

    const comboboxes = screen.getAllByRole("combobox");
    const formatSelect = comboboxes[comboboxes.length - 1];
    await userEvent.click(formatSelect);
    await userEvent.click(await screen.findByTitle("PDF"));

    await userEvent.click(screen.getByRole("button", { name: /Download Report/ }));

    await waitFor(() => {
      expect(reportApi.generateReport).toHaveBeenCalledWith({ module: "leads", filters: {}, format: "pdf" });
    });
  });
  // Expenses (2026-12-07): the owner looks for them on the Reports page too.
  it("the admin can export Claims, All expenses and Money In vs Out", async () => {
    setUser({ _id: "admin-1", role: "admin", permissions: {} });

    render(<ExportForm />);

    await pick("Report", "Claims");
    await userEvent.click(screen.getByRole("button", { name: /Download Report/ }));
    await waitFor(() => {
      expect(reportApi.generateReport).toHaveBeenCalledWith({ module: "expenses", filters: { scope: "all", kind: "claim" }, format: "xlsx" });
    });
    expect(reportApi.triggerBlobDownload).toHaveBeenLastCalledWith(FAKE_BLOB, "claims-report.xlsx");

    await pick("Report", "All expenses");
    await userEvent.click(screen.getByRole("button", { name: /Download Report/ }));
    await waitFor(() => {
      expect(reportApi.generateReport).toHaveBeenCalledWith({ module: "expenses", filters: { scope: "all" }, format: "xlsx" });
    });

    await userEvent.click(screen.getAllByRole("combobox")[0]);
    await userEvent.click(await screen.findByTitle("Money In vs Out"));
    await userEvent.click(screen.getByRole("button", { name: /Download Report/ }));
    await waitFor(() => {
      expect(reportApi.generateReport).toHaveBeenCalledWith({ module: "moneyInOut", filters: {}, format: "xlsx" });
    });
    expect(reportApi.triggerBlobDownload).toHaveBeenLastCalledWith(FAKE_BLOB, "money-in-vs-out-report.xlsx");
  });

  // Audit 15 Dec 2026: the projects list with its money, as a file.
  it("the accountant can export Projects (all of them); an employee cannot", async () => {
    setUser({
      _id: "acc-1",
      role: "accountant",
      permissions: { projects: { view: true, create: true }, payments: { view: true }, expenses: { view: true, view_all: true } },
    });

    const { unmount } = render(<ExportForm />);

    await pick("Report", "Projects");
    await userEvent.click(screen.getByRole("button", { name: /Download Report/ }));
    await waitFor(() => {
      expect(reportApi.generateReport).toHaveBeenCalledWith({ module: "projects", filters: {}, format: "xlsx" });
    });
    unmount();

    setUser({ _id: "emp-1", role: "employee", permissions: { projects: { view: true }, expenses: { view: true } } });
    render(<ExportForm />);
    await userEvent.click(screen.getAllByRole("combobox")[0]);
    expect(screen.queryByTitle("Projects")).not.toBeInTheDocument();
  });

  it("a manager exports the team's claims; no Money In vs Out", async () => {
    setUser({ _id: "manager-1", role: "manager", permissions: { expenses: { view: true, view_team: true } } });

    render(<ExportForm />);

    await userEvent.click(screen.getAllByRole("combobox")[0]);
    expect(screen.queryByTitle("Money In vs Out")).not.toBeInTheDocument();
    expect(screen.queryByTitle("All expenses")).not.toBeInTheDocument();
    // Their only report, so "Claims" is both the picked value and the option.
    await userEvent.click((await screen.findAllByTitle("Claims")).at(-1));
    await userEvent.click(screen.getByRole("button", { name: /Download Report/ }));
    await waitFor(() => {
      expect(reportApi.generateReport).toHaveBeenCalledWith({ module: "expenses", filters: { scope: "team", kind: "claim" }, format: "xlsx" });
    });
  });
});
