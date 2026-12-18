import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { fetchMyAssignedWork } from "../modules/user/api/selfApi";
import useSessionStore from "../store/sessionStore";
import { resetAssignedWork } from "./useAssignedWork";
import VisitsPage from "../modules/visit/components/VisitsPage";
import NotificationsOffTag from "../modules/user/components/NotificationsOffTag";
import * as visitApi from "../modules/visit/api/visitApi";

/**
 * 18 Dec 2026 — the accountant was given a site visit and could not see it:
 * his role has no services permission. Whoever is given work can open it.
 */
vi.mock("../modules/user/api/selfApi", () => ({ fetchMyAssignedWork: vi.fn() }));
vi.mock("antd", async (importOriginal) => {
  const actual = await importOriginal();
  const mockMessage = { success: vi.fn(), error: vi.fn(), warning: vi.fn() };
  actual.App.useApp = () => ({ message: mockMessage });
  return { ...actual, message: mockMessage };
});
vi.mock("../modules/visit/components/VisitMap", () => ({ default: () => null }));
vi.mock("../modules/visit/api/visitApi", () => ({
  listVisits: vi.fn(),
  getVisit: vi.fn(),
  createVisit: vi.fn(),
  listVisitAssignees: vi.fn(),
  listVisitCustomers: vi.fn(),
  listVisitLeads: vi.fn(async () => ({ data: { data: [] } })),
}));
vi.mock("../modules/location/api/locationApi", () => ({ fetchLocationHistory: vi.fn(async () => ({ data: { data: { pings: [] } } })) }));

const ACCOUNTANT = { _id: "acc-1", name: "Himanshu", role: "accountant", permissions: { payments: { view: true }, projects: { view: true } } };
const VISIT = { _id: "v1", status: "assigned", purpose: "Collect cheque", dueDate: new Date().toISOString(), customer: { companyName: "Sharma Residence" }, assignee: { _id: "acc-1", name: "Himanshu" }, arrival: null, completion: null, photos: [] };

function counts(values) {
  fetchMyAssignedWork.mockResolvedValue({ data: { data: { services: 0, visits: 0, complaints: 0, projects: 0, amc: 0, ...values } } });
}
function renderVisits() {
  return render(
    <MemoryRouter initialEntries={["/visits"]}>
      <Routes>
        <Route path="/visits" element={<VisitsPage />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  resetAssignedWork();
  useSessionStore.setState({ user: ACCOUNTANT });
  visitApi.listVisits.mockResolvedValue({ data: { data: [VISIT] } });
});

describe("site visits for someone without services permission", () => {
  it("opens when a visit is assigned to him, and lists it", async () => {
    counts({ visits: 1 });
    renderVisits();
    expect(await screen.findByText("Collect cheque", { exact: false })).toBeInTheDocument();
    expect(screen.queryByText("No access")).not.toBeInTheDocument();
  });

  it("still says No access when nothing is assigned to him", async () => {
    counts({});
    renderVisits();
    expect(await screen.findByText("No access")).toBeInTheDocument();
    await waitFor(() => expect(visitApi.listVisits).not.toHaveBeenCalled());
  });
});

describe("App notifications off", () => {
  it("shows for an active person the server marked off", () => {
    render(<NotificationsOffTag user={{ isActive: true, appNotificationsOff: true }} />);
    expect(screen.getByText("App notifications off")).toBeInTheDocument();
  });

  it("is hidden when on, unknown, or the account is inactive", () => {
    const { container } = render(
      <>
        <NotificationsOffTag user={{ isActive: true, appNotificationsOff: false }} />
        <NotificationsOffTag user={{ isActive: true }} />
        <NotificationsOffTag user={{ isActive: false, appNotificationsOff: true }} />
      </>
    );
    expect(container).toBeEmptyDOMElement();
  });
});
