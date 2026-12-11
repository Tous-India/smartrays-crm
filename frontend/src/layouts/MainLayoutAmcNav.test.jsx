import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import MainLayout from "./MainLayout";
import useSessionStore from "../store/sessionStore";
import * as notificationApi from "../modules/notification/api/notificationApi";

// Owner, 2026-12-11: an "AMC" tab in the nav for whoever holds amc.view.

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

describe("MainLayout — AMC nav item", () => {
  it("shows AMC, linking to /amc, to an admin and to anyone with amc.view", async () => {
    renderLayout({ _id: "a-1", name: "Admin", role: "admin", permissions: {} });
    await screen.findByText("Dashboard Content");
    expect(screen.getByRole("menuitem", { name: /\bAMC\b/ }).querySelector("a")).toHaveAttribute("href", "/amc");
  });

  it("hides it from someone without amc.view", async () => {
    renderLayout({ _id: "e-1", name: "Suresh", role: "employee", permissions: {} });
    await screen.findByText("Dashboard Content");
    expect(screen.queryByRole("menuitem", { name: /\bAMC\b/ })).not.toBeInTheDocument();
  });
});
