import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "antd";
import { MemoryRouter } from "react-router-dom";
import AmcPage from "./AmcPage";
import useSessionStore from "../../../store/sessionStore";
import * as amcApi from "../api/amcApi";

// Owner, 2026-12-11 — the AMC tab: every AMC with start/end, amount,
// cleanings per year and cleaning staff; the admin's auto-scheduling switch
// (OFF by default).

vi.mock("../api/amcApi", () => ({
  listAmc: vi.fn(),
  createAmc: vi.fn(),
  updateAmc: vi.fn(),
  renewAmc: vi.fn(),
  listCleaningStaff: vi.fn(),
  getAmcSettings: vi.fn(),
  saveAmcSettings: vi.fn(),
}));

vi.mock("../../customer/api/customerApi", () => ({
  listCustomers: vi.fn(async () => ({ data: { data: [{ _id: "cust-2", companyName: "Sharma Farms" }] } })),
}));

const ADMIN = { _id: "admin-1", name: "Vinay", role: "admin", permissions: {} };
const VIEWER = { _id: "m-1", name: "Priya", role: "manager", permissions: { amc: { view: true } } };

const RECORDS = [
  {
    _id: "amc-1",
    customerId: "cust-1",
    customerName: "Gupta Industries",
    amount: 15000,
    startDate: "2027-01-10T00:00:00.000Z",
    renewalDate: "2028-01-10T00:00:00.000Z",
    status: "active",
    isExpiringSoon: true,
    cleaningsPerYear: 4,
    cleaningStaffIds: ["u-1", "u-2"],
    cleaningStaff: [
      { _id: "u-1", name: "Cleaner Amit" },
      { _id: "u-2", name: "Cleaner Bablu" },
    ],
  },
  {
    _id: "amc-2",
    customerId: "cust-3",
    customerName: "Old Ltd",
    amount: null,
    startDate: "2026-01-01T00:00:00.000Z",
    renewalDate: "2027-01-01T00:00:00.000Z",
    status: "active",
    isExpiringSoon: false,
    cleaningsPerYear: null,
    cleaningStaffIds: [],
    cleaningStaff: [],
  },
];

function renderPage(user) {
  useSessionStore.setState({ user });
  return render(
    <App>
      <MemoryRouter>
        <AmcPage />
      </MemoryRouter>
    </App>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  amcApi.listAmc.mockResolvedValue({ data: { data: RECORDS } });
  amcApi.getAmcSettings.mockResolvedValue({ data: { data: { autoScheduleCleaning: false } } });
  amcApi.listCleaningStaff.mockResolvedValue({
    data: { data: [{ _id: "u-1", name: "Cleaner Amit" }, { _id: "u-2", name: "Cleaner Bablu" }] },
  });
});

describe("AMC page", () => {
  it("lists active AMCs with dates, amount, cleanings per year and cleaning staff", async () => {
    renderPage(ADMIN);

    const row = (await screen.findByText("Gupta Industries")).closest("tr");
    expect(within(row).getByText("10 Jan 2027")).toBeInTheDocument();
    expect(within(row).getByText("10 Jan 2028")).toBeInTheDocument();
    expect(within(row).getByText("Ends soon")).toBeInTheDocument();
    expect(within(row).getByText("4")).toBeInTheDocument();
    expect(within(row).getByText("Cleaner Amit, Cleaner Bablu")).toBeInTheDocument();
    expect(row.textContent).toMatch(/15,000/);

    const old = screen.getByText("Old Ltd").closest("tr");
    expect(within(old).getAllByText("—").length).toBeGreaterThanOrEqual(3);

    expect(amcApi.listAmc).toHaveBeenCalledWith({ status: "active" });
  });

  it("shows the admin the auto-scheduling switch, off by default, and saves a change", async () => {
    amcApi.saveAmcSettings.mockResolvedValue({ data: { data: { autoScheduleCleaning: true } } });
    renderPage(ADMIN);
    const user = userEvent.setup();

    const toggle = await screen.findByRole("switch", { name: "Schedule cleaning visits automatically" });
    await waitFor(() => expect(toggle).toHaveAttribute("aria-checked", "false"));
    await user.click(toggle);
    await waitFor(() => expect(amcApi.saveAmcSettings).toHaveBeenCalledWith({ autoScheduleCleaning: true }));
    await waitFor(() => expect(toggle).toHaveAttribute("aria-checked", "true"));
  });

  it("hides the switch and the edit buttons from someone who can only view", async () => {
    renderPage(VIEWER);
    await screen.findByText("Gupta Industries");
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Add AMC/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Edit/ })).not.toBeInTheDocument();
    expect(amcApi.getAmcSettings).not.toHaveBeenCalled();
  });

  it("edits the cleanings per year and sends only the form's fields", async () => {
    amcApi.updateAmc.mockResolvedValue({ data: { data: RECORDS[0] } });
    renderPage(ADMIN);
    const user = userEvent.setup();

    const row = (await screen.findByText("Gupta Industries")).closest("tr");
    await user.click(within(row).getByRole("button", { name: /Edit/ }));
    const dialog = await screen.findByRole("dialog");
    const count = within(dialog).getByLabelText("Cleanings per year");
    await user.clear(count);
    await user.type(count, "6");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(amcApi.updateAmc).toHaveBeenCalledTimes(1));
    const [id, payload] = amcApi.updateAmc.mock.calls[0];
    expect(id).toBe("amc-1");
    expect(payload).toEqual({
      startDate: "2027-01-10",
      renewalDate: "2028-01-10",
      amount: 15000,
      cleaningsPerYear: 6,
      cleaningStaffIds: ["u-1", "u-2"],
    });
  });
});
