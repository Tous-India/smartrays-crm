import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { message } from "antd";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import UserManagementPage from "./UserManagementPage";
import useSessionStore from "../../../store/sessionStore";
import * as userApi from "../api/userApi";
import * as orgOptionsApi from "../api/orgOptionsApi";
import { BUILT_IN_DEPARTMENTS, BUILT_IN_DESIGNATIONS } from "../constants/orgOptions.constants";

/**
 * Owner, 2026-12-14 — client issues:
 *  A) New User "OK does nothing": a Reporting Manager on create, and every
 *     reason a save stops is visible (under the field, or at the top).
 *  B) Designation dropdown that suggests a role.
 *  C) The five departments, "Services" as the label of "service".
 */

vi.mock("antd", async (importOriginal) => {
  const actual = await importOriginal();
  const mockMessage = { success: vi.fn(), error: vi.fn(), warning: vi.fn() };
  const mockModal = { confirm: (config) => config.onOk() };
  actual.App.useApp = () => ({ message: mockMessage, modal: mockModal });
  return { ...actual, message: mockMessage };
});

vi.mock("../api/userApi", () => ({
  listUsers: vi.fn(),
  updateUser: vi.fn(),
  deactivateUser: vi.fn(),
  reactivateUser: vi.fn(),
  adminResetPassword: vi.fn(),
  createUser: vi.fn(),
  resendWelcomeEmail: vi.fn(),
  getUser: vi.fn(),
  deleteUser: vi.fn(),
  getDeactivationImpact: vi.fn(),
}));

vi.mock("../api/orgOptionsApi", () => ({
  getOrgOptions: vi.fn(),
  addDesignation: vi.fn(),
  addDepartment: vi.fn(),
}));

const DIRECTORY = [
  { _id: "mgr-1", name: "Mona Manager", role: "manager" },
  { _id: "emp-9", name: "Eshan Employee", role: "employee" },
];

vi.mock("../../../hooks/useUserDirectory", () => ({
  useUserDirectory: () => ({ users: DIRECTORY, isLoading: false }),
  default: () => ({ users: DIRECTORY, isLoading: false }),
}));

vi.mock("../../team/hooks/useTeamOptions", () => ({
  default: () => ({ teams: [], isLoading: false, error: null, refetch: vi.fn() }),
}));

vi.mock("../../team/hooks/useTeams", () => ({
  useTeams: () => ({ teams: [], isLoading: false, refetch: vi.fn() }),
  default: () => ({ teams: [], isLoading: false, refetch: vi.fn() }),
}));

const ADMIN_USER = { _id: "admin-1", name: "Admin", role: "admin", permissions: {} };

const SAMPLE_USERS = [
  { _id: "mgr-1", name: "Mona Manager", email: "mona@test.local", role: "manager", isActive: true, managerId: null },
  { _id: "user-2", name: "Ravi Kumar", email: "ravi@test.local", role: "employee", isActive: false, managerId: null },
];

function serverError(status, body) {
  const error = new Error(`Request failed with status code ${status}`);
  error.response = { status, data: { success: false, errors: [], ...body } };
  return error;
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/settings/users"]}>
      <Routes>
        <Route path="/settings/users" element={<UserManagementPage />} />
        <Route path="/settings/users/:id" element={<div>User Detail Page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

async function openNewUser() {
  await screen.findAllByText("Mona Manager");
  await userEvent.click(screen.getByRole("button", { name: "New User" }));
  return screen.findByRole("dialog", { name: "New User" });
}

async function pick(dialog, label, optionTitle) {
  await userEvent.click(within(dialog).getByLabelText(label));
  const options = await screen.findAllByTitle(optionTitle);
  await userEvent.click(options[options.length - 1]);
}

async function fillBasics(dialog, { email = "new@test.local", password = "Password123", role = "Executive" } = {}) {
  await userEvent.type(within(dialog).getByLabelText("Name"), "New Person");
  await userEvent.type(within(dialog).getByLabelText("Email"), email);
  if (password) await userEvent.type(within(dialog).getByLabelText("Password"), password);
  if (role) await pick(dialog, "Role", role);
}

/** AntD gives every modal the same aria-labelledby in tests, so find a modal by its title text. */
async function findModal(title) {
  return (await screen.findByText(title, { selector: ".ant-modal-title" })).closest(".ant-modal");
}

function fieldItem(dialog, label) {
  return within(dialog).getByLabelText(label).closest(".ant-form-item");
}

function selectedText(dialog, label) {
  return within(dialog).getByLabelText(label).closest(".ant-select").textContent;
}

describe("New User — client issues A, B, C (owner, 2026-12-14)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSessionStore.setState({ user: ADMIN_USER, isAuthenticated: true, isLoading: false });
    userApi.listUsers.mockResolvedValue({ data: { data: SAMPLE_USERS } });
    orgOptionsApi.getOrgOptions.mockResolvedValue({
      data: { data: { designations: BUILT_IN_DESIGNATIONS, departments: BUILT_IN_DEPARTMENTS } },
    });
  });

  describe("A) OK never does nothing", () => {
    it("a new email creates the user, sending the Reporting Manager and the designation", async () => {
      userApi.createUser.mockResolvedValue({ data: { data: { _id: "new-1" } } });
      renderPage();
      const dialog = await openNewUser();
      await fillBasics(dialog);
      await pick(dialog, "Reporting Manager", "Mona Manager");
      await pick(dialog, "Designation", "Executive - Projects");

      await userEvent.click(within(dialog).getByRole("button", { name: "OK" }));

      await waitFor(() =>
        expect(userApi.createUser).toHaveBeenCalledWith(
          expect.objectContaining({
            name: "New Person",
            email: "new@test.local",
            role: "employee",
            managerId: "mgr-1",
            designation: "Executive - Projects",
          })
        )
      );
      expect(message.success).toHaveBeenCalledWith("User created");
    });

    it("the Reporting Manager offers only managers and admins", async () => {
      renderPage();
      const dialog = await openNewUser();
      await userEvent.click(within(dialog).getByLabelText("Reporting Manager"));
      expect(await screen.findByTitle("Mona Manager")).toBeInTheDocument();
      expect(screen.queryByTitle("Eshan Employee")).not.toBeInTheDocument();
    });

    it("an existing ACTIVE email: says who has it under Email", async () => {
      userApi.createUser.mockRejectedValue(
        serverError(409, {
          message: "This email already belongs to Mona Manager.",
          errors: [{ code: "DUPLICATE_USER", field: "email", existingUser: { _id: "mgr-1", name: "Mona Manager", isActive: true } }],
        })
      );
      renderPage();
      const dialog = await openNewUser();
      await fillBasics(dialog, { email: "mona@test.local" });
      await userEvent.click(within(dialog).getByRole("button", { name: "OK" }));

      expect(
        await within(fieldItem(dialog, "Email")).findByText("This email already belongs to Mona Manager. Open that user instead.")
      ).toBeInTheDocument();
      expect(screen.getByRole("dialog", { name: "New User" })).toBeInTheDocument();
    });

    it("an INACTIVE email: says inactive under Email, with Open", async () => {
      userApi.createUser.mockRejectedValue(
        serverError(409, {
          message: "This email already belongs to Ravi Kumar (inactive).",
          errors: [{ code: "DUPLICATE_USER", field: "email", existingUser: { _id: "user-2", name: "Ravi Kumar", isActive: false } }],
        })
      );
      renderPage();
      const dialog = await openNewUser();
      await fillBasics(dialog, { email: "ravi@test.local" });
      await userEvent.click(within(dialog).getByRole("button", { name: "OK" }));

      const emailItem = fieldItem(dialog, "Email");
      expect(
        await within(emailItem).findByText("This email already belongs to Ravi Kumar (inactive). Activate and edit that user instead.")
      ).toBeInTheDocument();
      expect(within(emailItem).getByRole("button", { name: "Open Ravi Kumar" })).toBeInTheDocument();
    });

    it("a missing role: 'Role is required' under Role, a note at the top, nothing sent", async () => {
      renderPage();
      const dialog = await openNewUser();
      await fillBasics(dialog, { role: null });

      await userEvent.click(within(dialog).getByRole("button", { name: "OK" }));

      expect(await within(fieldItem(dialog, "Role")).findByText("Role is required")).toBeInTheDocument();
      expect(within(dialog).getByTestId("user-form-error")).toHaveTextContent("Please fix the highlighted field: Role.");
      expect(userApi.createUser).not.toHaveBeenCalled();
    });

    it("a missing role refused by the SERVER is also shown under Role", async () => {
      userApi.createUser.mockRejectedValue(serverError(400, { message: "Role is required", errors: [{ field: "role" }] }));
      renderPage();
      const dialog = await openNewUser();
      await fillBasics(dialog);
      await userEvent.click(within(dialog).getByRole("button", { name: "OK" }));

      expect(await within(fieldItem(dialog, "Role")).findByText("Role is required")).toBeInTheDocument();
      expect(screen.getByRole("dialog", { name: "New User" })).toBeInTheDocument();
    });

    it("a weak password: the rule is shown up front, and the error under Password", async () => {
      renderPage();
      const dialog = await openNewUser();
      expect(within(fieldItem(dialog, "Password")).getByText(/^At least 8 characters\./)).toBeInTheDocument();

      await fillBasics(dialog, { password: "short" });
      await userEvent.click(within(dialog).getByRole("button", { name: "OK" }));

      expect(
        await within(fieldItem(dialog, "Password")).findByText("Password must be at least 8 characters")
      ).toBeInTheDocument();
      expect(within(dialog).getByTestId("user-form-error")).toHaveTextContent("Password");
      expect(userApi.createUser).not.toHaveBeenCalled();
    });

    it("a password refused by the SERVER is shown under Password", async () => {
      userApi.createUser.mockRejectedValue(
        serverError(400, { message: "Password must be at least 8 characters long", errors: [{ field: "password" }] })
      );
      renderPage();
      const dialog = await openNewUser();
      await fillBasics(dialog);
      await userEvent.click(within(dialog).getByRole("button", { name: "OK" }));

      expect(
        await within(fieldItem(dialog, "Password")).findByText("Password must be at least 8 characters long")
      ).toBeInTheDocument();
    });

    it("a refused Reporting Manager is shown under it, in plain words", async () => {
      userApi.createUser.mockRejectedValue(
        serverError(400, { message: "managerId must belong to a user with role manager or admin", errors: [{ field: "managerId" }] })
      );
      renderPage();
      const dialog = await openNewUser();
      await fillBasics(dialog);
      await pick(dialog, "Reporting Manager", "Mona Manager");
      await userEvent.click(within(dialog).getByRole("button", { name: "OK" }));

      expect(
        await within(fieldItem(dialog, "Reporting Manager")).findByText("The reporting manager must be a Manager or an Admin.")
      ).toBeInTheDocument();
    });

    it("a generic server error is shown at the top of the form (and as a toast); the form stays open", async () => {
      userApi.createUser.mockRejectedValue(serverError(500, { message: "Something went wrong" }));
      renderPage();
      const dialog = await openNewUser();
      await fillBasics(dialog);
      await userEvent.click(within(dialog).getByRole("button", { name: "OK" }));

      expect(await within(dialog).findByTestId("user-form-error")).toHaveTextContent("Something went wrong");
      expect(message.error).toHaveBeenCalledWith("Something went wrong");
      expect(screen.getByRole("dialog", { name: "New User" })).toBeInTheDocument();
    });

    it("no answer from the server at all still says so", async () => {
      userApi.createUser.mockRejectedValue(new Error("Network Error"));
      renderPage();
      const dialog = await openNewUser();
      await fillBasics(dialog);
      await userEvent.click(within(dialog).getByRole("button", { name: "OK" }));

      expect(await within(dialog).findByTestId("user-form-error")).toHaveTextContent("Could not reach the server");
    });
  });

  describe("B) Designation", () => {
    it("lists the 11 built-in designations in the owner's order", async () => {
      renderPage();
      const dialog = await openNewUser();
      await userEvent.click(within(dialog).getByLabelText("Designation"));

      const listbox = await screen.findByRole("listbox");
      await waitFor(() => expect(document.querySelectorAll(".ant-select-item-option").length).toBeGreaterThan(0));
      const titles = [...document.querySelectorAll(".ant-select-item-option")].map((node) => node.getAttribute("title"));
      expect(listbox).toBeInTheDocument();
      // AntD virtualises long lists; the ones rendered must be the start of the owner's order.
      expect(titles).toEqual(BUILT_IN_DESIGNATIONS.map((option) => option.label).slice(0, titles.length));
    });

    it("with no role chosen yet, picking 'Executive - Sales' fills Role with Sales Associate", async () => {
      renderPage();
      const dialog = await openNewUser();
      await pick(dialog, "Designation", "Executive - Sales");

      expect(selectedText(dialog, "Role")).toBe("Sales Associate");
    });

    it("picking 'CEO / MD' with no role yet fills Role with Admin", async () => {
      renderPage();
      const dialog = await openNewUser();
      await pick(dialog, "Designation", "CEO / MD");
      expect(selectedText(dialog, "Role")).toBe("Admin");
    });

    it("with a role already chosen, it ASKS — the admin's role stays until they accept", async () => {
      renderPage();
      const dialog = await openNewUser();
      await pick(dialog, "Role", "Executive");
      await pick(dialog, "Designation", "Manager - Projects");

      expect(selectedText(dialog, "Role")).toBe("Executive");
      expect(within(dialog).getByTestId("role-suggestion")).toHaveTextContent("Manager - Projects usually has the role Manager.");

      await userEvent.click(within(dialog).getByRole("button", { name: "Use Manager" }));
      expect(selectedText(dialog, "Role")).toBe("Manager");
    });

    it("the admin can add a designation, which is then picked", async () => {
      orgOptionsApi.addDesignation.mockResolvedValue({
        data: { data: { value: "Site Supervisor", label: "Site Supervisor", suggestedRole: null, builtIn: false } },
      });
      renderPage();
      const dialog = await openNewUser();
      await userEvent.click(within(dialog).getByRole("button", { name: "+ Add designation" }));

      const addDialog = await findModal("Add designation");
      await userEvent.type(within(addDialog).getByLabelText("Designation name"), "Site Supervisor");
      await userEvent.click(within(addDialog).getByRole("button", { name: "Add" }));

      await waitFor(() => expect(orgOptionsApi.addDesignation).toHaveBeenCalledWith({ name: "Site Supervisor" }));
      await waitFor(() => expect(selectedText(dialog, "Designation")).toBe("Site Supervisor"));
    });

    it("a duplicate designation is refused under its name", async () => {
      orgOptionsApi.addDesignation.mockRejectedValue(
        serverError(409, { message: 'The designation "Accountant" already exists', errors: [{ field: "name" }] })
      );
      renderPage();
      const dialog = await openNewUser();
      await userEvent.click(within(dialog).getByRole("button", { name: "+ Add designation" }));
      const addDialog = await findModal("Add designation");
      await userEvent.type(within(addDialog).getByLabelText("Designation name"), "accountant");
      await userEvent.click(within(addDialog).getByRole("button", { name: "Add" }));

      expect(await within(addDialog).findByText('The designation "Accountant" already exists')).toBeInTheDocument();
    });

    it("Edit keeps an old free-text designation as it is", async () => {
      userApi.getUser.mockResolvedValue({ data: { data: { ...SAMPLE_USERS[0], designation: "Field Technician" } } });
      renderPage();
      await screen.findAllByText("Mona Manager");
      await userEvent.click(screen.getAllByRole("button", { name: /edit/i })[0]);
      const dialog = await screen.findByRole("dialog", { name: "Edit User" });

      await waitFor(() => expect(selectedText(dialog, "Designation")).toBe("Field Technician"));
      expect(within(dialog).getByLabelText("Reporting Manager")).toBeInTheDocument();
    });
  });

  describe("Display", () => {
    it("the user list shows each person's designation and department label (Services for 'service')", async () => {
      userApi.listUsers.mockResolvedValue({
        data: {
          data: [
            { ...SAMPLE_USERS[0], designation: "Manager - Projects", department: "service" },
            { ...SAMPLE_USERS[1], designation: "Field Technician", department: "finance" },
          ],
        },
      });
      renderPage();

      const monaRow = (await screen.findAllByText("Mona Manager"))[0].closest("tr");
      expect(within(monaRow).getByText("Manager - Projects")).toBeInTheDocument();
      expect(within(monaRow).getByText("Services")).toBeInTheDocument();
      const raviRow = screen.getByText("Ravi Kumar").closest("tr");
      expect(within(raviRow).getByText("Field Technician")).toBeInTheDocument();
      expect(within(raviRow).getByText("Finance")).toBeInTheDocument();
    });
  });

  describe("C) Departments", () => {
    it("offers exactly Sales, Projects, Services, Finance, Accounts and sends 'service' for Services", async () => {
      orgOptionsApi.getOrgOptions.mockRejectedValue(new Error("offline")); // built-ins still there
      userApi.createUser.mockResolvedValue({ data: { data: {} } });
      renderPage();
      const dialog = await openNewUser();
      await fillBasics(dialog);
      await userEvent.click(within(dialog).getByLabelText("Department"));

      const dropdown = (await screen.findByTitle("Finance")).closest(".ant-select-dropdown");
      const titles = [...dropdown.querySelectorAll(".ant-select-item-option")].map((node) => node.getAttribute("title"));
      expect(titles).toEqual(["Sales", "Projects", "Services", "Finance", "Accounts"]);

      await userEvent.click(screen.getByTitle("Services"));
      await userEvent.click(within(dialog).getByRole("button", { name: "OK" }));
      await waitFor(() => expect(userApi.createUser).toHaveBeenCalledWith(expect.objectContaining({ department: "service" })));
    });

    it("shows a department the admin added", async () => {
      orgOptionsApi.getOrgOptions.mockResolvedValue({
        data: {
          data: {
            designations: BUILT_IN_DESIGNATIONS,
            departments: [...BUILT_IN_DEPARTMENTS, { value: "human_resources", label: "Human Resources", builtIn: false }],
          },
        },
      });
      renderPage();
      const dialog = await openNewUser();
      await userEvent.click(within(dialog).getByLabelText("Department"));
      expect(await screen.findByTitle("Human Resources")).toBeInTheDocument();
    });
  });
});
