// Owner decision 2026-12-10 (employees did not choose Paid/Unpaid) was REVERTED
// on 2026-12-11: everyone chooses again. Labels still read "Pending", then
// "Approved · Paid/Unpaid"; approvers still see whether the free day is used.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LeaveRequestModal from "./components/LeaveRequestModal";
import MyLeaveCards from "./components/MyLeaveCards";
import LeaveApprovalPreview from "./components/LeaveApprovalPreview";
import { leaveOutcomeLabel, choosesLeaveType } from "./leaveOutcome";
import useSessionStore from "../../store/sessionStore";
import * as leaveApi from "./api/leaveApi";

vi.mock("./api/leaveApi", async (importOriginal) => ({ ...(await importOriginal()), getLeaveApprovalPreview: vi.fn() }));

function asRole(role) {
  useSessionStore.setState({ user: { _id: "u1", name: "Someone", role, permissions: {} }, isAuthenticated: true, isLoading: false });
}

async function fillAndSubmit() {
  await userEvent.type(screen.getByLabelText("Start Date"), "2027-03-10");
  await userEvent.keyboard("{Escape}");
  // One day: Paid is one day at a time (audit, 2026-12-14).
  await userEvent.type(screen.getByLabelText("End Date"), "2027-03-10");
  await userEvent.keyboard("{Escape}");
  await userEvent.type(screen.getByLabelText("Reason"), "Village wedding");
  await userEvent.click(screen.getByRole("button", { name: "Submit Request" }));
}

describe("Leave request form — who chooses Paid/Unpaid", () => {
  it.each(["employee", "sales_associate"])("%s: chooses Paid/Unpaid again (reverted 2026-12-11) and the choice is sent", async (role) => {
    asRole(role);
    const onSubmit = vi.fn();
    render(<LeaveRequestModal open onCancel={vi.fn()} onSubmit={onSubmit} isSubmitting={false} />);

    expect(screen.getByLabelText("Type")).toBeInTheDocument();
    expect(screen.queryByTestId("leave-paid-note")).not.toBeInTheDocument();
    await fillAndSubmit();

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ type: "paid" });
  });

  it("manager: keeps the Type field and sends the chosen type, as before", async () => {
    asRole("manager");
    const onSubmit = vi.fn();
    render(<LeaveRequestModal open onCancel={vi.fn()} onSubmit={onSubmit} isSubmitting={false} />);

    expect(screen.getByLabelText("Type")).toBeInTheDocument();
    await fillAndSubmit();
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ type: "paid" });
  });
});

describe("What the employee sees", () => {
  beforeEach(() => asRole("employee"));

  it("labels: Pending before a decision, then Approved · Paid / Approved · Unpaid", () => {
    expect(leaveOutcomeLabel({ status: "pending", type: "unpaid" })).toBe("Pending");
    expect(leaveOutcomeLabel({ status: "approved", type: "paid" })).toBe("Approved · Paid");
    expect(leaveOutcomeLabel({ status: "approved", type: "unpaid" })).toBe("Approved · Unpaid");
    expect(leaveOutcomeLabel({ status: "rejected", type: "unpaid" })).toBe("Declined");
    expect(choosesLeaveType("employee")).toBe(true);
    expect(choosesLeaveType("admin")).toBe(true);
  });

  it("phone cards show no provisional Unpaid tag while pending, and the final type once approved", () => {
    render(
      <MyLeaveCards
        isLoading={false}
        requests={[
          { _id: "a", status: "pending", type: "unpaid", startDate: "2027-03-10", endDate: "2027-03-12", reason: "Wedding" },
          { _id: "b", status: "approved", type: "paid", startDate: "2027-02-10", endDate: "2027-02-10", reason: "Doctor" },
        ]}
      />
    );

    expect(screen.getByTestId("my-leave-card-a")).toHaveTextContent("Pending");
    expect(screen.getByTestId("my-leave-card-a")).not.toHaveTextContent("Unpaid");
    expect(screen.getByTestId("my-leave-card-b")).toHaveTextContent("Approved · Paid");
  });
});

describe("Approve confirmation tells the approver about the free paid day", () => {
  it("says Paid when the free day will be used", async () => {
    leaveApi.getLeaveApprovalPreview.mockResolvedValue({ data: { data: { willBePaid: true, days: 1, type: "unpaid" } } });
    render(<LeaveApprovalPreview leaveId="L1" />);

    await waitFor(() => expect(screen.getByTestId("leave-approval-preview")).toHaveTextContent(/Recorded as Paid/));
    expect(leaveApi.getLeaveApprovalPreview).toHaveBeenCalledWith("L1");
  });

  it("says Unpaid when it will not", async () => {
    leaveApi.getLeaveApprovalPreview.mockResolvedValue({ data: { data: { willBePaid: false, days: 3, type: "unpaid" } } });
    render(<LeaveApprovalPreview leaveId="L2" />);

    await waitFor(() => expect(screen.getByTestId("leave-approval-preview")).toHaveTextContent(/Recorded as Unpaid/));
  });
});
