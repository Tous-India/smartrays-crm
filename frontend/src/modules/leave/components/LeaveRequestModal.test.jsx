import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LeaveRequestModal from "./LeaveRequestModal";

describe("LeaveRequestModal — half day", () => {
  it("shows the End Date field by default (not a half-day request)", () => {
    render(<LeaveRequestModal open onCancel={vi.fn()} onSubmit={vi.fn()} isSubmitting={false} />);

    expect(screen.getByLabelText("End Date")).toBeInTheDocument();
  });

  it("hides the End Date field once Half Day is checked", async () => {
    render(<LeaveRequestModal open onCancel={vi.fn()} onSubmit={vi.fn()} isSubmitting={false} />);

    await userEvent.click(screen.getByRole("checkbox", { name: "Half Day" }));

    expect(screen.queryByLabelText("End Date")).not.toBeInTheDocument();
  });

  it("submits isHalfDay:true with endDate forced equal to startDate", async () => {
    const onSubmit = vi.fn();
    render(<LeaveRequestModal open onCancel={vi.fn()} onSubmit={onSubmit} isSubmitting={false} />);

    await userEvent.click(screen.getByRole("checkbox", { name: "Half Day" }));
    await userEvent.type(screen.getByLabelText("Start Date"), "2026-08-10");
    await userEvent.keyboard("{Escape}");
    await userEvent.type(screen.getByLabelText("Reason"), "Doctor appointment");

    await userEvent.click(screen.getByRole("button", { name: "Submit Request" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        isHalfDay: true,
      })
    );
    const payload = onSubmit.mock.calls[0][0];
    expect(payload.startDate).toBe(payload.endDate);
  });

  it("submits isHalfDay:false when the checkbox is left unchecked", async () => {
    const onSubmit = vi.fn();
    render(<LeaveRequestModal open onCancel={vi.fn()} onSubmit={onSubmit} isSubmitting={false} />);

    await userEvent.type(screen.getByLabelText("Start Date"), "2026-08-10");
    await userEvent.keyboard("{Escape}");
    // One day: the default type is Paid, and Paid is one day at a time.
    await userEvent.type(screen.getByLabelText("End Date"), "2026-08-10");
    await userEvent.keyboard("{Escape}");
    await userEvent.type(screen.getByLabelText("Reason"), "Family event");

    await userEvent.click(screen.getByRole("button", { name: "Submit Request" }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ isHalfDay: false }));
  });

  it("blocks submission when Reason is left blank", async () => {
    const onSubmit = vi.fn();
    render(<LeaveRequestModal open onCancel={vi.fn()} onSubmit={onSubmit} isSubmitting={false} />);

    await userEvent.type(screen.getByLabelText("Start Date"), "2026-08-10");
    await userEvent.keyboard("{Escape}");
    await userEvent.type(screen.getByLabelText("End Date"), "2026-08-12");
    await userEvent.keyboard("{Escape}");

    await userEvent.click(screen.getByRole("button", { name: "Submit Request" }));

    expect(await screen.findByText("A reason is required")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

// Overnight 2026-12-03: after a request was sent, the next one opened with the
// previous dates and Half Day still filled in — an End Date from the old
// request could sit before the new Start Date, and the server's 400 only
// flashed by as a toast.
describe("LeaveRequestModal — a second request starts clean", () => {
  it("opens empty again after a request was submitted", async () => {
    const onSubmit = vi.fn();
    const props = { onCancel: vi.fn(), onSubmit, isSubmitting: false };
    const { rerender } = render(<LeaveRequestModal open {...props} />);

    await userEvent.click(screen.getByRole("checkbox", { name: "Half Day" }));
    await userEvent.type(screen.getByLabelText("Start Date"), "2026-08-10");
    await userEvent.keyboard("{Escape}");
    await userEvent.type(screen.getByLabelText("Reason"), "Doctor appointment");
    await userEvent.click(screen.getByRole("button", { name: "Submit Request" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);

    // The parent closes the modal on success, then the user opens it again.
    rerender(<LeaveRequestModal open={false} {...props} />);
    rerender(<LeaveRequestModal open {...props} />);

    expect(await screen.findByLabelText("End Date")).toHaveValue("");
    expect(screen.getByLabelText("Start Date")).toHaveValue("");
    expect(screen.getByRole("checkbox", { name: "Half Day" })).not.toBeChecked();
    expect(screen.getByLabelText("Reason")).toHaveValue("");
  });

  it("says so in place when the End Date is before the Start Date", async () => {
    const onSubmit = vi.fn();
    render(<LeaveRequestModal open onCancel={vi.fn()} onSubmit={onSubmit} isSubmitting={false} />);

    await userEvent.type(screen.getByLabelText("Start Date"), "2026-08-12");
    await userEvent.keyboard("{Escape}");
    await userEvent.type(screen.getByLabelText("End Date"), "2026-08-10");
    await userEvent.keyboard("{Escape}");
    await userEvent.type(screen.getByLabelText("Reason"), "Family event");
    await userEvent.click(screen.getByRole("button", { name: "Submit Request" }));

    expect(await screen.findByText("End date can't be before the start date")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
