import { cleanup, fireEvent, render, waitFor } from "@testing-library/react-native";
import HomeKpis from "./HomeKpis";
import { complaintCounts, kpiKeysFor, newLeadsCounts, staffCounts, weekStartIndia } from "../homeKpis.utils";
import { permissionsFor } from "../../../hooks/useMyPermissions";
import { getMoneySummary } from "../../money/api/moneyApi";
import { listLeads } from "../../sales/api/salesApi";
import { listComplaints } from "../../complaints/api/complaintApi";

jest.mock("../../money/api/moneyApi", () => ({ getMoneySummary: jest.fn() }));
jest.mock("../../sales/api/salesApi", () => ({ listLeads: jest.fn() }));
jest.mock("../../complaints/api/complaintApi", () => ({ listComplaints: jest.fn() }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn() }));

/**
 * Home's KPI tiles (2026-12-11, redesign B1): the web dashboard's numbers,
 * gated by the same permissions, each opening its screen.
 */
const ok = (data) => Promise.resolve({ data: { data } });
const ADMIN = permissionsFor({ role: "admin" });

beforeEach(() => {
  jest.clearAllMocks();
});

afterEach(async () => {
  await cleanup();
});

describe("the numbers", () => {
  test("the week starts Monday 00:00 India time", () => {
    // Thursday 10 Dec 2026, 09:00 India = 03:30 UTC; that week began Monday 7 Dec.
    expect(weekStartIndia(new Date("2026-12-10T03:30:00Z")).toISOString()).toBe("2026-12-06T18:30:00.000Z");
    // Sunday 23:00 India still belongs to the week that began the Monday before.
    expect(weekStartIndia(new Date("2026-12-13T17:30:00Z")).toISOString()).toBe("2026-12-06T18:30:00.000Z");
  });

  test("new leads this week, against the same stretch of last week", () => {
    const now = new Date("2026-12-10T03:30:00Z");
    const leads = [
      { createdAt: "2026-12-07T05:00:00Z" }, // this Monday
      { createdAt: "2026-12-10T01:00:00Z" }, // today
      { createdAt: "2026-12-01T05:00:00Z" }, // last Tuesday — within last week's stretch
      { createdAt: "2026-12-04T05:00:00Z" }, // last Friday — after that stretch
      { createdAt: "not a date" },
    ];
    expect(newLeadsCounts(leads, now)).toEqual({ thisWeek: 2, lastWeek: 1 });
  });

  test("open complaints, overdue and not assigned; staff on a shift and needing attention", () => {
    const today = new Date("2026-12-10T06:00:00Z");
    expect(
      complaintCounts(
        [{ status: "open" }, { status: "assigned", visitDate: "2026-12-01" }, { status: "working", visitDate: "2026-12-20" }, { status: "resolved" }],
        today
      )
    ).toEqual({ open: 3, unassigned: 1, overdue: 1 });
    expect(staffCounts([{ status: "moving" }, { status: "location_off" }, { status: "not_checked_in" }])).toEqual({ checkedIn: 2, attention: 1, total: 3 });
  });

  test("which tiles a person sees follows the web's gates", () => {
    expect(kpiKeysFor(ADMIN)).toEqual(["money", "leads", "complaints", "staff"]);
    expect(kpiKeysFor({ leads: { view: true } })).toEqual(["leads"]);
    // Money needs both grants, as the server's summary does.
    expect(kpiKeysFor({ payments: { view: true } })).toEqual([]);
    expect(kpiKeysFor({ payments: { view: true }, expenses: { view_all: true } })).toEqual(["money"]);
    expect(kpiKeysFor(null)).toEqual([]);
  });
});

describe("the tiles", () => {
  test("admin: money in / out, new leads, open complaints, staff checked in — each opens its screen", async () => {
    getMoneySummary.mockReturnValue(ok({ totals: { moneyIn: 125000, moneyOut: 40000, net: 85000 } }));
    listLeads.mockReturnValue(ok([{ createdAt: new Date().toISOString() }]));
    listComplaints.mockReturnValue(ok([{ status: "open" }, { status: "resolved" }]));
    const targets = { money: jest.fn(), leads: jest.fn(), complaints: jest.fn(), staff: jest.fn() };
    const live = { data: { people: [{ status: "moving" }, { status: "disconnected" }, { status: "checked_out" }] }, isLoading: false, error: null };

    const screen = await render(<HomeKpis permissions={ADMIN} targets={targets} live={live} />);

    await waitFor(() => expect(screen.getByTestId("kpi-money-in-value").props.children).toBe("₹1,25,000"));
    expect(screen.getByTestId("kpi-money-out-value").props.children).toBe("₹40,000");
    expect(screen.getByTestId("kpi-new-leads-value").props.children).toBe("1");
    expect(screen.getByTestId("kpi-open-complaints-value").props.children).toBe("1");
    expect(screen.getByText("1 not assigned")).toBeTruthy();
    expect(screen.getByTestId("kpi-staff-checked-in-value").props.children).toBe("2 / 3");
    expect(screen.getByText("1 need attention")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("kpi-money-in"));
    await fireEvent.press(screen.getByTestId("kpi-new-leads"));
    await fireEvent.press(screen.getByTestId("kpi-open-complaints"));
    await fireEvent.press(screen.getByTestId("kpi-staff-checked-in"));
    expect(targets.money).toHaveBeenCalled();
    expect(targets.leads).toHaveBeenCalled();
    expect(targets.complaints).toHaveBeenCalled();
    expect(targets.staff).toHaveBeenCalled();
  });

  test("a sales associate sees only new leads; nothing is fetched for the tiles they cannot see", async () => {
    listLeads.mockReturnValue(ok([]));
    const screen = await render(<HomeKpis permissions={{ leads: { view: true } }} />);

    await waitFor(() => expect(screen.getByTestId("kpi-new-leads-value").props.children).toBe("0"));
    expect(screen.queryByTestId("kpi-money-in")).toBeNull();
    expect(screen.queryByTestId("kpi-staff-checked-in")).toBeNull();
    expect(getMoneySummary).not.toHaveBeenCalled();
    expect(listComplaints).not.toHaveBeenCalled();
  });

  test("a failed read says so instead of showing a wrong 0; no grants → no tiles at all", async () => {
    listLeads.mockReturnValue(Promise.reject(new Error("offline")));
    const screen = await render(<HomeKpis permissions={{ leads: { view: true } }} />);
    await waitFor(() => expect(screen.getByTestId("kpi-new-leads-error")).toBeTruthy());
    await screen.rerender(<HomeKpis permissions={{}} />);
    expect(screen.queryByTestId("home-kpis")).toBeNull();
  });
});
