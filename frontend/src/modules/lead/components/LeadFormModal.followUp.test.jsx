import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import LeadFormModal from "./LeadFormModal";

dayjs.extend(customParseFormat);

vi.mock("../api/leadApi", () => ({
  getLeadSources: vi.fn().mockResolvedValue({ data: { data: [] } }),
}));

vi.mock("../../../services/userDirectoryApi", () => ({
  fetchUserDropdown: vi.fn().mockResolvedValue({ data: { data: [] } }),
}));

/**
 * Owner walk-through (11 Dec 2026): picking a follow-up day and time, then
 * clicking the next box (without the picker's small "OK") emptied the field,
 * so the lead saved with no follow-up and nothing said why.
 */
describe("LeadFormModal follow-up date", () => {
  it("keeps the picked day when the owner clicks away without pressing OK", async () => {
    render(<LeadFormModal open mode="create" onCancel={() => {}} onSubmit={() => {}} />);

    const input = await screen.findByLabelText("Follow-up Date");
    fireEvent.mouseDown(input);
    fireEvent.click(input);

    const day = await waitFor(() => {
      const cell = document.querySelector(".ant-picker-dropdown td.ant-picker-cell-in-view");
      expect(cell).not.toBeNull();
      return cell;
    });
    fireEvent.click(day.querySelector(".ant-picker-cell-inner"));

    await waitFor(() => expect(input.value).not.toBe(""));

    // Click away, as a person does when moving to the next box.
    fireEvent.mouseDown(document.body);
    fireEvent.blur(input);
    fireEvent.click(screen.getByLabelText("Follow-up Note"));

    await waitFor(() => expect(input.value).not.toBe(""));
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(input.value).not.toBe("");
  });

  /**
   * Client bug (14 Dec 2026): "the follow-up date-time picker has no visible
   * confirm, so saving uses the current date/time". The only button left in
   * the picker was "Now", which replaced the picked day and time with now.
   * The picker must show an OK, no "Now", and save exactly what was picked.
   */
  it("shows an OK (and no Now), and saves exactly the picked day and time", async () => {
    const onSubmit = vi.fn();
    render(<LeadFormModal open mode="create" onCancel={() => {}} onSubmit={onSubmit} />);

    fireEvent.change(await screen.findByLabelText("Name"), { target: { value: "Asha Devi" } });

    const input = screen.getByLabelText("Follow-up Date");
    fireEvent.mouseDown(input);
    fireEvent.click(input);

    const dropdown = await waitFor(() => {
      const element = document.querySelector(".ant-picker-dropdown");
      expect(element).not.toBeNull();
      return element;
    });

    expect(within(dropdown).getByRole("button", { name: "OK" })).toBeTruthy();
    expect(within(dropdown).queryByText("Now")).toBeNull();

    // Day: the 20th of the month on show.
    const dayCell = [...dropdown.querySelectorAll("td.ant-picker-cell-in-view")].find((cell) => cell.textContent.trim() === "20");
    fireEvent.click(dayCell.querySelector(".ant-picker-cell-inner"));

    // Time: 3 : 30 PM.
    const columns = dropdown.querySelectorAll(".ant-picker-time-panel-column");
    const pick = (column, label) => {
      const cell = [...column.querySelectorAll(".ant-picker-time-panel-cell")].find((item) => item.textContent.trim().replace(/^0/, "") === label);
      fireEvent.click(cell.querySelector(".ant-picker-time-panel-cell-inner"));
    };
    pick(columns[0], "3");
    pick(columns[1], "30");
    pick(columns[2], "PM");

    fireEvent.click(within(dropdown).getByRole("button", { name: "OK" }));

    const expected = dayjs(`${dayCell.getAttribute("title")} 15:30`, "YYYY-MM-DD HH:mm");
    await waitFor(() => expect(input.value).toBe(expected.format("DD MMM YYYY, h:mm A")));

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.mouseDown(screen.getByLabelText("Client Type"));
    fireEvent.click(await screen.findByTitle("Residential"));
    fireEvent.click(screen.getByRole("button", { name: "Add Lead" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].followUpDate).toBe(expected.toISOString());
  });
});
