import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { LeaveExtras } from "./components/LeaveBalanceCard";
import { leaveExtraNote } from "./leaveOutcome";

describe("Part 2 leave display (owner, 2026-12-11)", () => {
  it("shows comp-offs, when they lapse and short leaves used", () => {
    render(
      <LeaveExtras
        balance={{
          compOffAvailable: 2,
          compOffPending: 1,
          compOffLapsesOn: "2027-03-31T00:00:00.000Z",
          shortLeavesUsed: 1,
          shortLeaveLimit: 2,
        }}
      />,
    );
    const box = screen.getByTestId("leave-extras");
    expect(box).toHaveTextContent("Comp-off: 2 (+1 requested)");
    expect(box).toHaveTextContent("lapses on 31 Mar 2027");
    expect(box).toHaveTextContent("Short leave: 1 / 2 this month");
  });

  it("shows nothing for an older server answer without comp-offs", () => {
    const { container } = render(<LeaveExtras balance={{ paidLeaveUsed: 0 }} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("describes a short leave and a long leave's reason", () => {
    expect(leaveExtraNote({ type: "short_leave", shortLeaveFrom: "10:30", shortLeaveHours: 1.5 })).toBe("From 10:30 for 1.5 h");
    expect(leaveExtraNote({ type: "paid", longLeaveReason: "Sister wedding in the village" })).toBe(
      "Why more than 5 days: Sister wedding in the village",
    );
    expect(leaveExtraNote({ type: "paid" })).toBe("");
  });
});
