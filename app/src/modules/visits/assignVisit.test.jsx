import { fireEvent, render, waitFor } from "@testing-library/react-native";
import AssignVisitScreen, { visitDueIso } from "./screens/AssignVisitScreen";
import AssignVisitButton from "./components/AssignVisitButton";
import { createVisit, searchPlaces, listVisitCustomerOptions, listVisitLeadOptions } from "./api/visitApi";
import { listAssignees } from "../team/api/teamApi";
import { clearPermissionsCache } from "../../hooks/useMyPermissions";
import apiClient from "../../api/apiClient";
import { confirmDone } from "../../feedback/feedback";

jest.mock("./api/visitApi", () => ({
  createVisit: jest.fn(),
  searchPlaces: jest.fn(),
  listVisitCustomerOptions: jest.fn(),
  listVisitLeadOptions: jest.fn(),
}));
jest.mock("../team/api/teamApi", () => ({ listAssignees: jest.fn() }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn() }));
jest.mock("../../feedback/feedback", () => ({ confirmDone: jest.fn(), showProblem: jest.fn() }));
jest.mock("../../utils/permissions.utils", () => ({
  ...jest.requireActual("../../utils/permissions.utils"),
  requestPermission: jest.fn(async () => "granted"),
}));

/**
 * Assign a site visit from the phone (2026-12-11, app parity B2): the web's
 * AssignVisitModal — exactly one of a lead or a customer, who goes, the day,
 * and where (found address, "I am here", or the customer's saved site).
 */
const navigation = { goBack: jest.fn(), navigate: jest.fn() };
const ok = (data) => Promise.resolve({ data: { data } });

beforeEach(() => {
  jest.clearAllMocks();
  listAssignees.mockReturnValue(ok([{ _id: "e1", name: "Suresh" }, { _id: "e2", name: "Ravi" }]));
  listVisitLeadOptions.mockReturnValue(ok([{ _id: "l1", name: "Meena Joshi", companyName: "Joshi Traders", phone: "98765 43210", siteAddress: "Sector 5, Gurugram" }]));
  listVisitCustomerOptions.mockReturnValue(
    ok([
      { _id: "k1", companyName: "Sharma Residence", siteAddress: "DLF 3", siteLocation: { lat: 28.49, lng: 77.09 } },
      { _id: "k2", companyName: "Gupta Mills", siteAddress: null, siteLocation: null },
    ])
  );
  createVisit.mockReturnValue(ok({ _id: "v1" }));
});

test("the visit's day is sent at 11:00 local time, as on the web", () => {
  const iso = visitDueIso(new Date(2026, 11, 20));
  expect(new Date(iso).getHours()).toBe(11);
  expect(new Date(iso).getDate()).toBe(20);
});

test("for a lead (from its screen): Find the address, choose who goes, assign — leadId only", async () => {
  searchPlaces.mockResolvedValue({ exact: true, house: false, area: "Sector 5, Gurugram", results: [{ lat: 28.47, lng: 77.03, label: "Sector 5, Gurugram, Haryana" }, { lat: 28.4, lng: 77, label: "Sector 5, Sohna, Haryana" }] });
  const screen = await render(<AssignVisitScreen navigation={navigation} route={{ params: { leadId: "l1", name: "Meena Joshi", siteAddress: "Sector 5, Gurugram" } }} />);

  // Nothing chosen yet: the save says what is missing, sends nothing.
  await fireEvent.press(screen.getByTestId("visit-save"));
  expect(screen.getByText("Choose who goes.")).toBeTruthy();
  expect(screen.getByText("Find the address, or use your location at the site.")).toBeTruthy();
  expect(createVisit).not.toHaveBeenCalled();
  expect(screen.queryByTestId("visit-for")).toBeNull();

  await fireEvent.press(screen.getByTestId("visit-find"));
  // Nothing is taken by itself: the matches are shown to choose from.
  await waitFor(() => expect(screen.getByTestId("visit-place-1")).toBeTruthy());
  expect(screen.queryByTestId("visit-site-set")).toBeNull();
  await fireEvent.press(screen.getByTestId("visit-place-0"));
  expect(screen.getByTestId("visit-site-set")).toBeTruthy();
  expect(screen.queryByTestId("visit-places")).toBeNull();
  expect(searchPlaces).toHaveBeenCalledWith("Sector 5, Gurugram");
  expect(screen.getByText("Found: Sector 5, Gurugram, Haryana")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("visit-purpose-Installation"));
  await waitFor(() => expect(listAssignees).toHaveBeenCalled());
  await fireEvent.press(screen.getByTestId("visit-person"));
  await fireEvent.press(screen.getByTestId("visit-person-option-e1"));
  await fireEvent.changeText(screen.getByTestId("visit-instructions"), "Measure the roof");
  await fireEvent.press(screen.getByTestId("visit-save"));

  await waitFor(() => expect(createVisit).toHaveBeenCalledTimes(1));
  const payload = createVisit.mock.calls[0][0];
  expect(payload).toEqual({
    leadId: "l1",
    purpose: "Installation",
    assignedToId: "e1",
    dueDate: expect.any(String),
    site: { lat: 28.47, lng: 77.03 },
    siteAddress: "Sector 5, Gurugram",
    instructions: "Measure the roof",
  });
  expect(payload.customerId).toBeUndefined();
  expect(new Date(payload.dueDate).getHours()).toBe(11);
  expect(confirmDone).toHaveBeenCalled();
  expect(navigation.goBack).toHaveBeenCalled();
}, 30000);

test("house not on the map: says which area is shown, and takes it only when chosen", async () => {
  searchPlaces.mockResolvedValue({ exact: false, house: true, area: "Sonipat", results: [{ lat: 28.995, lng: 77.023, label: "Sonipat, Haryana" }] });
  const screen = await render(<AssignVisitScreen navigation={navigation} route={{ params: { leadId: "l1", name: "Meena Joshi", siteAddress: "862 F-Block, Omaxe City, Sonipat" } }} />);
  await fireEvent.press(screen.getByTestId("visit-find"));
  await waitFor(() => expect(screen.getByText(/Exact house not found — showing Sonipat/)).toBeTruthy());
  expect(screen.queryByTestId("visit-site-set")).toBeNull();
  await fireEvent.press(screen.getByTestId("visit-place-0"));
  expect(screen.getByText("Found: Sonipat, Haryana")).toBeTruthy();
}, 30000);

test("a pasted Google Maps link or coordinates need no search; a short link says what to paste", async () => {
  const screen = await render(<AssignVisitScreen navigation={navigation} route={{ params: { leadId: "l1", name: "Meena Joshi" } }} />);
  await fireEvent.changeText(screen.getByTestId("visit-address"), "https://maps.app.goo.gl/AbC123");
  await fireEvent.press(screen.getByTestId("visit-find"));
  expect(screen.getByText(/Paste the full link/)).toBeTruthy();

  await fireEvent.changeText(screen.getByTestId("visit-address"), "https://www.google.com/maps/place/X/@28.99,77.02,17z");
  await fireEvent.press(screen.getByTestId("visit-find"));
  expect(screen.getByText("The site is the location you pasted.")).toBeTruthy();
  expect(searchPlaces).not.toHaveBeenCalled();

  await waitFor(() => expect(listAssignees).toHaveBeenCalled());
  await fireEvent.press(screen.getByTestId("visit-person"));
  await fireEvent.press(screen.getByTestId("visit-person-option-e1"));
  await fireEvent.press(screen.getByTestId("visit-save"));
  await waitFor(() => expect(createVisit).toHaveBeenCalledTimes(1));
  expect(createVisit.mock.calls[0][0].site).toEqual({ lat: 28.99, lng: 77.02 });
  expect(createVisit.mock.calls[0][0].siteAddress).toBeUndefined();
}, 30000);

test("a customer with a saved site needs no pin; the server's refusal is shown", async () => {
  createVisit.mockRejectedValue({ response: { status: 400, data: { message: "Choose one of the customers you look after." } } });
  const screen = await render(<AssignVisitScreen navigation={navigation} route={{ params: { customerId: "k1", name: "Sharma Residence" } }} />);

  await waitFor(() => expect(screen.getByTestId("visit-site-saved")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("visit-person"));
  await fireEvent.press(screen.getByTestId("visit-person-option-e2"));
  await fireEvent.press(screen.getByTestId("visit-save"));

  await waitFor(() => expect(screen.getByText("Choose one of the customers you look after.")).toBeTruthy());
  const payload = createVisit.mock.calls[0][0];
  expect(payload).toEqual(expect.objectContaining({ customerId: "k1", saveToCustomer: false, assignedToId: "e2", purpose: "Site survey" }));
  expect(payload.site).toBeUndefined();
  expect(payload.leadId).toBeUndefined();
  expect(navigation.goBack).not.toHaveBeenCalled();
}, 30000);

test("from Site visits: choose the customer here, stand at the site ('I am here'), save the spot", async () => {
  const screen = await render(<AssignVisitScreen navigation={navigation} route={{ params: undefined }} />);

  await waitFor(() => expect(screen.getByTestId("visit-target-k2")).toBeTruthy());
  await fireEvent.changeText(screen.getByTestId("visit-target-search"), "gupta");
  expect(screen.queryByTestId("visit-target-k1")).toBeNull();
  await fireEvent.press(screen.getByTestId("visit-target-k2"));
  expect(screen.getByTestId("visit-target-change")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("visit-here"));
  await waitFor(() => expect(screen.getByText("The site is where you are now.")).toBeTruthy());
  expect(screen.getByTestId("visit-save-site")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("visit-person"));
  await fireEvent.press(screen.getByTestId("visit-person-option-e1"));
  await fireEvent.press(screen.getByTestId("visit-save"));
  await waitFor(() => expect(createVisit).toHaveBeenCalledTimes(1));
  expect(createVisit.mock.calls[0][0]).toEqual(
    expect.objectContaining({ customerId: "k2", saveToCustomer: true, site: { lat: 28.61, lng: 77.2 }, assignedToId: "e1" })
  );
}, 30000);

test("from Site visits: a new lead is picked from the server's open leads", async () => {
  const screen = await render(<AssignVisitScreen navigation={navigation} />);
  await fireEvent.press(screen.getByTestId("visit-for-lead"));
  await waitFor(() => expect(screen.getByTestId("visit-target-l1")).toBeTruthy());
  expect(screen.getByText("Meena Joshi (Joshi Traders)")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("visit-target-l1"));
  // The lead's address comes in, ready to Find.
  expect(screen.getByTestId("visit-address").props.value).toBe("Sector 5, Gurugram");
}, 30000);

test("the Assign a site visit button shows only with services.create", async () => {
  clearPermissionsCache();
  apiClient.defaults.adapter = async (config) => ({ status: 200, statusText: "200", headers: {}, config, data: { data: { role: "manager", permissions: { services: { create: true } } } } });
  const screen = await render(<AssignVisitButton navigation={navigation} params={{ customerId: "k1" }} testID="btn" />);
  await waitFor(() => expect(screen.getByTestId("btn")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("btn"));
  expect(navigation.navigate).toHaveBeenCalledWith("AssignVisit", { customerId: "k1" });

  clearPermissionsCache();
  apiClient.defaults.adapter = async (config) => ({ status: 200, statusText: "200", headers: {}, config, data: { data: { role: "sales_associate", permissions: { leads: { view: true } } } } });
  const other = await render(<AssignVisitButton navigation={navigation} testID="btn2" />);

  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(other.queryByTestId("btn2")).toBeNull();
}, 20000);
