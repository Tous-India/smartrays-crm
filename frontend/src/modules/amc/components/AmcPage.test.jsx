import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "antd";
import { MemoryRouter } from "react-router-dom";
import AmcPage from "./AmcPage";
import useSessionStore from "../../../store/sessionStore";
import * as amcApi from "../api/amcApi";

// Owner, 2026-12-11 — the AMC tab: every AMC with start/end, amount,
// services (visits per year each, 2026-12-15) and staff; the admin's
// auto-scheduling switch (OFF by default).

vi.mock("../api/amcApi", () => ({
  listAmc: vi.fn(),
  createAmc: vi.fn(),
  updateAmc: vi.fn(),
  renewAmc: vi.fn(),
  getAmcVisits: vi.fn(),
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
    servicesIncluded: [
      { type: "panel_cleaning", label: "Panel cleaning", visitsPerYear: 4, staffId: null, staffName: null, note: "" },
      { type: "inverter_check", label: "Inverter check", visitsPerYear: 2, staffId: "u-2", staffName: "Cleaner Bablu", note: "" },
      { type: "breakdown_support", label: "Breakdown support", visitsPerYear: 0, staffId: null, staffName: null, note: "" },
    ],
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
    // How the server reads an AMC saved before services included.
    servicesIncluded: [{ type: "panel_cleaning", label: "Panel cleaning", visitsPerYear: null, staffId: null, staffName: null, note: "" }],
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
  it("lists active AMCs with dates, amount, services and staff", async () => {
    renderPage(ADMIN);

    const row = (await screen.findByText("Gupta Industries")).closest("tr");
    expect(within(row).getByText("10 Jan 2027")).toBeInTheDocument();
    expect(within(row).getByText("10 Jan 2028")).toBeInTheDocument();
    expect(within(row).getByText("Ends soon")).toBeInTheDocument();
    expect(row.textContent).toContain("Panel cleaning (4)");
    expect(row.textContent).toContain("Inverter check (2)");
    expect(row.textContent).toContain("Breakdown support (on call)");
    expect(within(row).getByText("Cleaner Amit, Cleaner Bablu")).toBeInTheDocument();
    expect(row.textContent).toMatch(/15,000/);

    const old = screen.getByText("Old Ltd").closest("tr");
    expect(within(old).getAllByText("—")).toHaveLength(2); // amount, staff
    expect(within(old).getByText("Panel cleaning")).toBeInTheDocument();

    expect(amcApi.listAmc).toHaveBeenCalledWith({ status: "active" });
  });

  it("shows the admin the auto-scheduling switch, off by default, and saves a change", async () => {
    amcApi.saveAmcSettings.mockResolvedValue({ data: { data: { autoScheduleCleaning: true } } });
    renderPage(ADMIN);
    const user = userEvent.setup();

    const toggle = await screen.findByRole("switch", { name: "Schedule AMC visits automatically" });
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

  it("edits the visits per year and the services, and sends only the form's fields", async () => {
    amcApi.updateAmc.mockResolvedValue({ data: { data: RECORDS[0] } });
    renderPage(ADMIN);
    const user = userEvent.setup();

    const row = (await screen.findByText("Gupta Industries")).closest("tr");
    await user.click(within(row).getByRole("button", { name: /Edit/ }));
    const dialog = await screen.findByRole("dialog");
    const count = within(dialog).getByLabelText("Panel cleaning: visits per year");
    await user.clear(count);
    await user.type(count, "6");
    await user.click(within(dialog).getByRole("checkbox", { name: "Breakdown support" }));
    await user.click(within(dialog).getByRole("checkbox", { name: "Generation report" }));
    expect(within(dialog).getByLabelText("Generation report: visits per year")).toHaveValue("12");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(amcApi.updateAmc).toHaveBeenCalledTimes(1));
    const [id, payload] = amcApi.updateAmc.mock.calls[0];
    expect(id).toBe("amc-1");
    expect(payload).toEqual({
      startDate: "2027-01-10",
      renewalDate: "2028-01-10",
      amount: 15000,
      cleaningStaffIds: ["u-1", "u-2"],
      servicesIncluded: [
        { type: "panel_cleaning", visitsPerYear: 6, staffId: null, note: "" },
        { type: "inverter_check", visitsPerYear: 2, staffId: "u-2", note: "" },
        { type: "generation_report", visitsPerYear: 12, staffId: null, note: "" },
      ],
    });
  });

  it("asks for at least one service, and for what an Other service is", async () => {
    renderPage(ADMIN);
    const user = userEvent.setup();
    const row = (await screen.findByText("Old Ltd")).closest("tr");
    await user.click(within(row).getByRole("button", { name: /Edit/ }));
    const dialog = await screen.findByRole("dialog");

    await user.click(within(dialog).getByRole("checkbox", { name: "Panel cleaning" }));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await within(dialog).findByText("Please choose at least one service")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("checkbox", { name: "Other" }));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await within(dialog).findByText("Please say what this service is")).toBeInTheDocument();
    expect(amcApi.updateAmc).not.toHaveBeenCalled();
  });

  it("opens an AMC with its visits grouped by service, past and upcoming", async () => {
    const day = (count) => new Date(Date.now() + count * 86400000).toISOString();
    amcApi.getAmcVisits.mockResolvedValue({
      data: {
        data: {
          amcId: "amc-1",
          autoSchedule: false,
          services: [
            {
              type: "panel_cleaning",
              label: "Panel cleaning",
              included: true,
              visitsPerYear: 4,
              visits: [
                { serviceId: "s-1", date: day(-90), staff: [{ _id: "u-1", name: "Cleaner Amit" }], status: "completed" },
                { serviceId: "s-2", date: day(-2), staff: [{ _id: "u-1", name: "Cleaner Amit" }], status: "overdue" },
                { serviceId: null, date: day(88), staff: [{ _id: "u-1", name: "Cleaner Amit" }], status: "planned" },
              ],
            },
            { type: "breakdown_support", label: "Breakdown support", included: true, visitsPerYear: 0, visits: [] },
          ],
        },
      },
    });
    renderPage(VIEWER);
    const row = (await screen.findByText("Gupta Industries")).closest("tr");
    await userEvent.setup().click(within(row).getByRole("button", { name: /View/ }));

    const cleaning = await screen.findByRole("region", { name: "Panel cleaning" });
    expect(amcApi.getAmcVisits).toHaveBeenCalledWith("amc-1");
    for (const text of ["4 visits a year", "Past", "Upcoming", "Done", "Overdue", "Planned"]) {
      expect(within(cleaning).getByText(text)).toBeInTheDocument();
    }
    const breakdown = screen.getByRole("region", { name: "Breakdown support" });
    expect(within(breakdown).getByText("On call")).toBeInTheDocument();
    expect(within(breakdown).getByText("No visits yet")).toBeInTheDocument();
    expect(screen.getByText(/Automatic visits are off/)).toBeInTheDocument();
  });
});
