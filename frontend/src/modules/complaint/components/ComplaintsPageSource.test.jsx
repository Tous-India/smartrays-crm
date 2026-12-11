import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "antd";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ComplaintsPage from "./ComplaintsPage";
import useSessionStore from "../../../store/sessionStore";
import * as complaintApi from "../api/complaintApi";

// Owner, 2026-12-11: complaint SOURCE in the list and as a filter (older
// complaints show "—"), and "New complaint" for Admin and the Service
// department only.

vi.mock("../api/complaintApi", () => ({
  listComplaints: vi.fn(),
  createComplaint: vi.fn(),
  searchComplaintCustomers: vi.fn(),
  getCustomerComplaintLink: vi.fn(),
}));

const ADMIN = { _id: "admin-1", name: "Vinay Gupta", role: "admin", permissions: {} };
const SERVICE = { _id: "s-1", name: "Sunil", role: "employee", department: "service", permissions: {} };
const SALES = { _id: "x-1", name: "Sonu", role: "employee", department: "sales", permissions: { complaints: { view_all: true } } };

const now = new Date().toISOString();
const ROWS = [
  { _id: "a", number: 1003, status: "open", contactName: "Meena", description: "Dusty panels", complaintSource: "customer_call", createdAt: now },
  { _id: "b", number: 1002, status: "open", contactName: "Ramesh", description: "Red light", complaintSource: "customer_filled", createdAt: now },
  { _id: "c", number: 1001, status: "open", contactName: "Anil", description: "Old one", complaintSource: null, createdAt: now },
];

function renderPage(user) {
  useSessionStore.setState({ user });
  return render(
    <App>
      <MemoryRouter initialEntries={["/complaints"]}>
        <Routes>
          <Route path="/complaints" element={<ComplaintsPage />} />
        </Routes>
      </MemoryRouter>
    </App>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  complaintApi.listComplaints.mockResolvedValue({ data: { data: ROWS } });
});

describe("Complaint source in the list", () => {
  it("shows each complaint's source, and — for an older one", async () => {
    renderPage(ADMIN);
    const rows = await screen.findAllByTestId("complaint-row");
    expect(within(rows[0]).getByTestId("complaint-source")).toHaveTextContent("Source: Customer call");
    expect(within(rows[1]).getByTestId("complaint-source")).toHaveTextContent("Source: Customer filled");
    expect(within(rows[2]).getByTestId("complaint-source")).toHaveTextContent("Source: —");
  });

  it("filters by source, including the older ones with none", async () => {
    renderPage(ADMIN);
    const user = userEvent.setup();
    await screen.findAllByTestId("complaint-row");

    await user.click(screen.getByRole("combobox", { name: "Filter by source" }));
    await user.click(await screen.findByTitle("Customer filled"));
    expect(screen.getAllByTestId("complaint-row").map((row) => row.dataset.number)).toEqual(["1002"]);

    await user.click(screen.getByRole("combobox", { name: "Filter by source" }));
    await user.click(await screen.findByTitle("No source (older)"));
    expect(screen.getAllByTestId("complaint-row").map((row) => row.dataset.number)).toEqual(["1001"]);
  });
});

describe("New complaint", () => {
  it("is offered to an admin and the Service department, not to others", async () => {
    const { unmount } = renderPage(ADMIN);
    expect(await screen.findByRole("button", { name: /New complaint/ })).toBeInTheDocument();
    unmount();

    const second = renderPage(SERVICE);
    expect(await screen.findByRole("button", { name: /New complaint/ })).toBeInTheDocument();
    second.unmount();

    renderPage(SALES);
    await screen.findAllByTestId("complaint-row");
    expect(screen.queryByRole("button", { name: /New complaint/ })).not.toBeInTheDocument();
  });

  it("needs a source and a problem, then sends them and reloads the list", async () => {
    complaintApi.createComplaint.mockResolvedValue({ data: { data: { _id: "n", number: 1004, complaintSource: "self_observed" } } });
    renderPage(SERVICE);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /New complaint/ }));

    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Add complaint" }));
    expect(await within(dialog).findByText("Please choose how the complaint came in")).toBeInTheDocument();
    expect(complaintApi.createComplaint).not.toHaveBeenCalled();

    await user.click(within(dialog).getByText("Self observed"));
    await user.type(within(dialog).getByLabelText("Company or household name"), "Sharma household");
    await user.type(within(dialog).getByLabelText("Problem"), "Inverter fan making noise");
    await user.click(within(dialog).getByRole("button", { name: "Add complaint" }));

    await waitFor(() => expect(complaintApi.createComplaint).toHaveBeenCalledTimes(1));
    expect(complaintApi.createComplaint.mock.calls[0][0]).toMatchObject({
      complaintSource: "self_observed",
      companyName: "Sharma household",
      description: "Inverter fan making noise",
    });
    await waitFor(() => expect(complaintApi.listComplaints).toHaveBeenCalledTimes(2));
  });
});
