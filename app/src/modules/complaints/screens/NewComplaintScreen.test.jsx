import { fireEvent, render, waitFor } from "@testing-library/react-native";
import NewComplaintScreen from "./NewComplaintScreen";
import ComplaintsScreen from "./ComplaintsScreen";
import { createComplaint, listComplaints, searchComplaintCustomers } from "../api/complaintApi";
import { canAddComplaint, complaintSourceLabel } from "../complaints.utils";
import useSessionStore from "../../../store/sessionStore";
import { localizeNotification } from "../../../i18n/serverNotifications";
import { hideFeedback } from "../../../feedback/feedback";

jest.mock("../api/complaintApi", () => ({ createComplaint: jest.fn(), searchComplaintCustomers: jest.fn(), listComplaints: jest.fn() }));
jest.mock("../../../hooks/useMyPermissions", () => ({ __esModule: true, default: () => ({ permissions: {} }), can: () => false }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn() }));

/**
 * New complaint from the staff side (2026-12-11): admin and the Service
 * department; the source is required; a customer from the list or a typed
 * name; one Idempotency-Key. The list shows each complaint's source (old
 * ones have none and show nothing).
 */
const ok = (data) => Promise.resolve({ data: { data } });
const navigation = { goBack: jest.fn(), navigate: jest.fn() };

jest.setTimeout(30000);

beforeEach(() => {
  jest.clearAllMocks();
  hideFeedback();
  useSessionStore.setState({ user: { _id: "u1", name: "Neha", role: "employee", department: "service" } });
  createComplaint.mockReturnValue(ok({ _id: "t9", number: 1009, complaintSource: "customer_call" }));
  searchComplaintCustomers.mockReturnValue(ok([{ _id: "c1", companyName: "Sharma Residence" }]));
});

test("who may add one: the admin or the Service department", () => {
  expect(canAddComplaint({ role: "admin" })).toBe(true);
  expect(canAddComplaint({ role: "employee", department: "service" })).toBe(true);
  expect(canAddComplaint({ role: "manager", department: "sales" })).toBe(false);
  expect(canAddComplaint(null)).toBe(false);
  expect(complaintSourceLabel(undefined)).toBeNull();
  expect(complaintSourceLabel("self_observed")).toBe("Self observed");
});

test("checks first, then sends the source, the customer picked from the list and the problem, with one key", async () => {
  const screen = await render(<NewComplaintScreen navigation={navigation} />);

  await fireEvent.press(screen.getByTestId("new-complaint-save"));
  expect(createComplaint).not.toHaveBeenCalled();
  expect(screen.getByText("Choose how the complaint came in.")).toBeTruthy();
  expect(screen.getByText("Pick the customer, or type a name.")).toBeTruthy();
  expect(screen.getByText("Please describe the problem.")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("new-complaint-source-customer_call"));
  await fireEvent.changeText(screen.getByTestId("new-complaint-search"), "Shar");
  await waitFor(() => expect(screen.getByTestId("new-complaint-option-c1")).toBeTruthy());
  expect(searchComplaintCustomers).toHaveBeenCalledWith("Shar");
  await fireEvent.press(screen.getByTestId("new-complaint-option-c1"));
  expect(screen.getByTestId("new-complaint-customer")).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId("new-complaint-phone"), "98100 12345");
  await fireEvent.changeText(screen.getByTestId("new-complaint-description"), "Inverter shows a red light");

  createComplaint.mockRejectedValueOnce(Object.assign(new Error("Network Error"), { request: {} }));
  await fireEvent.press(screen.getByTestId("new-complaint-save"));
  await waitFor(() => expect(screen.getByTestId("new-complaint-error")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("new-complaint-save"));
  await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());

  expect(createComplaint.mock.calls[1][0]).toEqual({
    complaintSource: "customer_call",
    customerId: "c1",
    contactPhone: "98100 12345",
    description: "Inverter shows a red light",
  });
  expect(createComplaint.mock.calls[1][1].requestKey).toBe(createComplaint.mock.calls[0][1].requestKey);
});

test("someone not yet a customer: their typed name goes as the company name", async () => {
  const screen = await render(<NewComplaintScreen navigation={navigation} />);
  await fireEvent.press(screen.getByTestId("new-complaint-source-self_observed"));
  await fireEvent.changeText(screen.getByTestId("new-complaint-name"), "Gupta household");
  await fireEvent.changeText(screen.getByTestId("new-complaint-description"), "Panel cracked on the roof");
  await fireEvent.press(screen.getByTestId("new-complaint-save"));
  await waitFor(() => expect(createComplaint).toHaveBeenCalled());
  expect(createComplaint.mock.calls[0][0]).toEqual({ complaintSource: "self_observed", companyName: "Gupta household", description: "Panel cracked on the roof" });
});

test("anyone else is told, and never sees the form", async () => {
  useSessionStore.setState({ user: { _id: "u2", role: "employee", department: "sales" } });
  const screen = await render(<NewComplaintScreen navigation={navigation} />);
  expect(screen.queryByTestId("new-complaint-save")).toBeNull();
  expect(screen.getByText("Only the admin or the Service department can add a complaint.")).toBeTruthy();
});

test("the list: New complaint for the Service department, and each complaint's source (none for old ones)", async () => {
  listComplaints.mockReturnValue(
    ok([
      { _id: "t1", number: 1001, status: "assigned", contactName: "A", contactPhone: "1", description: "x", createdAt: new Date().toISOString(), complaintSource: "customer_call" },
      { _id: "t2", number: 1002, status: "assigned", contactName: "B", contactPhone: "2", description: "y", createdAt: new Date().toISOString() },
    ])
  );
  const screen = await render(<ComplaintsScreen navigation={navigation} />);
  await waitFor(() => expect(screen.getByTestId("complaint-row-t1")).toBeTruthy());
  expect(screen.getByTestId("complaint-source-t1")).toBeTruthy();
  expect(screen.getByText("Customer call")).toBeTruthy();
  expect(screen.queryByTestId("complaint-source-t2")).toBeNull();
  await fireEvent.press(screen.getByTestId("complaint-new"));
  expect(navigation.navigate).toHaveBeenCalledWith("NewComplaint");
});

test("the staff complaint notification reads in Hindi with its source", () => {
  const { setLanguageNow } = require("../../../i18n");
  setLanguageNow("hi");
  try {
    const shown = localizeNotification({ title: "x", body: "New complaint 1009 from Sharma Residence (Customer call, added by Neha): Inverter red light" });
    expect(shown.body).toBe("Sharma Residence से नई शिकायत 1009 (ग्राहक का फ़ोन, Neha ने जोड़ी): Inverter red light");
  } finally {
    setLanguageNow("en");
  }
});
