import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import MainLayout from "./MainLayout";
import useSessionStore from "../store/sessionStore";
import * as notificationApi from "../modules/notification/api/notificationApi";

// 14 Dec 2026: "Audit log" and "Deleted items" in the nav — the admin role only.

vi.mock("../modules/user/api/userApi", () => ({ updateUser: vi.fn() }));
vi.mock("../modules/notification/api/notificationApi", () => ({
  listNotifications: vi.fn().mockResolvedValue({ data: { data: [] } }),
  listNotificationsByType: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
}));

function renderLayout(user) {
  useSessionStore.setState({ user, isAuthenticated: true, isLoading: false });
  return render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/dashboard" element={<div>Dashboard Content</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  notificationApi.listNotificationsByType.mockResolvedValue({ data: { data: [] } });
});

describe("MainLayout — admin-only Audit log and Deleted items", () => {
  it("the admin sees both, linking to their pages", async () => {
    renderLayout({ _id: "a-1", name: "Admin", role: "admin", permissions: {} });
    await screen.findByText("Dashboard Content");
    expect(screen.getByRole("menuitem", { name: /Audit log/ }).querySelector("a")).toHaveAttribute("href", "/admin/audit-log");
    expect(screen.getByRole("menuitem", { name: /Deleted items/ }).querySelector("a")).toHaveAttribute("href", "/admin/deleted");
  });

  it("a manager with every permission sees neither", async () => {
    const all = { view: true, create: true, edit: true, delete: true };
    renderLayout({
      _id: "m-1",
      name: "Manager",
      role: "manager",
      permissions: { leads: all, customers: all, payments: all, users: { view_all: true }, permissions: { manage: true } },
    });
    await screen.findByText("Dashboard Content");
    expect(screen.queryByRole("menuitem", { name: /Audit log/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /Deleted items/ })).not.toBeInTheDocument();
  });
});
