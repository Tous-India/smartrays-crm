import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import TicketsOpenWidget from "./TicketsOpenWidget";
import useSessionStore from "../../../store/sessionStore";
import * as complaintApi from "../../complaint/api/complaintApi";

vi.mock("antd", async (importOriginal) => {
  const actual = await importOriginal();
  const mockMessage = { success: vi.fn(), error: vi.fn() };
  actual.App.useApp = () => ({ message: mockMessage });
  return { ...actual, message: mockMessage };
});

vi.mock("../../complaint/api/complaintApi", () => ({
  listComplaints: vi.fn(),
  // The one-click assign (UI redesign 2026-12) reuses the module's own dialog and call.
  assignComplaint: vi.fn(),
  listComplaintAssignees: vi.fn(),
}));

// Stands in for the complaints module's own dialog: calls onAssign like its OK button does.
vi.mock("../../complaint/components/AssignComplaintModal", () => ({
  default: ({ complaint, onAssign }) => (
    <button type="button" onClick={() => onAssign({ assignedToId: "tech-1", priority: "high", visitDate: "2026-12-10" })}>
      Save assignment for {complaint.number}
    </button>
  ),
}));

function renderWidget() {
  return render(
    <MemoryRouter>
      <TicketsOpenWidget />
    </MemoryRouter>
  );
}

const setUser = (user) => useSessionStore.setState({ user, isAuthenticated: true, isLoading: false });

describe("TicketsOpenWidget — customer complaints on the dashboard (2026-10-23)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("counts complaints not assigned yet and those past their visit date, and links to them", async () => {
    setUser({ _id: "admin-1", role: "admin", permissions: {} });
    complaintApi.listComplaints.mockResolvedValue({
      data: {
        data: [
          { _id: "a", status: "open", visitDate: null },
          { _id: "b", status: "open", visitDate: null },
          { _id: "c", status: "working", visitDate: "2020-01-01" },
          { _id: "d", status: "assigned", visitDate: "2999-01-01" },
          { _id: "e", status: "resolved", visitDate: "2020-01-01" },
        ],
      },
    });
    renderWidget();

    await waitFor(() => expect(screen.getByText("Not assigned").closest(".ant-statistic")).toHaveTextContent("2"));
    expect(screen.getByText("Visit date passed").closest(".ant-statistic")).toHaveTextContent("1");
    expect(screen.getByRole("link", { name: /View complaints/ })).toHaveAttribute("href", "/complaints");
  });

  it("shows for someone granted complaints.assign, not for a manager with only the old tickets permissions", async () => {
    complaintApi.listComplaints.mockResolvedValue({ data: { data: [] } });
    setUser({ _id: "m-1", role: "manager", permissions: { tickets: { view_all: true, assign: true } } });
    const { unmount } = renderWidget();
    expect(screen.queryByText("Customer complaints")).not.toBeInTheDocument();
    expect(complaintApi.listComplaints).not.toHaveBeenCalled();
    unmount();

    setUser({ _id: "c-1", role: "employee", permissions: { complaints: { view_all: true, assign: true } } });
    renderWidget();
    expect(await screen.findByText("Customer complaints")).toBeInTheDocument();
  });

  it("lists unassigned complaints first, then overdue ones, and assigns in one click through assignComplaint", async () => {
    setUser({ _id: "admin-1", role: "admin", permissions: {} });
    complaintApi.listComplaints.mockResolvedValue({
      data: {
        data: [
          { _id: "late", number: "C-7", status: "working", visitDate: "2020-01-01", customerName: "Late Co", assigneeName: "Ravi" },
          { _id: "new", number: "C-9", status: "open", customerName: "New Co", createdAt: "2026-12-08T10:00:00.000Z" },
          { _id: "done", number: "C-1", status: "resolved", customerName: "Done Co" },
        ],
      },
    });
    complaintApi.assignComplaint.mockResolvedValue({});
    renderWidget();

    const rows = await screen.findAllByTestId("dashboard-complaint-row");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("New Co");
    expect(rows[1]).toHaveTextContent("Late Co");
    expect(screen.getByRole("button", { name: "Reassign complaint C-7" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Assign complaint C-9" }));
    await userEvent.click(screen.getByRole("button", { name: "Save assignment for C-9" }));

    await waitFor(() => expect(complaintApi.assignComplaint).toHaveBeenCalledWith("new", { assignedToId: "tech-1", priority: "high", visitDate: "2026-12-10" }));
    await waitFor(() => expect(complaintApi.listComplaints).toHaveBeenCalledTimes(2));
  });

  it("shows the counts but no Assign button for someone who may only view", async () => {
    setUser({ _id: "v-1", role: "employee", permissions: { complaints: { view_all: true } } });
    complaintApi.listComplaints.mockResolvedValue({ data: { data: [{ _id: "a", number: "C-2", status: "open", customerName: "Solo" }] } });
    renderWidget();

    expect(await screen.findByText("Solo")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Assign complaint/ })).not.toBeInTheDocument();
  });

  it("shows an inline error when the list fails", async () => {
    setUser({ _id: "admin-1", role: "admin", permissions: {} });
    complaintApi.listComplaints.mockRejectedValue(new Error("down"));
    renderWidget();

    expect(await screen.findByText("Couldn't load this widget")).toBeInTheDocument();
  });
});
