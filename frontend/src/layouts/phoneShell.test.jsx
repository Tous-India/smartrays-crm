import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import MainLayout from "./MainLayout";
import { activePhoneTab, leaveTabTarget, wantsPhoneShell } from "./phoneShell";
import useSessionStore from "../store/sessionStore";
import * as notificationApi from "../modules/notification/api/notificationApi";
import * as selfApi from "../modules/user/api/selfApi";
import { resetAssignedWork } from "../hooks/useAssignedWork";
import WorkHubPage from "../modules/pwa/pages/WorkHubPage";
import MessagesPage from "../modules/pwa/pages/MessagesPage";
import MePage from "../modules/pwa/pages/MePage";

// iPhone PWA, Step 2 (18 Dec 2026): phone size or installed → bottom tabs.

vi.mock("../modules/user/api/userApi", () => ({ updateUser: vi.fn() }));
vi.mock("../modules/user/api/selfApi", () => ({ fetchMyAssignedWork: vi.fn() }));
vi.mock("../modules/notification/api/notificationApi", () => ({
  listNotifications: vi.fn(),
  listNotificationsByType: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
}));

const EMPLOYEE = { _id: "e-1", name: "Suresh Kumar", email: "suresh@smartrays.test", role: "employee", permissions: { expenses: { create: true } } };
const ADMIN = { _id: "a-1", name: "Priya Admin", role: "admin", permissions: {} };

function renderAt(path, user = EMPLOYEE) {
  useSessionStore.setState({ user, isAuthenticated: true, isLoading: false });
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/dashboard" element={<div>Dashboard Content</div>} />
          <Route path="/work" element={<WorkHubPage />} />
          <Route path="/messages" element={<MessagesPage />} />
          <Route path="/me" element={<MePage />} />
          <Route path="/leave" element={<div>Leave Content</div>} />
          <Route path="/complaints" element={<div>Complaints Content</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

let width;
beforeEach(() => {
  vi.clearAllMocks();
  resetAssignedWork();
  width = window.innerWidth;
  notificationApi.listNotifications.mockResolvedValue({ data: { data: [] } });
  notificationApi.listNotificationsByType.mockResolvedValue({ data: { data: [] } });
  selfApi.fetchMyAssignedWork.mockResolvedValue({ data: { data: { complaints: 2, visits: 0 } } });
});
afterEach(() => {
  window.innerWidth = width;
});

function phone() {
  window.innerWidth = 390;
}

describe("when the phone layout is used", () => {
  it("phone size, or an installed app up to tablet size", () => {
    expect(wantsPhoneShell(390, false)).toBe(true);
    expect(wantsPhoneShell(900, false)).toBe(false);
    expect(wantsPhoneShell(900, true)).toBe(true);
    expect(wantsPhoneShell(1440, true)).toBe(false);
  });

  it("lights the right tab for each page", () => {
    expect(activePhoneTab("/dashboard")).toBe("home");
    expect(activePhoneTab("/leave")).toBe("leave");
    expect(activePhoneTab("/attendance", "?tab=leave-requests")).toBe("leave");
    expect(activePhoneTab("/attendance")).toBe("work");
    expect(activePhoneTab("/complaints/12")).toBe("work");
    expect(activePhoneTab("/messages")).toBe("messages");
    expect(activePhoneTab("/me")).toBe("me");
    expect(activePhoneTab("/settings/account")).toBe("me");
  });

  it("Leave goes to the person's own leave, or Attendance's leave tab for admin and managers", () => {
    expect(leaveTabTarget(EMPLOYEE, true)).toBe("/leave");
    expect(leaveTabTarget(ADMIN, false)).toBe("/attendance?tab=leave-requests");
    expect(leaveTabTarget({ role: "manager" }, false)).toBe("/attendance?tab=leave");
  });
});

describe("MainLayout on a phone", () => {
  it("shows the five bottom tabs and no sidebar", async () => {
    phone();
    renderAt("/dashboard");
    await screen.findByText("Dashboard Content");
    const bar = screen.getByTestId("phone-tab-bar");
    expect(within(bar).getAllByRole("link").map((a) => a.textContent)).toEqual(["Home", "Work", "Leave", "Messages", "Me"]);
    expect(screen.getByTestId("tab-home")).toHaveAttribute("aria-current", "page");
    expect(screen.getByTestId("tab-leave")).toHaveAttribute("href", "/leave");
    expect(screen.queryByRole("menuitem")).not.toBeInTheDocument();
  });

  it("keeps the sidebar and no tabs on a computer", async () => {
    window.innerWidth = 1440;
    renderAt("/dashboard");
    await screen.findByText("Dashboard Content");
    expect(screen.queryByTestId("phone-tab-bar")).not.toBeInTheDocument();
    expect(screen.getAllByRole("menuitem").length).toBeGreaterThan(0);
  });

  it("Work: what is assigned to me first, then the screens I may open (same rules as the sidebar)", async () => {
    phone();
    renderAt("/work");
    expect(await screen.findByTestId("work-mine-complaints")).toHaveTextContent("My complaints2");
    expect(screen.queryByTestId("work-mine-visits")).not.toBeInTheDocument();
    const hub = screen.getByTestId("work-hub");
    expect(within(hub).getByText("Attendance")).toBeInTheDocument();
    // Their own tab on a phone, so not repeated in Work.
    expect(within(hub).queryByText("Dashboard")).not.toBeInTheDocument();
    expect(within(hub).queryByText("Leave")).not.toBeInTheDocument();
    expect(within(hub).queryByText("Settings")).not.toBeInTheDocument();
    // Not allowed for an employee.
    expect(within(hub).queryByText("Payments")).not.toBeInTheDocument();
    expect(screen.getByTestId("tab-work")).toHaveAttribute("aria-current", "page");
  });

  it("Messages: lists notifications and opens the related page", async () => {
    phone();
    notificationApi.listNotifications.mockResolvedValue({
      data: { data: [{ _id: "n1", message: "Complaint #12 assigned to you", isRead: false, createdAt: new Date().toISOString(), relatedEntity: { module: "complaints", id: "12" } }] },
    });
    notificationApi.markNotificationRead.mockResolvedValue({ data: {} });
    renderAt("/messages");
    const row = await screen.findByText("Complaint #12 assigned to you");
    expect(screen.getByText("1 unread")).toBeInTheDocument();
    await userEvent.click(row);
    expect(notificationApi.markNotificationRead).toHaveBeenCalledWith("n1");
  });

  it("admin on a phone reaches every admin page from Work or Me", async () => {
    phone();
    selfApi.fetchMyAssignedWork.mockResolvedValue({ data: { data: {} } });
    const { unmount } = renderAt("/work", ADMIN);
    const hub = await screen.findByTestId("work-hub");
    for (const [label, href] of [["Reports", "/reports"], ["Payroll", "/payroll"], ["Audit log", "/admin/audit-log"], ["Deleted items", "/admin/deleted"], ["Payments", "/payments"], ["Customers", "/customers"], ["Leads", "/leads"]]) {
      expect(within(hub).getByRole("link", { name: new RegExp(`(^|\\s)${label} right$`) })).toHaveAttribute("href", href);
    }
    unmount();
    renderAt("/me", ADMIN);
    expect(await screen.findByTestId("me-settings-users")).toHaveAttribute("href", "/settings/users");
    expect(screen.getByTestId("me-settings-teams")).toHaveAttribute("href", "/settings/teams");
    expect(screen.getByTestId("me-settings-permissions")).toHaveAttribute("href", "/settings/permissions");
    expect(screen.getByTestId("me-account")).toHaveAttribute("href", "/settings/account");
    expect(screen.getByTestId("tab-leave")).toHaveAttribute("href", "/attendance?tab=leave-requests");
  });

  it("an employee's Me has no Settings section", async () => {
    phone();
    renderAt("/me");
    await screen.findByTestId("me-card");
    expect(screen.queryByTestId("me-admin")).not.toBeInTheDocument();
  });

  it("Me: profile, my things, this phone, sign out", async () => {
    phone();
    renderAt("/me");
    const card = await screen.findByTestId("me-card");
    expect(card).toHaveTextContent("Suresh Kumar");
    expect(screen.getByTestId("me-leave")).toHaveAttribute("href", "/leave");
    expect(screen.getByTestId("me-claims")).toHaveAttribute("href", "/expenses");
    expect(screen.getByTestId("me-app")).toHaveAttribute("href", "/app");
    expect(screen.getByTestId("me-push")).toBeInTheDocument();
    expect(screen.getByTestId("me-sign-out")).toBeInTheDocument();
    expect(screen.getByTestId("tab-me")).toHaveAttribute("aria-current", "page");
  });
});
