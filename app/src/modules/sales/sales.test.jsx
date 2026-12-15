import { Linking } from "react-native";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import LeadsScreen from "./screens/LeadsScreen";
import LeadDetailScreen from "./screens/LeadDetailScreen";
import AddLeadScreen from "./screens/AddLeadScreen";
import CustomersScreen from "./screens/CustomersScreen";
import CustomerDetailScreen from "./screens/CustomerDetailScreen";
import WorkShortcuts, { visibleShortcuts } from "../home/components/WorkShortcuts";
import { followUpState, whatsappUrl } from "./sales.utils";
import * as api from "./api/salesApi";
import { clearPermissionsCache } from "../../hooks/useMyPermissions";
import apiClient from "../../api/apiClient";

jest.mock("./api/salesApi", () => ({
  listLeads: jest.fn(),
  getLead: jest.fn(),
  createLead: jest.fn(),
  changeLeadStatus: jest.fn(),
  toggleLeadHot: jest.fn(),
  listLeadCalls: jest.fn(),
  logLeadCall: jest.fn(),
  listCustomers: jest.fn(),
  getCustomer: jest.fn(),
  listCustomerContacts: jest.fn(),
  listCustomerPayments: jest.fn(),
  listLeadSources: jest.fn(() => Promise.resolve({ data: { data: [] } })),
  updateLead: jest.fn(),
}));
// Names for owners (2026-12-11, app parity B2) — the directory is not under test here.
jest.mock("../../hooks/useUserDirectory", () => ({ __esModule: true, default: () => ({ users: [], nameById: new Map() }) }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn() }));
// Site surveys on a lead or customer (2026-12-11) are tested in survey/survey.test.jsx.
jest.mock("../survey/api/siteSurveyApi", () => ({ listSiteSurveys: jest.fn(() => Promise.resolve({ data: { data: [] } })) }));

/**
 * App redesign phase B (2026-12-10): leads and customers on the phone, on
 * the web's own endpoints and permissions.
 */
const navigation = { goBack: jest.fn(), navigate: jest.fn(), replace: jest.fn() };
const DAY = 86400000;
const LEADS = [
  { _id: "l1", name: "Meena Joshi", companyName: "Joshi Traders", phone: "98765 43210", status: "qualified", isHot: true, clientType: "commercial", followUpDate: new Date(Date.now() - 2 * DAY).toISOString() },
  { _id: "l2", name: "Ravi", phone: null, status: "new", isHot: false, clientType: "residential" },
];

function signedInAs(role, permissions = {}) {
  clearPermissionsCache();
  apiClient.defaults.adapter = async (config) => ({ status: 200, statusText: "200", headers: {}, config, data: { data: { role, permissions } } });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  api.listLeads.mockResolvedValue({ data: { data: LEADS } });
  api.getLead.mockResolvedValue({ data: { data: LEADS[0] } });
  api.listLeadCalls.mockResolvedValue({ data: { data: [{ _id: "c1", outcome: "no_answer", calledAt: new Date().toISOString(), notes: "Busy" }] } });
  api.changeLeadStatus.mockResolvedValue({ data: { data: {} } });
  api.logLeadCall.mockResolvedValue({ data: { data: {} } });
  api.toggleLeadHot.mockResolvedValue({ data: { data: {} } });
});

test("WhatsApp links add India's code to a 10-digit mobile; follow-ups past their date are overdue", () => {
  expect(whatsappUrl("98765 43210")).toBe("https://wa.me/919876543210");
  expect(whatsappUrl("09876543210")).toBe("https://wa.me/919876543210");
  expect(whatsappUrl("+44 20 7946 0958")).toBe("https://wa.me/442079460958");
  expect(whatsappUrl("")).toBeNull();
  expect(followUpState(LEADS[0]).key).toBe("overdue");
  expect(followUpState({ ...LEADS[0], status: "won" })).toBeNull();
  expect(followUpState({ followUpDate: new Date().toISOString(), status: "new" }).key).toBe("today");
});

test("Home shows only the CRM tiles this person may open", async () => {
  // 2026-12-12: Services and Team are always there (rows of the office Work tab).
  expect(visibleShortcuts({ leads: { view: true } }).map((s) => s.key)).toEqual(["services", "leads", "team", "reports"]);
  expect(visibleShortcuts({ complaints: { assign: true }, services: { create: true } }).map((s) => s.key)).toEqual(["services", "complaints", "visits", "team"]);
  expect(visibleShortcuts({}).map((s) => s.key)).toEqual(["services", "team"]);
  const onOpen = jest.fn();
  const screen = await render(<WorkShortcuts permissions={{ leads: { view: true }, customers: { view: true } }} onOpen={onOpen} />);
  await fireEvent.press(screen.getByTestId("home-shortcut-customers"));
  expect(onOpen).toHaveBeenCalledWith("Customers", undefined);
});

test("leads: cards with stage, hot and follow-up; search and filters go to the server", async () => {
  signedInAs("manager", { leads: { view: true, create: true } });
  const screen = await render(<LeadsScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByTestId("lead-row-l1")).toBeTruthy());
  expect(screen.getByText("Qualified")).toBeTruthy();
  expect(screen.getByTestId("lead-hot-l1")).toBeTruthy();
  expect(screen.getByText("Follow-up overdue")).toBeTruthy();
  expect(screen.queryByTestId("lead-call-l2")).toBeNull();

  await fireEvent.press(screen.getByTestId("lead-call-l1"));
  expect(Linking.openURL).toHaveBeenCalledWith("tel:9876543210");

  await fireEvent.changeText(screen.getByTestId("leads-search"), "joshi");
  await waitFor(() => expect(api.listLeads).toHaveBeenLastCalledWith(expect.objectContaining({ search: "joshi" })));

  await fireEvent.press(screen.getByTestId("leads-filters"));
  await fireEvent.press(screen.getByTestId("leads-filter-status-won"));
  await fireEvent.press(screen.getByTestId("leads-filter-followup-overdue"));
  await fireEvent.press(screen.getByTestId("leads-filter-apply"));
  await waitFor(() => expect(api.listLeads).toHaveBeenLastCalledWith({ search: "joshi", status: "won", followUp: "overdue", clientType: "" }));
  expect(screen.getByTestId("leads-chip-status")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("leads-chip-status"));
  await waitFor(() => expect(api.listLeads).toHaveBeenLastCalledWith(expect.objectContaining({ status: "" })));

  await fireEvent.press(screen.getByTestId("leads-add"));
  expect(navigation.navigate).toHaveBeenCalledWith("AddLead");
  await fireEvent.press(screen.getByTestId("lead-row-l2"));
  expect(navigation.navigate).toHaveBeenCalledWith("LeadDetail", { leadId: "l2" });
}, 20000);

test("without leads.create there is no Add button", async () => {
  signedInAs("employee", { leads: { view: true } });
  const screen = await render(<LeadsScreen navigation={navigation} />);
  await waitFor(() => expect(screen.getByTestId("lead-row-l1")).toBeTruthy());
  expect(screen.queryByTestId("leads-add")).toBeNull();
});

test("a lead: Not eligible (stored as lost) needs a reason before it can be saved", async () => {
  signedInAs("manager", { leads: { view: true, edit: true } });
  const screen = await render(<LeadDetailScreen navigation={navigation} route={{ params: { leadId: "l1" } }} />);

  await waitFor(() => expect(screen.getByTestId("lead-change-status")).toBeTruthy());
  expect(screen.getByText("Busy")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("lead-change-status"));
  await fireEvent.press(screen.getByTestId("lead-status-choice-lost"));
  expect(screen.getByTestId("lead-status-save").props.accessibilityState.disabled).toBe(true);

  await fireEvent.changeText(screen.getByTestId("lead-lost-reason"), "Went with another company");
  await fireEvent.press(screen.getByTestId("lead-status-save"));
  await waitFor(() => expect(api.changeLeadStatus).toHaveBeenCalledWith("l1", "lost", "Went with another company"));
});

test("after Call, the app asks how it went and saves the call once", async () => {
  signedInAs("manager", { leads: { view: true, edit: true } });
  const screen = await render(<LeadDetailScreen navigation={navigation} route={{ params: { leadId: "l1" } }} />);

  await waitFor(() => expect(screen.getByTestId("lead-call")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("lead-call"));
  expect(Linking.openURL).toHaveBeenCalledWith("tel:9876543210");
  expect(screen.getByText("How did the call go?")).toBeTruthy();
  expect(screen.getByTestId("lead-call-save").props.accessibilityState.disabled).toBe(true);

  await fireEvent.press(screen.getByTestId("lead-call-outcome-callback"));
  await fireEvent.changeText(screen.getByTestId("lead-call-notes"), "Call after 5");
  await fireEvent.press(screen.getByTestId("lead-call-save"));
  await waitFor(() => expect(api.logLeadCall).toHaveBeenCalledWith("l1", { outcome: "callback", notes: "Call after 5" }, { requestKey: expect.any(String) }));

  await fireEvent.press(screen.getByTestId("lead-whatsapp"));
  expect(Linking.openURL).toHaveBeenCalledWith("https://wa.me/919876543210");
});

test("a lead without leads.edit is read only", async () => {
  signedInAs("employee", { leads: { view: true } });
  const screen = await render(<LeadDetailScreen navigation={navigation} route={{ params: { leadId: "l1" } }} />);
  await waitFor(() => expect(screen.getByTestId("lead-status")).toBeTruthy());
  expect(screen.queryByTestId("lead-change-status")).toBeNull();
  expect(screen.queryByTestId("lead-toggle-hot")).toBeNull();
});

test("add lead: the name is required; then it opens the new lead", async () => {
  api.createLead.mockResolvedValue({ data: { data: { _id: "new1" } } });
  const screen = await render(<AddLeadScreen navigation={navigation} />);

  await fireEvent.press(screen.getByTestId("add-lead-save"));
  expect(screen.getByText("Enter the name.")).toBeTruthy();
  expect(api.createLead).not.toHaveBeenCalled();

  await fireEvent.changeText(screen.getByTestId("add-lead-name"), "  Asha Devi ");
  await fireEvent.changeText(screen.getByTestId("add-lead-phone"), "9811122233");
  await fireEvent.press(screen.getByTestId("add-lead-type-commercial"));
  await fireEvent.press(screen.getByTestId("add-lead-save"));
  await waitFor(() =>
    // Audit 15 Dec 2026: with an Idempotency-Key — POST /leads now has a repeat guard on the server.
    expect(api.createLead).toHaveBeenCalledWith({ name: "Asha Devi", phone: "9811122233", clientType: "commercial", siteSurveyStatus: "not_scheduled" }, { requestKey: expect.any(String) })
  );
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("LeadDetail", { leadId: "new1" }));
});

test("customers: active by default, search and status go to the server", async () => {
  api.listCustomers.mockResolvedValue({
    data: { data: [{ _id: "k1", companyName: "Sharma Residence", customerStatus: "active", phone: "011 2345", primaryContact: { name: "Ramesh", phone: "98100 12345" } }] },
  });
  const screen = await render(<CustomersScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByTestId("customer-row-k1")).toBeTruthy());
  expect(api.listCustomers).toHaveBeenCalledWith({ search: "", status: "active" });
  expect(screen.getByText("Ramesh · 98100 12345")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("customers-status-all"));
  await waitFor(() => expect(api.listCustomers).toHaveBeenLastCalledWith({ search: "", status: "" }));

  await fireEvent.press(screen.getByTestId("customer-row-k1"));
  expect(navigation.navigate).toHaveBeenCalledWith("CustomerDetail", { customerId: "k1" });
});

test("a customer: contacts to call and the money received, read only", async () => {
  api.getCustomer.mockResolvedValue({ data: { data: { _id: "k1", companyName: "Sharma Residence", customerStatus: "active", phone: "98100 12345", siteAddress: "Sector 5" } } });
  api.listCustomerContacts.mockResolvedValue({ data: { data: [{ _id: "p1", name: "Ramesh", phone: "98100 12345", isPrimary: true }] } });
  api.listCustomerPayments.mockResolvedValue({
    data: { data: { items: [{ _id: "m1", amount: 125000, date: "2026-11-02" }, { _id: "m2", amount: 25000, date: "2026-12-01", notes: "Second part" }], total: 2 } },
  });
  const screen = await render(<CustomerDetailScreen navigation={navigation} route={{ params: { customerId: "k1" } }} />);

  await waitFor(() => expect(screen.getByText("Sharma Residence")).toBeTruthy());
  await waitFor(() => expect(screen.getByText("₹1,50,000")).toBeTruthy());
  expect(screen.getByText("Main contact")).toBeTruthy();
  expect(screen.getByText("Sector 5")).toBeTruthy();
  expect(screen.getByText("Second part")).toBeTruthy();
  expect(screen.queryByText(/Record payment|Edit/)).toBeNull();
});

// Owner, 15 Dec 2026: soft pastel lead cards, as on the web.
test("lead cards: hot is peach, overdue (also when hot) rose, others white; chips in the same pastels", async () => {
  const { StyleSheet } = require("react-native");
  api.listLeads.mockResolvedValue({
    data: { data: [...LEADS, { _id: "l3", name: "Hot Only", status: "new", isHot: true }] },
  });
  signedInAs("manager", { leads: { view: true } });
  const screen = await render(<LeadsScreen navigation={navigation} />);
  await waitFor(() => expect(screen.getByTestId("lead-row-l3")).toBeTruthy());
  const style = (id) => StyleSheet.flatten(screen.getByTestId(id).props.style);

  expect(style("lead-row-l1")).toMatchObject({ backgroundColor: "#FFF1F2", borderColor: "#FFD9DD", borderWidth: 1 });
  expect(style("lead-row-l3")).toMatchObject({ backgroundColor: "#FFF4EC", borderColor: "#FFE0CC" });
  expect(style("lead-row-l2").backgroundColor).toBe("#ffffff");
  expect(style("lead-row-l1").borderLeftWidth).toBeUndefined();
  expect(StyleSheet.flatten(screen.getByTestId("lead-hot-pill-l3").props.style)).toMatchObject({ color: "#9A3412" });
  expect(StyleSheet.flatten(screen.getByTestId("lead-followup-l1").props.style)).toMatchObject({ color: "#9F1239" });
});
