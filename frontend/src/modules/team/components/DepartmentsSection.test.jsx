import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TeamManagementPage from "./TeamManagementPage";
import * as teamApi from "../api/teamApi";
import * as orgOptionsApi from "../../user/api/orgOptionsApi";
import useSessionStore from "../../../store/sessionStore";
import { BUILT_IN_DEPARTMENTS, BUILT_IN_DESIGNATIONS } from "../../user/constants/orgOptions.constants";

/**
 * Owner, 2026-12-14 (client issue C): the Teams page lists all five
 * departments — even with nobody in them — from the same list as the user
 * form, and only the admin can add another.
 */

vi.mock("antd", async (importOriginal) => {
  const actual = await importOriginal();
  const mockMessage = { success: vi.fn(), error: vi.fn() };
  actual.App.useApp = () => ({ message: mockMessage });
  return { ...actual, message: mockMessage };
});

vi.mock("../api/teamApi", () => ({
  listTeams: vi.fn(),
  getTeam: vi.fn(),
  createTeam: vi.fn(),
  updateTeam: vi.fn(),
  deleteTeam: vi.fn(),
  getTeamMembers: vi.fn(),
  addTeamMember: vi.fn(),
  removeTeamMember: vi.fn(),
  getTeamTypes: vi.fn(),
  setTeamShowContacts: vi.fn(),
}));

vi.mock("../../user/api/orgOptionsApi", () => ({
  getOrgOptions: vi.fn(),
  addDesignation: vi.fn(),
  addDepartment: vi.fn(),
}));

const PEOPLE = [
  { _id: "mgr-1", name: "Manager One", role: "manager", department: "sales" },
  { _id: "emp-1", name: "Employee One", role: "employee", department: "sales" },
  { _id: "emp-2", name: "Employee Two", role: "employee", department: "service" },
  { _id: "emp-3", name: "Employee Three", role: "employee", department: null },
];

vi.mock("../../../hooks/useUserDirectory", () => ({
  useUserDirectory: () => ({ users: PEOPLE, isLoading: false }),
  default: () => ({ users: PEOPLE, isLoading: false }),
}));

function serverOptions(departments = BUILT_IN_DEPARTMENTS) {
  return { data: { data: { designations: BUILT_IN_DESIGNATIONS, departments } } };
}

function departmentChip(value) {
  return screen.getByTestId(`department-${value}`);
}

describe("Teams page — Departments (owner, 2026-12-14)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSessionStore.setState({ user: { _id: "admin-1", name: "Admin", role: "admin", permissions: {} }, isAuthenticated: true, isLoading: false });
    teamApi.listTeams.mockResolvedValue({ data: { data: [] } });
    teamApi.getTeamTypes.mockResolvedValue({ data: { data: [] } });
    orgOptionsApi.getOrgOptions.mockResolvedValue(serverOptions());
  });

  it("lists exactly Sales, Projects, Services, Finance, Accounts — empty ones included — with head counts", async () => {
    render(<TeamManagementPage />);

    const section = await screen.findByTestId("departments-section");
    const items = within(section).getAllByRole("listitem");
    expect(items.map((item) => item.firstChild.textContent)).toEqual(["Sales", "Projects", "Services", "Finance", "Accounts"]);

    expect(departmentChip("sales")).toHaveTextContent("2");
    expect(departmentChip("service")).toHaveTextContent("Services1");
    expect(departmentChip("finance")).toHaveTextContent("0");
    expect(departmentChip("projects")).toHaveTextContent("0");
  });

  it("shows a department the admin added", async () => {
    orgOptionsApi.getOrgOptions.mockResolvedValue(
      serverOptions([...BUILT_IN_DEPARTMENTS, { value: "human_resources", label: "Human Resources", builtIn: false }])
    );
    render(<TeamManagementPage />);

    expect(await screen.findByTestId("department-human_resources")).toHaveTextContent("Human Resources0");
  });

  it("the admin adds a department; the list is fetched again", async () => {
    orgOptionsApi.addDepartment.mockResolvedValue({ data: { data: { value: "legal", label: "Legal", builtIn: false } } });
    render(<TeamManagementPage />);

    await userEvent.click(await screen.findByRole("button", { name: /Add department/ }));
    const title = await screen.findByText("Add department", { selector: ".ant-modal-title" });
    const modal = title.closest(".ant-modal");
    await userEvent.type(within(modal).getByLabelText("Department name"), "Legal");
    await userEvent.click(within(modal).getByRole("button", { name: "Add" }));

    await waitFor(() => expect(orgOptionsApi.addDepartment).toHaveBeenCalledWith({ name: "Legal" }));
    await waitFor(() => expect(orgOptionsApi.getOrgOptions).toHaveBeenCalledTimes(2));
  });

  it("a manager sees the departments but cannot add one", async () => {
    useSessionStore.setState({
      user: { _id: "mgr-1", name: "Manager One", role: "manager", permissions: { teams: { view_team: true } } },
      isAuthenticated: true,
      isLoading: false,
    });
    render(<TeamManagementPage />);

    await screen.findByTestId("departments-section");
    expect(departmentChip("finance")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Add department/ })).not.toBeInTheDocument();
  });
});
