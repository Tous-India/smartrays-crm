import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import dayjs from "dayjs";
import LogCallModal from "./LogCallModal";

/**
 * Owner walk-through (11 Dec 2026): the call is almost always logged right
 * after it happened, but "Date & Time" opened empty and pressing OK only said
 * "Call date/time is required". It now starts at the current time.
 */
describe("LogCallModal", () => {
  it("starts with the current date and time filled in", async () => {
    render(<LogCallModal open onCancel={() => {}} onSubmit={() => {}} />);

    const input = await screen.findByLabelText("Date & Time");
    await waitFor(() => expect(input.value).toBe(dayjs().format("DD MMM YYYY, h:mm A")));
  });

  it("saves straight away with only an outcome picked", async () => {
    const onSubmit = vi.fn();
    render(<LogCallModal open onCancel={() => {}} onSubmit={onSubmit} />);

    fireEvent.mouseDown(screen.getByLabelText("Outcome"));
    fireEvent.click(await screen.findByTitle("Connected"));
    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const sent = onSubmit.mock.calls[0][0];
    expect(sent.outcome).toBe("connected");
    expect(Math.abs(dayjs(sent.calledAt).diff(dayjs(), "minute"))).toBeLessThan(2);
  });
});
