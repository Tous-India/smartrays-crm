import { Linking } from "react-native";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react-native";
import AmcListScreen from "./screens/AmcListScreen";
import AmcDetailScreen from "./screens/AmcDetailScreen";
import { amcStateKey, cleaningVisitsFor, visitGroupsFor, customerAmcState, sortForAttention } from "./amc.utils";
import { getAmcSettings, listAmc, renewAmc } from "./api/amcApi";
import { listServices } from "../services/api/serviceApi";
import { clearPermissionsCache } from "../../hooks/useMyPermissions";
import apiClient from "../../api/apiClient";
import { hideFeedback, useFeedbackStore } from "../../feedback/feedback";

jest.mock("./api/amcApi", () => ({ listAmc: jest.fn(), renewAmc: jest.fn(), getAmcSettings: jest.fn() }));
jest.mock("../services/api/serviceApi", () => ({ listServices: jest.fn() }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn() }));

// The first render of a screen compiles its imports; on a busy machine that can pass 5 s.
jest.setTimeout(30000);

/**
 * AMC on the phone (2026-12-11, app B3): the contracts that need attention
 * first, one contract with its cleaning visits, and "Renew for one more
 * year" for amc.edit — the server's own defaults, after asking.
 */
const ok = (data) => Promise.resolve({ data: { data } });
const DAY = 86400000;
const inDays = (days) => new Date(Date.now() + days * DAY).toISOString();
const navigation = { goBack: jest.fn(), navigate: jest.fn(), replace: jest.fn() };

const ACTIVE = { _id: "a-active", customerId: "k1", customerName: "Sharma Residence", status: "active", startDate: inDays(-100), renewalDate: inDays(200), isExpiringSoon: false, amount: 6000, cleaningsPerYear: 4, cleaningStaff: [{ _id: "u1", name: "Suresh" }] };
const SOON = { _id: "a-soon", customerId: "k2", customerName: "Joshi Traders", status: "active", startDate: inDays(-340), renewalDate: inDays(20), isExpiringSoon: true, amount: 9000 };
const OVERDUE = { _id: "a-late", customerId: "k3", customerName: "Verma Villa", status: "active", startDate: inDays(-400), renewalDate: inDays(-5), isExpiringSoon: false };
const ENDED = { _id: "a-ended", customerId: "k4", customerName: "Old Farm", status: "expired", startDate: inDays(-800), renewalDate: inDays(-400), isExpiringSoon: false };

function signedInAs(role, permissions = {}) {
  clearPermissionsCache();
  apiClient.defaults.adapter = async (config) => ({ status: 200, statusText: "200", headers: {}, config, data: { data: { role, permissions } } });
}

beforeEach(() => {
  jest.clearAllMocks();
  hideFeedback();
  jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  listAmc.mockReturnValue(ok([ACTIVE, ENDED, SOON, OVERDUE]));
  getAmcSettings.mockReturnValue(ok({ autoScheduleCleaning: true }));
  listServices.mockReturnValue(ok([]));
});

afterEach(async () => {
  await cleanup();
  hideFeedback();
});

test("overdue first, then ending soon, then active, then ended", () => {
  expect(sortForAttention([ACTIVE, ENDED, SOON, OVERDUE]).map((record) => record._id)).toEqual(["a-late", "a-soon", "a-active", "a-ended"]);
  expect([ACTIVE, SOON, OVERDUE, ENDED].map((record) => amcStateKey(record))).toEqual(["active", "soon", "overdue", "ended"]);
  expect(customerAmcState([ENDED, ACTIVE]).key).toBe("active");
  expect(customerAmcState([ENDED]).label).toBe("AMC ended");
  expect(customerAmcState([])).toBeNull();
});

test("cleaning visits are the services titled for that customer, soonest first", () => {
  const services = [
    { _id: "s2", title: "Panel cleaning (AMC) — Sharma Residence", dueDate: inDays(30) },
    { _id: "s1", title: "Panel cleaning (AMC) — Sharma Residence", dueDate: inDays(-60) },
    { _id: "s3", title: "Panel cleaning (AMC) — Joshi Traders", dueDate: inDays(5) },
    { _id: "s4", title: "Fix inverter", dueDate: inDays(1) },
  ];
  expect(cleaningVisitsFor(services, "Sharma Residence").map((service) => service._id)).toEqual(["s1", "s2"]);
  expect(cleaningVisitsFor(services, null)).toEqual([]);
});

test("visits are grouped by service: linked ones by contract, older cleanings by title", () => {
  const record = { _id: "a1", customerName: "Sharma Residence", servicesIncluded: [{ type: "inverter_check", visitsPerYear: 2 }, { type: "other", visitsPerYear: 1, note: "Battery top-up" }] };
  const services = [
    { _id: "i2", amcId: "a1", serviceType: "inverter_check", dueDate: inDays(90) },
    { _id: "i1", amcId: "a1", serviceType: "inverter_check", dueDate: inDays(-90) },
    { _id: "o1", amcId: "a1", serviceType: "other", dueDate: inDays(3) },
    { _id: "x1", amcId: "a2", serviceType: "panel_cleaning", title: "Panel cleaning (AMC) — Sharma Residence", dueDate: inDays(4) },
    { _id: "c1", title: "Panel cleaning (AMC) — Sharma Residence", dueDate: inDays(-200) },
  ];
  expect(visitGroupsFor(services, record).map((group) => [group.label, group.visits.map((visit) => visit._id)])).toEqual([
    ["Inverter check", ["i1", "i2"]],
    ["Battery top-up", ["o1"]],
    ["Panel cleaning", ["c1"]],
  ]);
});

test("list: the ones needing attention on top; filters and a tap open the contract", async () => {
  signedInAs("manager", { amc: { view: true, edit: true } });
  const screen = await render(<AmcListScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByTestId("amc-row-a-late")).toBeTruthy());
  const shown = () => screen.getAllByTestId(/^amc-row-/).map((row) => row.props.testID);
  expect(shown()).toEqual(["amc-row-a-late", "amc-row-a-soon", "amc-row-a-active"]);
  expect(screen.getByText("2 need attention")).toBeTruthy();
  expect(screen.getByTestId("amc-state-a-late")).toBeTruthy();
  expect(screen.getByText("Renewal overdue")).toBeTruthy();
  expect(screen.getByText("Ends soon")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("amc-filter-attention"));
  expect(shown()).toEqual(["amc-row-a-late", "amc-row-a-soon"]);
  await fireEvent.press(screen.getByTestId("amc-filter-all"));
  expect(shown()).toEqual(["amc-row-a-late", "amc-row-a-soon", "amc-row-a-active", "amc-row-a-ended"]);

  await fireEvent.changeText(screen.getByTestId("amc-search"), "joshi");
  expect(shown()).toEqual(["amc-row-a-soon"]);
  await fireEvent.press(screen.getByTestId("amc-row-a-soon"));
  expect(navigation.navigate).toHaveBeenCalledWith("AmcDetail", { amcId: "a-soon" });

  // amc.edit: adding or changing a contract is on the web.
  expect(screen.getByTestId("amc-auto-cleaning")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("amc-open-crm"));
  expect(Linking.openURL).toHaveBeenCalledWith("https://web.test/amc");
});

test("list without amc.edit: no CRM button", async () => {
  signedInAs("employee", { amc: { view: true } });
  const screen = await render(<AmcListScreen navigation={navigation} />);
  await waitFor(() => expect(screen.getByTestId("amc-row-a-late")).toBeTruthy());
  expect(screen.queryByTestId("amc-open-crm")).toBeNull();
});

test("detail: every included service with its visits a year and own staff", async () => {
  signedInAs("manager", { amc: { view: true }, services: { view: true } });
  listAmc.mockReturnValue(
    ok([
      {
        ...ACTIVE,
        servicesIncluded: [
          { type: "panel_cleaning", visitsPerYear: 4, staffName: null },
          { type: "inverter_check", visitsPerYear: 1, staffName: "Imran" },
          { type: "breakdown_support", visitsPerYear: 0, staffName: null },
        ],
      },
    ])
  );
  listServices.mockReturnValue(ok([{ _id: "v1", amcId: "a-active", serviceType: "inverter_check", title: "Inverter check (AMC) — Sharma Residence", status: "todo", dueDate: inDays(3) }]));
  const screen = await render(<AmcDetailScreen navigation={navigation} route={{ params: { amcId: "a-active" } }} />);
  await waitFor(() => expect(screen.getByTestId("amc-service-panel_cleaning").props.children).toBe("4 visits a year"));
  expect(screen.getByTestId("amc-service-inverter_check").props.children).toBe("1 visit a year · Imran");
  expect(screen.getByTestId("amc-service-breakdown_support").props.children).toBe("On call");
  await waitFor(() => expect(screen.getByTestId("amc-visits-inverter_check")).toBeTruthy());
  expect(screen.getByTestId("amc-visit-v1")).toBeTruthy();
});

test("detail: an older contract reads as panel cleaning, with its staff, cleaning visits and customer", async () => {
  signedInAs("manager", { amc: { view: true }, customers: { view: true }, services: { view: true } });
  listServices.mockReturnValue(
    ok([
      { _id: "s1", title: "Panel cleaning (AMC) — Sharma Residence", status: "completed", dueDate: inDays(-60) },
      { _id: "s2", title: "Panel cleaning (AMC) — Sharma Residence", status: "todo", dueDate: inDays(30) },
      { _id: "s9", title: "Something else", status: "todo" },
    ])
  );
  const screen = await render(<AmcDetailScreen navigation={navigation} route={{ params: { amcId: "a-active" } }} />);

  await waitFor(() => expect(screen.getByTestId("amc-amount")).toBeTruthy());
  expect(screen.getByText("₹6,000")).toBeTruthy();
  expect(screen.getByTestId("amc-service-panel_cleaning").props.children).toBe("4 visits a year");
  expect(screen.getByText("Suresh")).toBeTruthy();
  expect(screen.getByText("Active")).toBeTruthy();
  await waitFor(() => expect(screen.getByTestId("amc-visit-s1")).toBeTruthy());
  expect(screen.getByTestId("amc-visit-s2")).toBeTruthy();
  expect(screen.queryByTestId("amc-visit-s9")).toBeNull();

  await fireEvent.press(screen.getByTestId("amc-visit-s2"));
  expect(navigation.navigate).toHaveBeenCalledWith("AmcServiceDetail", { serviceId: "s2", hideEdit: true });
  await fireEvent.press(screen.getByTestId("amc-open-customer"));
  expect(navigation.navigate).toHaveBeenCalledWith("CustomerDetail", { customerId: "k1" });
  // No amc.edit: no Renew.
  expect(screen.queryByTestId("amc-renew")).toBeNull();
});

test("detail: Renew asks first, renews once with the server's defaults, and opens the new term", async () => {
  signedInAs("admin");
  renewAmc.mockReturnValue(ok({ _id: "a-new" }));
  const screen = await render(<AmcDetailScreen navigation={navigation} route={{ params: { amcId: "a-soon" } }} />);

  await waitFor(() => expect(screen.getByTestId("amc-renew")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("amc-renew"));
  expect(renewAmc).not.toHaveBeenCalled();
  expect(screen.getByText("This term is then marked ended.")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("amc-renew-confirm-yes"));
  await waitFor(() => expect(renewAmc).toHaveBeenCalledWith("a-soon"));
  expect(renewAmc).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("AmcDetail", { amcId: "a-new" }));
  expect(useFeedbackStore.getState().current).toMatchObject({ kind: "done", message: "AMC renewed" });
});

test("detail: an ended contract cannot be renewed; a refusal is shown in the server's words", async () => {
  signedInAs("admin");
  const ended = await render(<AmcDetailScreen navigation={navigation} route={{ params: { amcId: "a-ended" } }} />);
  await waitFor(() => expect(ended.getByText("Ended")).toBeTruthy());
  expect(ended.queryByTestId("amc-renew")).toBeNull();
  await cleanup();

  const refusal = new Error("Not found");
  refusal.response = { status: 404, data: { message: "AMC record not found" } };
  renewAmc.mockImplementation(() => Promise.reject(refusal));
  const screen = await render(<AmcDetailScreen navigation={navigation} route={{ params: { amcId: "a-late" } }} />);
  await waitFor(() => expect(screen.getByTestId("amc-renew")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("amc-renew"));
  await fireEvent.press(screen.getByTestId("amc-renew-confirm-yes"));
  await waitFor(() => expect(screen.getByText("AMC record not found")).toBeTruthy());
  expect(navigation.replace).not.toHaveBeenCalled();
});

test("detail: a contract no longer in the list says so", async () => {
  signedInAs("manager", { amc: { view: true } });
  const screen = await render(<AmcDetailScreen navigation={navigation} route={{ params: { amcId: "gone" } }} />);
  await waitFor(() => expect(screen.getByText("This AMC is not in your list any more.")).toBeTruthy());
});
