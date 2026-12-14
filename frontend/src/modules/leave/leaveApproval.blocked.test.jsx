import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as leaveApi from "./api/leaveApi";
import LeaveApprovalPreview from "./components/LeaveApprovalPreview";
import LeaveRequestModal from "./components/LeaveRequestModal";

vi.mock("./api/leaveApi", async (importOriginal) => ({ ...(await importOriginal()), getLeaveApprovalPreview: vi.fn() }));

/**
 * Team & HR audit (2026-12-14): a "Paid" request the rules can never approve.
 * The confirmation promised "Recorded as Paid" and approving then failed; the
 * form let anyone send a multi-day Paid request. The rules are unchanged.
 */
describe("Approving a paid request the rules refuse", () => {
  it("says it cannot be approved as Paid, with the server's reason, instead of promising Paid", async () => {
    leaveApi.getLeaveApprovalPreview.mockResolvedValue({
      data: {
        data: {
          willBePaid: false,
          days: 1,
          type: "paid",
          blockedReason: "This employee has already used their one paid leave for this month.",
        },
      },
    });
    render(<LeaveApprovalPreview leaveId="P1" />);

    const line = await screen.findByTestId("leave-approval-preview");
    await waitFor(() => expect(line).toHaveTextContent(/can't be approved as Paid/i));
    expect(line).toHaveTextContent(/already used their one paid leave/);
    expect(line).not.toHaveTextContent(/Recorded as Paid/);
  });
});

describe("Requesting more than one Paid day", () => {
  it("asks for Unpaid before sending", async () => {
    const onSubmit = vi.fn();
    render(<LeaveRequestModal open onCancel={vi.fn()} onSubmit={onSubmit} isSubmitting={false} />);

    await userEvent.type(screen.getByLabelText("Start Date"), "2027-03-08");
    await userEvent.keyboard("{Escape}");
    await userEvent.type(screen.getByLabelText("End Date"), "2027-03-09");
    await userEvent.keyboard("{Escape}");
    await userEvent.type(screen.getByLabelText("Reason"), "Family function");
    await userEvent.click(screen.getByRole("button", { name: "Submit Request" }));

    expect(await screen.findByText(/Paid leave is one day at a time/)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  }, 40000);
});
