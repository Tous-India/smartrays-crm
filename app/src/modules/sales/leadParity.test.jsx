import { Linking } from "react-native";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import LeadFormScreen from "./screens/LeadFormScreen";
import LeadDetailScreen from "./screens/LeadDetailScreen";
import ConvertLeadScreen from "./screens/ConvertLeadScreen";
import LeadsScreen from "./screens/LeadsScreen";
import * as api from "./api/salesApi";
import {
  canAssignOwner,
  canConvertLead,
  followUpIso,
  leadStatusLabel,
  leadTimeline,
  timeKeyOf,
  toNumberOrNull,
} from "./sales.utils";
import { fieldWorkExtras } from "../../navigation/tabs.config";
import { clearPermissionsCache } from "../../hooks/useMyPermissions";
import apiClient from "../../api/apiClient";
import useSessionStore from "../../store/sessionStore";
import { setLanguageNow, t } from "../../i18n";
import { showProblem } from "../../feedback/feedback";

jest.mock("./api/salesApi", () => ({
  listLeads: jest.fn(),
  getLead: jest.fn(),
  createLead: jest.fn(),
  updateLead: jest.fn(),
  changeLeadStatus: jest.fn(),
  toggleLeadHot: jest.fn(),
  listLeadCalls: jest.fn(),
  logLeadCall: jest.fn(),
  convertLead: jest.fn(),
  createCustomerContract: jest.fn(),
  listLeadSources: jest.fn(),
}));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn() }));
jest.mock("../survey/api/siteSurveyApi", () => ({ listSiteSurveys: jest.fn(() => Promise.resolve({ data: { data: [] } })) }));
jest.mock("../../hooks/useUserDirectory", () => {
  const users = [
    { _id: "u1", name: "Neha", role: "manager" },
    { _id: "u2", name: "Vikram", role: "sales_associate" },
  ];
  return { __esModule: true, default: () => ({ users, nameById: new Map(users.map((u) => [u._id, u.name])) }) };
});
jest.mock("../../feedback/feedback", () => ({ confirmDone: jest.fn(), showProblem: jest.fn() }));
// The phone's date / time dialog: a button that "picks" 20 Dec 2026, 16:30,
// and one that cancels. Every render's props are kept in `global.pickerRenders`.
jest.mock("@react-native-community/datetimepicker", () => {
  const React = require("react");
  const { Pressable, View } = require("react-native");
  return function MockPicker(props) {
    const { mode, onChange, onValueChange, onDismiss } = props;
    global.pickerRenders = [...(global.pickerRenders || []), props];
    const picked = mode === "time" ? new Date(2026, 11, 20, 16, 30) : new Date(2026, 11, 20);
    return React.createElement(
      View,
      null,
      React.createElement(Pressable, {
        testID: `picker-${mode}`,
        onPress: () => (onValueChange ? onValueChange({ nativeEvent: {} }, picked) : onChange({ type: "set" }, picked)),
      }),
      React.createElement(Pressable, {
        testID: `picker-${mode}-cancel`,
        onPress: () => (onDismiss ? onDismiss() : onChange({ type: "dismissed" }, props.value)),
      })
    );
  };
});

/**
 * App parity B2 (2026-12-11): a lead on the phone does what the web's lead
 * page does — the full form, follow-up, notes, owner, Not eligible,
 * convert (Won goes through it), and Open in CRM for the rest.
 */
const navigation = { goBack: jest.fn(), navigate: jest.fn(), replace: jest.fn() };
const ok = (data) => Promise.resolve({ data: { data } });
const LEAD = {
  _id: "l1",
  name: "Meena Joshi",
  companyName: "Joshi Traders",
  phone: "98765 43210",
  email: "meena@joshi.in",
  source: "Referral",
  status: "qualified",
  ownerId: "u2",
  budget: 300000,
  clientType: "residential",
  siteSurveyStatus: "not_scheduled",
  notes: "Wants 5 kW",
  createdAt: "2026-12-01T05:00:00.000Z",
  updatedAt: "2026-12-05T05:00:00.000Z",
};

function signedInAs(role, permissions = {}) {
  clearPermissionsCache();
  useSessionStore.setState({ user: { _id: "me", name: "Me", role } });
  apiClient.defaults.adapter = async (config) => ({ status: 200, statusText: "200", headers: {}, config, data: { data: { role, permissions } } });
}

beforeEach(() => {
  jest.clearAllMocks();
  setLanguageNow("en");
  jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  api.getLead.mockReturnValue(ok(LEAD));
  api.listLeadCalls.mockReturnValue(ok([{ _id: "c1", outcome: "connected", calledAt: "2026-12-03T06:00:00.000Z" }]));
  api.listLeadSources.mockReturnValue(ok([{ _id: "s1", name: "Referral" }, { _id: "s2", name: "Website" }]));
  api.updateLead.mockReturnValue(ok({}));
  api.changeLeadStatus.mockReturnValue(ok({}));
  api.listLeads.mockReturnValue(ok([]));
});

test("rules: lost reads Not eligible (Hindi too); timeline; owner and convert rules; numbers and times", () => {
  expect(leadStatusLabel("lost")).toBe("Not eligible");
  setLanguageNow("hi");
  expect(leadStatusLabel("lost")).toBe("पात्र नहीं");
  setLanguageNow("en");

  const timeline = leadTimeline({ ...LEAD, status: "lost", lostReason: "No roof", convertedCustomerId: null }, [{ _id: "c1", outcome: "no_answer", calledAt: "2026-12-03T06:00:00.000Z" }]);
  expect(timeline.map((entry) => entry.key)).toEqual(["lost", "call-c1", "created"]);
  expect(timeline[0].text).toBe("Marked Not eligible — No roof");
  expect(timeline[1].text).toBe("Call logged — No Answer");

  expect(canAssignOwner("sales_associate")).toBe(false);
  expect(canAssignOwner("manager")).toBe(true);
  expect(canConvertLead({ leads: { edit: true } })).toBe(false);
  expect(canConvertLead({ leads: { edit: true }, customers: { edit: true } })).toBe(true);

  expect(toNumberOrNull("1,20,000")).toBe(120000);
  expect(toNumberOrNull("  ")).toBeNull();
  const iso = followUpIso(new Date(2026, 11, 20), "16:30");
  expect(timeKeyOf(iso)).toBe("16:30");
  expect(new Date(iso).getDate()).toBe(20);
  expect(timeKeyOf(followUpIso(new Date(2026, 11, 20)))).toBe("10:00");
  expect(followUpIso(null, "10:00")).toBeNull();
});

test("a sales associate's Work tab includes Leads, and the list offers Open in CRM for the board and Excel", async () => {
  expect(fieldWorkExtras("sales_associate", { leads: { view: true } }).map((item) => item.key)).toContain("leads");
  signedInAs("sales_associate", { leads: { view: true, create: true } });
  const screen = await render(<LeadsScreen navigation={navigation} route={{ params: { asTab: true } }} />);
  await waitFor(() => expect(screen.getByTestId("leads-open-crm")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("leads-open-crm"));
  expect(Linking.openURL).toHaveBeenCalledWith("https://web.test/leads");
}, 30000);

test("add lead with more details: budget, source, follow-up date and time, site details", async () => {
  signedInAs("manager", { leads: { view: true, create: true } });
  api.createLead.mockReturnValue(ok({ _id: "new1" }));
  const screen = await render(<LeadFormScreen navigation={navigation} />);

  await fireEvent.changeText(screen.getByTestId("add-lead-name"), "Asha Devi");
  await fireEvent.press(screen.getByTestId("lead-form-more"));
  await waitFor(() => expect(screen.getByTestId("lead-form-source-Website")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("lead-form-source-Website"));
  await fireEvent.changeText(screen.getByTestId("lead-form-budget"), "2,50,000");
  await fireEvent.press(screen.getByTestId("lead-form-followup-date"));
  await fireEvent.press(screen.getByTestId("picker-date"));
  await fireEvent.press(screen.getByTestId("lead-form-followup-time"));
  await fireEvent.press(screen.getByTestId("picker-time"));
  await fireEvent.changeText(screen.getByTestId("lead-form-followUpNote"), "Send quote");
  await fireEvent.press(screen.getByTestId("lead-form-roof-rcc"));
  await fireEvent.changeText(screen.getByTestId("lead-form-estimatedCapacityKw"), "5");
  await fireEvent(screen.getByTestId("lead-form-subsidy"), "valueChange", true);
  await fireEvent.press(screen.getByTestId("lead-form-survey-scheduled"));
  expect(screen.getByTestId("lead-form-survey-date")).toBeTruthy();

  // The owner picker: a manager may give the new lead to someone.
  await fireEvent.press(screen.getByTestId("lead-form-owner"));
  await fireEvent.press(screen.getByTestId("lead-form-owner-option-u2"));

  await fireEvent.press(screen.getByTestId("add-lead-save"));
  await waitFor(() => expect(api.createLead).toHaveBeenCalledTimes(1));
  const payload = api.createLead.mock.calls[0][0];
  expect(payload).toEqual({
    name: "Asha Devi",
    followUpNote: "Send quote",
    budget: 250000,
    estimatedCapacityKw: 5,
    source: "Website",
    clientType: "residential",
    roofType: "rcc",
    subsidyApplicable: true,
    siteSurveyStatus: "scheduled",
    followUpDate: new Date(2026, 11, 20, 16, 30).toISOString(),
    ownerId: "u2",
  });
  // Audit 15 Dec 2026: a new lead carries an Idempotency-Key (POST /leads now honours it).
  expect(api.createLead.mock.calls[0][1]).toEqual({ requestKey: expect.any(String) });
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("LeadDetail", { leadId: "new1" }));
}, 30000);

/**
 * Audit 15 Dec 2026: on a weak connection the first Save can reach the server
 * while its answer is lost. A second tap must send the SAME key, so the
 * server returns the first lead instead of creating a duplicate.
 */
test("add lead: Save again after a lost answer reuses the same key (no duplicate lead)", async () => {
  signedInAs("sales_associate", { leads: { view: true, create: true } });
  api.createLead.mockImplementationOnce(() => Promise.reject(Object.assign(new Error("Network Error"), { request: {} }))).mockReturnValueOnce(ok({ _id: "new9" }));
  const screen = await render(<LeadFormScreen navigation={navigation} />);

  await fireEvent.changeText(screen.getByTestId("add-lead-name"), "Asha Devi");
  await fireEvent.press(screen.getByTestId("add-lead-save"));
  await waitFor(() => expect(api.createLead).toHaveBeenCalledTimes(1));
  await fireEvent.press(screen.getByTestId("add-lead-save"));
  await waitFor(() => expect(api.createLead).toHaveBeenCalledTimes(2));

  const [firstKey, secondKey] = api.createLead.mock.calls.map((call) => call[1]?.requestKey);
  expect(firstKey).toEqual(expect.any(String));
  expect(secondKey).toBe(firstKey);
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("LeadDetail", { leadId: "new9" }));
}, 30000);

/**
 * Client bug (14 Dec 2026): "NEW LEAD — follow-up date & time: the picker has
 * no visible confirm, so saving uses the current date/time". On the phone the
 * date and the time are two dialogs: picking the date now opens the time
 * dialog straight away, both fields show what was picked, and saving sends
 * exactly that day and time.
 */
test("add lead: the follow-up date then the time, chained; both shown; save sends exactly them", async () => {
  signedInAs("sales_associate", { leads: { view: true, create: true } });
  api.createLead.mockReturnValue(ok({ _id: "new2" }));
  const screen = await render(<LeadFormScreen navigation={navigation} />);

  await fireEvent.changeText(screen.getByTestId("add-lead-name"), "Asha Devi");
  await fireEvent.press(screen.getByTestId("lead-form-more"));
  await fireEvent.press(screen.getByTestId("lead-form-followup-date"));
  await fireEvent.press(screen.getByTestId("picker-date"));

  // The time dialog follows the date dialog by itself.
  expect(screen.getByTestId("picker-time")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("picker-time"));
  expect(screen.queryByTestId("picker-time")).toBeNull();

  expect(screen.getByTestId("lead-form-followup-date").props.accessibilityLabel).toBe("Follow-up date: 20 Dec 2026");
  expect(screen.getByTestId("lead-form-followup-time").props.accessibilityLabel).toBe("Time: 16:30");

  await fireEvent.press(screen.getByTestId("add-lead-save"));
  await waitFor(() => expect(api.createLead).toHaveBeenCalledTimes(1));
  expect(api.createLead.mock.calls[0][0].followUpDate).toBe(new Date(2026, 11, 20, 16, 30).toISOString());
}, 30000);

test("add lead: cancelling the time dialog keeps the picked date and the shown 10:00", async () => {
  signedInAs("sales_associate", { leads: { view: true, create: true } });
  api.createLead.mockReturnValue(ok({ _id: "new3" }));
  const screen = await render(<LeadFormScreen navigation={navigation} />);

  await fireEvent.changeText(screen.getByTestId("add-lead-name"), "Asha Devi");
  await fireEvent.press(screen.getByTestId("lead-form-more"));
  await fireEvent.press(screen.getByTestId("lead-form-followup-date"));
  await fireEvent.press(screen.getByTestId("picker-date"));
  await fireEvent.press(screen.getByTestId("picker-time-cancel"));

  expect(screen.getByTestId("lead-form-followup-time").props.accessibilityLabel).toBe("Time: 10:00");
  await fireEvent.press(screen.getByTestId("add-lead-save"));
  await waitFor(() => expect(api.createLead).toHaveBeenCalledTimes(1));
  expect(api.createLead.mock.calls[0][0].followUpDate).toBe(new Date(2026, 11, 20, 10, 0).toISOString());
}, 30000);

test("the phone's dialog is not reopened (and the pick lost) when the screen redraws while it is open", async () => {
  signedInAs("sales_associate", { leads: { view: true, create: true } });
  const screen = await render(<LeadFormScreen navigation={navigation} />);
  await fireEvent.press(screen.getByTestId("lead-form-more"));
  await fireEvent.press(screen.getByTestId("lead-form-followup-date"));

  global.pickerRenders = [];
  // Typing elsewhere redraws the form while the date dialog is up.
  await fireEvent.changeText(screen.getByTestId("lead-form-followUpNote"), "Send quote");
  await fireEvent.changeText(screen.getByTestId("lead-form-followUpNote"), "Send quote today");

  const renders = global.pickerRenders.filter((props) => props.mode === "date");
  expect(renders.length).toBeGreaterThan(1);
  // The real Android picker calls open() again whenever a handler changes.
  renders.forEach((props) => {
    expect(props.onValueChange).toBe(renders[0].onValueChange);
    expect(props.onDismiss).toBe(renders[0].onDismiss);
    expect(props.onChange).toBeUndefined();
    // ...and whenever `value` changes: an empty field must not pass a fresh `new Date()` each redraw.
    expect(props.value.getTime()).toBe(renders[0].value.getTime());
  });
}, 30000);

test("add lead: a bad email and a negative number stop the save", async () => {
  signedInAs("sales_associate", { leads: { view: true, create: true } });
  const screen = await render(<LeadFormScreen navigation={navigation} />);
  await fireEvent.changeText(screen.getByTestId("add-lead-name"), "Asha");
  await fireEvent.press(screen.getByTestId("lead-form-more"));
  // A sales associate is always the owner: no picker (the web's rule).
  expect(screen.queryByTestId("lead-form-owner")).toBeNull();
  await fireEvent.changeText(screen.getByTestId("lead-form-email"), "asha@");
  await fireEvent.changeText(screen.getByTestId("lead-form-budget"), "-5");
  await fireEvent.press(screen.getByTestId("add-lead-save"));
  expect(screen.getByText("Enter a correct email.")).toBeTruthy();
  expect(screen.getByText("Cannot be less than 0.")).toBeTruthy();
  expect(api.createLead).not.toHaveBeenCalled();
}, 20000);

test("edit lead: the web's fields come filled in; Save sends PATCH /leads/:id and goes back", async () => {
  signedInAs("manager", { leads: { view: true, edit: true } });
  const screen = await render(<LeadFormScreen navigation={navigation} route={{ params: { lead: LEAD } }} />);

  expect(screen.getByTestId("edit-lead-screen")).toBeTruthy();
  expect(screen.getByTestId("lead-form-email").props.value).toBe("meena@joshi.in");
  expect(screen.getByTestId("lead-form-budget").props.value).toBe("300000");
  await fireEvent.changeText(screen.getByTestId("lead-form-budget"), "");
  await fireEvent.press(screen.getByTestId("lead-form-connection-three_phase"));
  await fireEvent.press(screen.getByTestId("add-lead-save"));

  await waitFor(() => expect(api.updateLead).toHaveBeenCalledTimes(1));
  const [id, payload] = api.updateLead.mock.calls[0];
  expect(id).toBe("l1");
  expect(payload).toEqual(
    expect.objectContaining({ name: "Meena Joshi", budget: null, connectionType: "three_phase", source: "Referral", ownerId: "u2", followUpDate: null, notes: "Wants 5 kW" })
  );
  await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
}, 20000);

test("lead screen: follow-up in one tap, notes, owner (manager), timeline, Open in CRM", async () => {
  signedInAs("manager", { leads: { view: true, edit: true }, customers: { edit: true }, services: { create: true } });
  const screen = await render(<LeadDetailScreen navigation={navigation} route={{ params: { leadId: "l1" } }} />);
  await waitFor(() => expect(screen.getByTestId("lead-follow-up")).toBeTruthy());

  // Details the web shows: owner by name, source, budget.
  expect(screen.getByText("Vikram")).toBeTruthy();
  expect(screen.getByText("Referral")).toBeTruthy();
  // Timeline: created + the call.
  expect(screen.getByTestId("lead-timeline-created")).toBeTruthy();
  expect(screen.getByTestId("lead-timeline-call-c1")).toBeTruthy();

  // Follow-up: Tomorrow at the picked time, with a note.
  await fireEvent.press(screen.getByTestId("lead-follow-up"));
  await fireEvent.press(screen.getByTestId("lead-followup-quick-1"));
  await fireEvent.press(screen.getByTestId("lead-followup-time"));
  await fireEvent.press(screen.getByTestId("picker-time"));
  await fireEvent.changeText(screen.getByTestId("lead-followup-note"), "Call about quote");
  await fireEvent.press(screen.getByTestId("lead-followup-save"));
  await waitFor(() => expect(api.updateLead).toHaveBeenCalledTimes(1));
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(16, 30, 0, 0);
  expect(api.updateLead).toHaveBeenLastCalledWith("l1", { followUpDate: tomorrow.toISOString(), followUpNote: "Call about quote" });

  // Notes.
  await fireEvent.press(screen.getByTestId("lead-edit-notes"));
  await fireEvent.changeText(screen.getByTestId("lead-notes-input"), "Wants 6 kW now");
  await fireEvent.press(screen.getByTestId("lead-notes-save"));
  await waitFor(() => expect(api.updateLead).toHaveBeenLastCalledWith("l1", { notes: "Wants 6 kW now" }));

  // Owner: a manager may hand it over.
  await fireEvent.press(screen.getByTestId("lead-owner"));
  await fireEvent.press(screen.getByTestId("lead-owner-picker"));
  await fireEvent.press(screen.getByTestId("lead-owner-picker-option-u1"));
  await fireEvent.press(screen.getByTestId("lead-owner-save"));
  await waitFor(() => expect(api.updateLead).toHaveBeenLastCalledWith("l1", { ownerId: "u1" }));

  // Edit, convert, visit.
  await fireEvent.press(screen.getByTestId("lead-edit"));
  expect(navigation.navigate).toHaveBeenCalledWith("EditLead", { lead: LEAD });
  await fireEvent.press(screen.getByTestId("lead-convert"));
  expect(navigation.navigate).toHaveBeenCalledWith("ConvertLead", { lead: LEAD });
  await fireEvent.press(screen.getByTestId("lead-visit"));
  expect(navigation.navigate).toHaveBeenCalledWith("AssignVisit", { leadId: "l1", name: "Meena Joshi", siteAddress: "" });

  await fireEvent.press(screen.getByTestId("lead-open-crm"));
  expect(Linking.openURL).toHaveBeenCalledWith("https://web.test/leads/l1");
}, 30000);

test("lead screen for a sales associate: no owner tile; Won without customers.edit is a plain stage change", async () => {
  signedInAs("sales_associate", { leads: { view: true, edit: true } });
  const screen = await render(<LeadDetailScreen navigation={navigation} route={{ params: { leadId: "l1" } }} />);
  await waitFor(() => expect(screen.getByTestId("lead-change-status")).toBeTruthy());
  expect(screen.queryByTestId("lead-owner")).toBeNull();
  expect(screen.queryByTestId("lead-convert")).toBeNull();
  expect(screen.queryByTestId("lead-visit")).toBeNull();
  // The call log, WhatsApp and hot are there for them.
  expect(screen.getByTestId("lead-log-call")).toBeTruthy();
  expect(screen.getByTestId("lead-whatsapp")).toBeTruthy();
  expect(screen.getByTestId("lead-toggle-hot")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("lead-change-status"));
  expect(screen.getByText("Not eligible")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("lead-status-choice-won"));
  await fireEvent.press(screen.getByTestId("lead-status-save"));
  await waitFor(() => expect(api.changeLeadStatus).toHaveBeenCalledWith("l1", "won", ""));
}, 20000);

test("Won with convert rights goes to Convert to customer, as on the web", async () => {
  signedInAs("manager", { leads: { view: true, edit: true }, customers: { edit: true } });
  const screen = await render(<LeadDetailScreen navigation={navigation} route={{ params: { leadId: "l1" } }} />);
  await waitFor(() => expect(screen.getByTestId("lead-change-status")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("lead-change-status"));
  await fireEvent.press(screen.getByTestId("lead-status-choice-won"));
  expect(screen.getByText("Next: make the customer")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("lead-status-save"));
  expect(navigation.navigate).toHaveBeenCalledWith("ConvertLead", { lead: LEAD, markWon: true });
  expect(api.changeLeadStatus).not.toHaveBeenCalled();
}, 20000);

test("a converted lead: Open customer; no second convert or lead visit; Not eligible reason shown", async () => {
  api.getLead.mockReturnValue(ok({ ...LEAD, status: "lost", lostReason: "No roof space", convertedCustomerId: "k9" }));
  signedInAs("admin", {});
  const screen = await render(<LeadDetailScreen navigation={navigation} route={{ params: { leadId: "l1" } }} />);
  await waitFor(() => expect(screen.getByTestId("lead-converted")).toBeTruthy());
  expect(screen.getByText("Not eligible: No roof space")).toBeTruthy();
  expect(screen.queryByTestId("lead-convert")).toBeNull();
  expect(screen.queryByTestId("lead-visit")).toBeNull();
  expect(screen.getByTestId("lead-timeline-converted")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("lead-open-customer"));
  expect(navigation.navigate).toHaveBeenCalledWith("CustomerDetail", { customerId: "k9" });
}, 20000);

test("convert: project manager and amount are required; then convert, contract, Won, and the customer opens", async () => {
  api.convertLead.mockReturnValue(ok({ _id: "k1" }));
  api.createCustomerContract.mockReturnValue(ok({}));
  const screen = await render(<ConvertLeadScreen navigation={navigation} route={{ params: { lead: LEAD, markWon: true } }} />);

  expect(screen.getByTestId("convert-company").props.value).toBe("Joshi Traders");
  await fireEvent.press(screen.getByTestId("convert-save"));
  expect(screen.getByText("Choose the project manager.")).toBeTruthy();
  expect(screen.getByText("Enter the contract amount.")).toBeTruthy();
  expect(api.convertLead).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByTestId("convert-pm"));
  await fireEvent.press(screen.getByTestId("convert-pm-option-u1"));
  await fireEvent.changeText(screen.getByTestId("convert-amount"), "250000");
  await fireEvent.press(screen.getByTestId("convert-billing-registered"));
  await fireEvent.press(screen.getByTestId("convert-save"));

  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("CustomerDetail", { customerId: "k1" }));
  expect(api.convertLead).toHaveBeenCalledWith("l1", {
    companyName: "Joshi Traders",
    email: "meena@joshi.in",
    phone: "98765 43210",
    source: "Referral",
    projectManagerId: "u1",
    billingType: "registered",
  });
  expect(api.createCustomerContract).toHaveBeenCalledWith("k1", { type: "onetime", amount: 250000 });
  expect(api.changeLeadStatus).toHaveBeenCalledWith("l1", "won");
  expect(showProblem).not.toHaveBeenCalled();
}, 20000);

test("convert: when the contract fails after the customer was made, it says so and still opens the customer (no second convert)", async () => {
  api.convertLead.mockReturnValue(ok({ _id: "k1" }));
  api.createCustomerContract.mockRejectedValue(new Error("403"));
  const screen = await render(<ConvertLeadScreen navigation={navigation} route={{ params: { lead: LEAD } }} />);
  await fireEvent.press(screen.getByTestId("convert-pm"));
  await fireEvent.press(screen.getByTestId("convert-pm-option-u1"));
  await fireEvent.changeText(screen.getByTestId("convert-amount"), "100");
  await fireEvent.press(screen.getByTestId("convert-save"));

  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("CustomerDetail", { customerId: "k1" }));
  expect(api.changeLeadStatus).not.toHaveBeenCalled();
  expect(showProblem).toHaveBeenCalledWith({ message: t("The customer was made, but {what} was not saved. Add it in the CRM.", { what: "the contract amount" }) });
  expect(api.convertLead).toHaveBeenCalledTimes(1);
}, 20000);

test("convert: the server's refusal is shown and nothing else is sent", async () => {
  api.convertLead.mockRejectedValue({ response: { status: 400, data: { message: "projectManagerId is required" } } });
  const screen = await render(<ConvertLeadScreen navigation={navigation} route={{ params: { lead: LEAD } }} />);
  await fireEvent.press(screen.getByTestId("convert-pm"));
  await fireEvent.press(screen.getByTestId("convert-pm-option-u1"));
  await fireEvent.changeText(screen.getByTestId("convert-amount"), "100");
  await fireEvent.press(screen.getByTestId("convert-save"));
  await waitFor(() => expect(screen.getByText("projectManagerId is required")).toBeTruthy());
  expect(api.createCustomerContract).not.toHaveBeenCalled();
  expect(navigation.replace).not.toHaveBeenCalled();
}, 20000);
