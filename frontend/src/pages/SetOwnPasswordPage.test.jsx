import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import ProtectedRoute from "../routes/ProtectedRoute";
import useSessionStore from "../store/sessionStore";
import * as authApi from "../modules/auth/api";

/** First sign-in (owner, 15 Dec 2026): nothing opens until the person has set their own password. */
vi.mock("../modules/auth/api", () => ({ loginRequest: vi.fn(), logoutRequest: vi.fn(), fetchCurrentUser: vi.fn(), setOwnPasswordRequest: vi.fn() }));

const USER = { _id: "u1", name: "Ravi", role: "employee", mustChangePassword: true };
const open = (path = "/leads") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<div>Login Page</div>} />
        <Route element={<ProtectedRoute />}>
          <Route path="*" element={<div>The CRM</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
const fill = async (first, second = first) => {
  await userEvent.type(screen.getByLabelText("New password"), first);
  await userEvent.type(screen.getByLabelText("Repeat new password"), second);
  await userEvent.click(screen.getByRole("button", { name: "Save and continue" }));
};

beforeEach(() => {
  vi.clearAllMocks();
  useSessionStore.setState({ user: USER, isAuthenticated: true, isLoading: false });
});

describe("first sign-in", () => {
  it.each(["/leads", "/dashboard", "/settings/users"])("shows only the new-password screen at %s", (path) => {
    open(path);
    expect(screen.getByText("Please set your own password to continue.")).toBeInTheDocument();
    expect(screen.queryByText("The CRM")).not.toBeInTheDocument();
  });

  it("refuses a short password and two that differ, without calling the server", async () => {
    open();
    await fill("short");
    expect((await screen.findAllByText("Password must be at least 8 characters")).length).toBeGreaterThan(0);
    await userEvent.clear(screen.getByLabelText("New password"));
    await userEvent.clear(screen.getByLabelText("Repeat new password"));
    await fill("MyOwn#Pass9", "MyOwn#Pass8");
    expect(await screen.findByText("The two passwords are not the same")).toBeInTheDocument();
    expect(authApi.setOwnPasswordRequest).not.toHaveBeenCalled();
  });

  it("shows the server's reason when the password is the one given", async () => {
    authApi.setOwnPasswordRequest.mockRejectedValue({ response: { data: { message: "Please choose a password different from the one you were given" } } });
    open();
    await fill("Welcome@123");
    expect(await screen.findByText(/different from the one you were given/)).toBeInTheDocument();
    expect(screen.queryByText("The CRM")).not.toBeInTheDocument();
  });

  it("opens the CRM on the page asked for once it is saved", async () => {
    authApi.setOwnPasswordRequest.mockResolvedValue({ data: { data: { ...USER, mustChangePassword: false } } });
    open();
    await fill("MyOwn#Pass9");
    expect(await screen.findByText("The CRM")).toBeInTheDocument();
    expect(authApi.setOwnPasswordRequest).toHaveBeenCalledWith({ newPassword: "MyOwn#Pass9" });
  });

  it("lets the person sign out instead", async () => {
    authApi.logoutRequest.mockResolvedValue({});
    open();
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(screen.getByText("Login Page")).toBeInTheDocument());
  });

  it("never asks anyone else", () => {
    useSessionStore.setState({ user: { ...USER, mustChangePassword: undefined } });
    open();
    expect(screen.getByText("The CRM")).toBeInTheDocument();
  });
});
