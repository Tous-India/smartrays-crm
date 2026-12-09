import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import dayjs from "dayjs";
import MyDayWidget from "./MyDayWidget";
import useSessionStore from "../../../store/sessionStore";
import * as attendanceApi from "../../attendance/api/attendanceApi";

vi.mock("../../attendance/api/attendanceApi", () => ({ getMyAttendance: vi.fn() }));

function renderWidget() {
  return render(
    <MemoryRouter>
      <MyDayWidget />
    </MemoryRouter>
  );
}

const setUser = (permissions) => useSessionStore.setState({ user: { _id: "emp-1", role: "employee", permissions }, isAuthenticated: true, isLoading: false });

describe("MyDayWidget — the employee's own day (UI redesign 2026-12)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setUser({ location: { view: true } });
  });

  it("shows 'Checked in' with the time when a shift is open, and days present this month", async () => {
    const checkIn = dayjs().subtract(2, "hour").toISOString();
    attendanceApi.getMyAttendance.mockResolvedValue({
      data: {
        data: [
          { _id: "r1", status: "present", checkIn: { time: checkIn }, checkOut: { time: null } },
          { _id: "r0", status: "present", checkIn: { time: dayjs().subtract(1, "day").toISOString() }, checkOut: { time: dayjs().subtract(1, "day").add(8, "hour").toISOString() } },
        ],
      },
    });
    renderWidget();

    expect(await screen.findByTestId("my-day-checked_in")).toHaveTextContent("Checked in");
    expect(screen.getByTestId("my-day-checked_in")).toHaveTextContent("2 h 00 min so far");
    expect(screen.getByText(/Days present this month/)).toHaveTextContent("Days present this month: 2");
    expect(attendanceApi.getMyAttendance).toHaveBeenCalledWith(dayjs().format("YYYY-MM"));
    expect(screen.getByRole("link", { name: /My attendance/ })).toHaveAttribute("href", "/attendance");
  });

  it("says 'Not checked in yet' and where to check in when there is no shift today", async () => {
    attendanceApi.getMyAttendance.mockResolvedValue({ data: { data: [] } });
    renderWidget();

    expect(await screen.findByTestId("my-day-not_checked_in")).toHaveTextContent("Use Check in at the top of the page");
  });

  it("shows an inline error when the fetch fails", async () => {
    attendanceApi.getMyAttendance.mockRejectedValue(new Error("down"));
    renderWidget();

    expect(await screen.findByText("Couldn't load this widget")).toBeInTheDocument();
  });

  it("renders nothing, and never fetches, without the own-location grant", () => {
    setUser({});
    const { container } = renderWidget();

    expect(container).toBeEmptyDOMElement();
    expect(attendanceApi.getMyAttendance).not.toHaveBeenCalled();
  });
});
