import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import dayjs from "dayjs";
import DateTimePicker, { TimeOfDayPicker } from "./DateTimePicker";

/**
 * Client bug (14 Dec 2026): "the date-time picker has no visible confirm, so
 * saving uses the current date/time". Every date-and-time picker in the CRM
 * goes through this one: a visible OK, no "Now", and a picked value is
 * committed whether the person presses OK or clicks away.
 */
async function openPicker(input) {
  fireEvent.mouseDown(input);
  fireEvent.click(input);
  return waitFor(() => {
    const element = document.querySelector(".ant-picker-dropdown:not(.ant-picker-dropdown-hidden)");
    expect(element).not.toBeNull();
    return element;
  });
}

function pickDay(dropdown, day) {
  const cell = [...dropdown.querySelectorAll("td.ant-picker-cell-in-view")].find((item) => item.textContent.trim() === String(day));
  fireEvent.click(cell.querySelector(".ant-picker-cell-inner"));
  return cell.getAttribute("title");
}

function pickTime(column, label) {
  const cell = [...column.querySelectorAll(".ant-picker-time-panel-cell")].find((item) => item.textContent.trim().replace(/^0(?=\d)/, "") === label);
  fireEvent.click(cell.querySelector(".ant-picker-time-panel-cell-inner"));
}

function Controlled({ onChange }) {
  const [value, setValue] = useState(null);
  return (
    <DateTimePicker
      aria-label="When"
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

describe("DateTimePicker", () => {
  it("shows an OK and no Now", async () => {
    render(<DateTimePicker aria-label="When" />);
    const dropdown = await openPicker(screen.getByLabelText("When"));

    expect(within(dropdown).getByRole("button", { name: "OK" })).toBeTruthy();
    expect(within(dropdown).queryByText("Now")).toBeNull();
  });

  it("OK commits exactly the picked day and time, once, and the field shows it", async () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    const input = screen.getByLabelText("When");
    const dropdown = await openPicker(input);

    const day = pickDay(dropdown, 20);
    const columns = dropdown.querySelectorAll(".ant-picker-time-panel-column");
    pickTime(columns[0], "9");
    pickTime(columns[1], "45");
    pickTime(columns[2], "AM");
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.click(within(dropdown).getByRole("button", { name: "OK" }));

    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    const expected = dayjs(`${day}T09:45:00`);
    expect(onChange.mock.calls[0][0].toISOString()).toBe(expected.toISOString());
    expect(input.value).toBe(expected.format("DD MMM YYYY, h:mm A"));
  });

  it("keeps the picked value when the person clicks away without OK", async () => {
    const onChange = vi.fn();
    render(
      <>
        <Controlled onChange={onChange} />
        <input aria-label="Next box" />
      </>
    );
    const input = screen.getByLabelText("When");
    const dropdown = await openPicker(input);
    const day = pickDay(dropdown, 12);

    fireEvent.mouseDown(document.body);
    fireEvent.blur(input);
    fireEvent.click(screen.getByLabelText("Next box"));

    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    expect(onChange.mock.calls[0][0].format("YYYY-MM-DD")).toBe(day);
    expect(input.value).toContain(dayjs(day).format("DD MMM YYYY"));
  });

  it("a caller that controls `open` is told to close when OK is pressed", async () => {
    const onOpenChange = vi.fn();
    render(<DateTimePicker aria-label="When" open onOpenChange={onOpenChange} />);
    const dropdown = await waitFor(() => {
      const element = document.querySelector(".ant-picker-dropdown");
      expect(element).not.toBeNull();
      return element;
    });

    fireEvent.click(within(dropdown).getByRole("button", { name: "OK" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("the OK click does not reach the picker's parents (a clickable table row)", async () => {
    const onRowClick = vi.fn();
    render(
      <div onClick={onRowClick}>
        <DateTimePicker aria-label="When" />
      </div>
    );
    const dropdown = await openPicker(screen.getByLabelText("When"));
    onRowClick.mockClear();

    fireEvent.click(within(dropdown).getByRole("button", { name: "OK" }));
    expect(onRowClick).not.toHaveBeenCalled();
  });
});

describe("TimeOfDayPicker", () => {
  it("shows an OK and commits the picked time", async () => {
    const onChange = vi.fn();
    render(<TimeOfDayPicker aria-label="From" format="HH:mm" minuteStep={15} onChange={onChange} />);
    const input = screen.getByLabelText("From");
    const dropdown = await openPicker(input);

    expect(within(dropdown).queryByText("Now")).toBeNull();
    const columns = dropdown.querySelectorAll(".ant-picker-time-panel-column");
    pickTime(columns[0], "14");
    pickTime(columns[1], "15");
    fireEvent.click(within(dropdown).getByRole("button", { name: "OK" }));

    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    expect(onChange.mock.calls[0][0].format("HH:mm")).toBe("14:15");
  });
});
