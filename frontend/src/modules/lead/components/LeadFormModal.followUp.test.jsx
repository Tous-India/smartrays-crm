import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import LeadFormModal from "./LeadFormModal";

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
});
