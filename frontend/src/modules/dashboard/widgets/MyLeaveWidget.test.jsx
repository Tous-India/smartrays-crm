import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import MyLeaveWidget from "./MyLeaveWidget";
import useSessionStore from "../../../store/sessionStore";
import * as leaveApi from "../../leave/api/leaveApi";

vi.mock("../../leave/api/leaveApi", () => ({ listLeave: vi.fn(), getLeaveBalance: vi.fn() }));

function renderWidget() {
  return render(
    <MemoryRouter>
      <MyLeaveWidget />
    </MemoryRouter>
  );
}

const setUser = (permissions) => useSessionStore.setState({ user: { _id: "emp-1", role: "employee", permissions }, isAuthenticated: true, isLoading: false });

describe("MyLeaveWidget — my own leave (UI redesign 2026-12)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setUser({ leave: { view: true } });
  });

  it("shows paid leave left, how many wait for approval, and my latest requests (scope own)", async () => {
    leaveApi.listLeave.mockResolvedValue({
      data: {
        data: [
          { _id: "a", status: "approved", type: "paid", startDate: "2026-11-02", endDate: "2026-11-03" },
          { _id: "b", status: "pending", type: "unpaid", startDate: "2026-12-20", endDate: "2026-12-20" },
        ],
      },
    });
    leaveApi.getLeaveBalance.mockResolvedValue({ data: { data: { paidLeaveUsed: 2, paidLeaveLimit: 12, paidLeaveRemaining: 10 } } });
    renderWidget();

    expect(await screen.findByText("20 Dec 2026")).toBeInTheDocument();
    expect(screen.getByTestId("my-leave-remaining")).toHaveTextContent("10Paid leave left of 12");
    expect(screen.getByTestId("my-leave-pending")).toHaveTextContent("1");
    expect(screen.getByText("Pending")).toBeInTheDocument();
    expect(screen.getByText("Approved")).toBeInTheDocument();
    expect(leaveApi.listLeave).toHaveBeenCalledWith("own");
    expect(screen.getByRole("link", { name: /Apply or view/ })).toHaveAttribute("href", "/leave");
  });

  it("still shows the list when only the balance fails, and an empty line when there is nothing", async () => {
    leaveApi.listLeave.mockResolvedValue({ data: { data: [] } });
    leaveApi.getLeaveBalance.mockRejectedValue(new Error("no balance"));
    renderWidget();

    expect(await screen.findByText("No leave requests yet.")).toBeInTheDocument();
    expect(screen.getByTestId("my-leave-remaining")).toHaveTextContent("—");
  });

  it("shows an inline error when the list fails", async () => {
    leaveApi.listLeave.mockRejectedValue(new Error("down"));
    leaveApi.getLeaveBalance.mockResolvedValue({ data: { data: null } });
    renderWidget();

    expect(await screen.findByText("Couldn't load this widget")).toBeInTheDocument();
  });

  it("renders nothing without leave.view", () => {
    setUser({});
    const { container } = renderWidget();

    expect(container).toBeEmptyDOMElement();
    expect(leaveApi.listLeave).not.toHaveBeenCalled();
  });
});
