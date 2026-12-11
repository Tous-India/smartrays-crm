import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import * as leaveApi from "./api/leaveApi";
import LeaveApprovalPreview from "./components/LeaveApprovalPreview";
import LeaveApprovalCards from "./components/LeaveApprovalCards";

vi.mock("./api/leaveApi", async (importOriginal) => ({ ...(await importOriginal()), getLeaveApprovalPreview: vi.fn() }));

/**
 * Owner walk-through (11 Dec 2026): approving a half-hour short leave, the
 * card said "Full Day" and the confirmation said "Recorded as Unpaid: their
 * free paid day is already used this month…" — neither is what happens.
 * Wording only; what approval records is unchanged.
 */
describe("Approving a short leave or a comp-off", () => {
  it("does not call a short leave Unpaid in the confirmation", async () => {
    leaveApi.getLeaveApprovalPreview.mockResolvedValue({ data: { data: { willBePaid: false, days: 1, type: "short_leave" } } });
    render(<LeaveApprovalPreview leaveId="S1" />);

    await waitFor(() => expect(screen.getByTestId("leave-approval-preview")).toHaveTextContent(/Recorded as Short leave/));
    expect(screen.getByTestId("leave-approval-preview")).not.toHaveTextContent(/Unpaid/);
  });

  it("says a comp-off uses a comp-off day", async () => {
    leaveApi.getLeaveApprovalPreview.mockResolvedValue({ data: { data: { willBePaid: false, days: 1, type: "comp_off" } } });
    render(<LeaveApprovalPreview leaveId="C1" />);

    await waitFor(() => expect(screen.getByTestId("leave-approval-preview")).toHaveTextContent(/Recorded as Comp-off/));
    expect(screen.getByTestId("leave-approval-preview")).not.toHaveTextContent(/Unpaid/);
  });

  it("shows a short leave's hours on its card, not Full Day", () => {
    render(
      <LeaveApprovalCards
        requests={[
          {
            _id: "S1",
            employeeId: "e1",
            type: "short_leave",
            isHalfDay: false,
            shortLeaveFrom: "10:00",
            shortLeaveHours: 0.5,
            startDate: "2026-12-17T00:00:00.000Z",
            endDate: "2026-12-17T00:00:00.000Z",
            reason: "bank work",
            status: "pending",
          },
        ]}
        employeeNameById={new Map([["e1", "Test Employee"]])}
        canApprove
        canActOnRow={() => true}
        onApprove={() => {}}
      />
    );

    const card = screen.getByTestId("leave-approval-card-S1");
    expect(card).not.toHaveTextContent("Full Day");
    expect(card).toHaveTextContent("0.5 h");
  });
});
