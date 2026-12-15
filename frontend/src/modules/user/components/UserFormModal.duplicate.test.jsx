import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { message } from "antd";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import UserManagementPage from "./UserManagementPage";
import useSessionStore from "../../../store/sessionStore";
import * as userApi from "../api/userApi";

// Same mocking pattern as UserManagementPage.test.jsx: toasts are asserted
// through the mocked `App.useApp().message`.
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

vi.mock("../../../hooks/useUserDirectory", () => ({
  useUserDirectory: () => ({ users: [], isLoading: false }),
  default: () => ({ users: [], isLoading: false }),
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
  { _id: "user-1", name: "Manager One", email: "manager1@test.local", role: "manager", isActive: true, managerId: null },
  { _id: "user-2", name: "Ravi Kumar", email: "ravi@test.local", role: "employee", isActive: false, managerId: null },
];

function conflict(field, existingUser) {
  const error = new Error("Request failed with status code 409");
  error.response = {
    status: 409,
    data: {
      success: false,
      message: `This ${field} already belongs to ${existingUser.name}.`,
      errors: [{ code: "DUPLICATE_USER", field, existingUser }],
    },
  };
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

async function openNewUserAndFill({ email = "ravi@test.local", phone } = {}) {
  await screen.findAllByText("Manager One");
  await userEvent.click(screen.getByRole("button", { name: "New User" }));
  const dialog = await screen.findByRole("dialog", { name: "New User" });
  await userEvent.type(within(dialog).getByLabelText("Name"), "Ravi Again");
  await userEvent.type(within(dialog).getByLabelText("Email"), email);
  if (phone) {
    await userEvent.type(within(dialog).getByLabelText("Phone"), phone);
  }
  await userEvent.type(within(dialog).getByLabelText("Password"), "Password123");
  await userEvent.click(within(dialog).getByLabelText("Role"));
  await userEvent.click(await screen.findByTitle("Executive"));
  return dialog;
}

function fieldItem(dialog, label) {
  return within(dialog).getByLabelText(label).closest(".ant-form-item");
}

describe("User form — email or phone already belongs to someone (owner, 2026-12-12)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSessionStore.setState({ user: ADMIN_USER, isAuthenticated: true, isLoading: false });
    userApi.listUsers.mockResolvedValue({ data: { data: SAMPLE_USERS } });
  });

  it("New User: shows who has the email under Email (inactive), keeps the form open, stops spinning", async () => {
    userApi.createUser.mockRejectedValue(conflict("email", { _id: "user-2", name: "Ravi Kumar", isActive: false }));
    renderPage();
    const dialog = await openNewUserAndFill();

    await userEvent.click(within(dialog).getByRole("button", { name: "OK" }));

    const emailItem = fieldItem(dialog, "Email");
    expect(
      await within(emailItem).findByText(
        "This email already belongs to Ravi Kumar (inactive). Activate and edit that user instead."
      )
    ).toBeInTheDocument();
    expect(within(emailItem).getByRole("button", { name: "Open Ravi Kumar" })).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "New User" })).toBeInTheDocument();
    await waitFor(() =>
      expect(within(dialog).getByRole("button", { name: "OK" })).not.toHaveClass("ant-btn-loading")
    );
  });

  it("the Open button opens that existing user", async () => {
    userApi.createUser.mockRejectedValue(conflict("email", { _id: "user-2", name: "Ravi Kumar", isActive: false }));
    renderPage();
    const dialog = await openNewUserAndFill();

    await userEvent.click(within(dialog).getByRole("button", { name: "OK" }));
    await userEvent.click(await within(dialog).findByRole("button", { name: "Open Ravi Kumar" }));

    expect(await screen.findByText("User Detail Page")).toBeInTheDocument();
  });

  it("New User: a phone that belongs to an ACTIVE user is shown under Phone", async () => {
    userApi.createUser.mockRejectedValue(conflict("phone", { _id: "user-1", name: "Manager One", isActive: true }));
    renderPage();
    const dialog = await openNewUserAndFill({ email: "new@test.local", phone: "9876543210" });

    await userEvent.click(within(dialog).getByRole("button", { name: "OK" }));

    const phoneItem = fieldItem(dialog, "Phone");
    expect(
      await within(phoneItem).findByText("This phone number already belongs to Manager One. Open that user instead.")
    ).toBeInTheDocument();
    expect(within(phoneItem).getByRole("button", { name: "Open Manager One" })).toBeInTheDocument();
  });

  it("the message clears once the admin changes that field", async () => {
    userApi.createUser.mockRejectedValue(conflict("email", { _id: "user-2", name: "Ravi Kumar", isActive: false }));
    renderPage();
    const dialog = await openNewUserAndFill();

    await userEvent.click(within(dialog).getByRole("button", { name: "OK" }));
    await within(dialog).findByRole("button", { name: "Open Ravi Kumar" });

    await userEvent.type(within(dialog).getByLabelText("Email"), "x");

    await waitFor(() =>
      expect(within(dialog).queryByRole("button", { name: "Open Ravi Kumar" })).not.toBeInTheDocument()
    );
  });

  it("Edit User: an email that belongs to someone else is shown under Email", async () => {
    userApi.getUser.mockResolvedValue({ data: { data: SAMPLE_USERS[0] } });
    userApi.updateUser.mockRejectedValue(conflict("email", { _id: "user-2", name: "Ravi Kumar", isActive: false }));
    renderPage();
    await screen.findAllByText("Manager One");

    await userEvent.click(screen.getAllByRole("button", { name: /edit/i })[0]);
    const dialog = await screen.findByRole("dialog", { name: "Edit User" });
    const emailInput = within(dialog).getByLabelText("Email");
    await userEvent.clear(emailInput);
    await userEvent.type(emailInput, "ravi@test.local");
    await userEvent.click(within(dialog).getByRole("button", { name: "OK" }));

    const emailItem = fieldItem(dialog, "Email");
    expect(
      await within(emailItem).findByText(
        "This email already belongs to Ravi Kumar (inactive). Activate and edit that user instead."
      )
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Edit User" })).toBeInTheDocument();
  });

  it("any other server error is shown, and the form stays open — never a silent OK", async () => {
    const error = new Error("Request failed with status code 400");
    error.response = { status: 400, data: { success: false, message: "Work type must be one of: office, field", errors: [] } };
    userApi.createUser.mockRejectedValue(error);
    renderPage();
    const dialog = await openNewUserAndFill({ email: "new@test.local" });

    await userEvent.click(within(dialog).getByRole("button", { name: "OK" }));

    await waitFor(() => expect(message.error).toHaveBeenCalledWith("Work type must be one of: office, field"));
    expect(screen.getByRole("dialog", { name: "New User" })).toBeInTheDocument();
    await waitFor(() =>
      expect(within(dialog).getByRole("button", { name: "OK" })).not.toHaveClass("ant-btn-loading")
    );
  });
});
