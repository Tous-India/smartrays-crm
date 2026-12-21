import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import dayjs from "dayjs";
import MyDayWidget from "./MyDayWidget";
import useSessionStore from "../../../store/sessionStore";
import * as attendanceApi from "../../attendance/api/attendanceApi";

vi.mock("../../attendance/api/attendanceApi", () => ({ getMyAttendance: vi.fn() }));
// The selfie + GPS flow itself is tested in the attendance module.
vi.mock("../../attendance/components/AttendanceCaptureFlow", () => ({ default: ({ isCheckedIn }) => <div data-testid="capture-flow">{isCheckedIn ? "check-out flow" : "check-in flow"}</div> }));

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

  describe("on a phone (18 Dec 2026): a big Check in / Check out button", () => {
    let width;
    beforeEach(() => {
      width = window.innerWidth;
      window.innerWidth = 390;
    });
    afterEach(() => {
      window.innerWidth = width;
    });

    it("not checked in: a Check in button that opens the selfie + GPS flow", async () => {
      attendanceApi.getMyAttendance.mockResolvedValue({ data: { data: [] } });
      renderWidget();
      expect(await screen.findByTestId("my-day-not_checked_in")).toHaveTextContent("Tap Check in to start your day.");
      await userEvent.click(screen.getByTestId("my-day-check-in"));
      expect(await screen.findByTestId("capture-flow")).toHaveTextContent("check-in flow");
    });

    it("checked in: a Check out button with the check-in time, opening the check-out flow", async () => {
      const checkIn = dayjs().subtract(1, "hour").toISOString();
      attendanceApi.getMyAttendance.mockResolvedValue({ data: { data: [{ _id: "r1", status: "present", checkIn: { time: checkIn }, checkOut: { time: null } }] } });
      renderWidget();
      const button = await screen.findByTestId("my-day-check-out");
      expect(button).toHaveTextContent(/Check out · in since \d{1,2}:\d{2}/);
      expect(screen.queryByTestId("my-day-check-in")).not.toBeInTheDocument();
      await userEvent.click(button);
      expect(await screen.findByTestId("capture-flow")).toHaveTextContent("check-out flow");
    });

    it("checked out for the day: no button", async () => {
      const day = dayjs().startOf("day").add(9, "hour");
      attendanceApi.getMyAttendance.mockResolvedValue({ data: { data: [{ _id: "r1", status: "present", checkIn: { time: day.toISOString() }, checkOut: { time: day.add(8, "hour").toISOString() } }] } });
      renderWidget();
      await screen.findByTestId("my-day-checked_out");
      expect(screen.queryByTestId("my-day-check-in")).not.toBeInTheDocument();
      expect(screen.queryByTestId("my-day-check-out")).not.toBeInTheDocument();
    });
  });

  it("a computer keeps the text and no button (Check in is in the top bar)", async () => {
    attendanceApi.getMyAttendance.mockResolvedValue({ data: { data: [] } });
    renderWidget();
    await screen.findByTestId("my-day-not_checked_in");
    expect(screen.queryByTestId("my-day-check-in")).not.toBeInTheDocument();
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
