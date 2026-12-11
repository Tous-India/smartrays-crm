import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import SiteSurveyScreen from "./screens/SiteSurveyScreen";
import SurveyList from "./components/SurveyList";
import { createSiteSurvey, getSiteSurvey, listSiteSurveys, removeSurveyRoofPhoto, updateSiteSurvey } from "./api/siteSurveyApi";
import { both, emptyForm, surveyPayload, surveyTargetOfVisit, validateSurvey } from "./survey.utils";
import useSessionStore from "../../store/sessionStore";
import { hideFeedback, useFeedbackStore } from "../../feedback/feedback";

jest.mock("./api/siteSurveyApi", () => ({
  listSiteSurveys: jest.fn(),
  getSiteSurvey: jest.fn(),
  createSiteSurvey: jest.fn(),
  updateSiteSurvey: jest.fn(),
  removeSurveyRoofPhoto: jest.fn(),
}));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn(), useIsFocused: () => true }));
// The full-screen camera: under Jest, pressing it "takes" the photo.
jest.mock("../field/components/TapCamera", () => {
  const { Pressable } = require("react-native");
  return ({ onPhoto, testID }) => <Pressable testID={testID} onPress={() => onPhoto({ uri: "file:///roof.jpg" })} />;
});

/**
 * The site survey (2026-12-11): English and Hindi on every question, big
 * choices, Hybrid questions only for Hybrid, "same as billing", a roof photo
 * from the camera, checks before sending, and one Idempotency-Key per new
 * survey.
 */
const ok = (data) => Promise.resolve({ data: { data } });
const navigation = { goBack: jest.fn(), navigate: jest.fn() };

const SAVED = {
  _id: "s1",
  kind: "lead",
  leadId: "l1",
  customerId: null,
  visitId: "v1",
  target: { kind: "lead", _id: "l1", name: "Verma Villa" },
  surveyDate: "2026-12-10T00:00:00.000Z",
  sanctionedLoadKw: 5,
  systemType: "on_grid",
  backupRequired: null,
  batteryType: null,
  criticalLoad: null,
  customerName: "Mr Verma",
  email: null,
  mobile: "9810012345",
  mobile2: null,
  billingAddress: "12 Model Town",
  shippingSameAsBilling: true,
  shippingAddress: "12 Model Town",
  areaAvailable: "800 sq ft",
  proposedCapacityKw: 5,
  netMeterRequired: true,
  discom: "uhbvn",
  discomOther: null,
  plantType: "domestic",
  specialInstruction: null,
  roofPhoto: { url: "https://signed.test/roof" },
  createdBy: { _id: "u1", name: "Ravi" },
  canEdit: true,
};

jest.setTimeout(30000);

beforeEach(() => {
  jest.clearAllMocks();
  hideFeedback();
  useSessionStore.setState({ user: { _id: "u1", name: "Ravi", role: "employee" } });
  listSiteSurveys.mockReturnValue(ok([]));
  createSiteSurvey.mockReturnValue(ok({ ...SAVED }));
  updateSiteSurvey.mockReturnValue(ok({ ...SAVED }));
});

describe("survey rules", () => {
  test("every label in both languages, one word when they are the same", () => {
    expect(both("Sanctioned load (kW)")).toBe("Sanctioned load (kW) / स्वीकृत लोड (kW)");
    expect(both("UHBVN")).toBe("UHBVN");
  });

  test("required answers, the Hybrid pair, the Discom name and the phone are checked", () => {
    const form = { ...emptyForm(), surveyDate: new Date(2026, 11, 11) };
    expect(Object.keys(validateSurvey(form)).sort()).toEqual(["billingAddress", "mobile", "proposedCapacityKw", "sanctionedLoadKw", "systemType"]);

    const filled = { ...form, sanctionedLoadKw: "5", systemType: "hybrid", mobile: "98100 12345", billingAddress: "Model Town", proposedCapacityKw: "4.5", discom: "other" };
    expect(Object.keys(validateSurvey(filled)).sort()).toEqual(["backupRequired", "batteryType", "discomOther"]);
    expect(validateSurvey({ ...filled, backupRequired: false, batteryType: "lithium", discomOther: "PSPCL" })).toEqual({});
    expect(validateSurvey({ ...filled, backupRequired: false, batteryType: "lithium", discomOther: "x", mobile: "12345" }).mobile).toBe("Write a mobile number of 10 digits");
    expect(validateSurvey({ ...filled, sanctionedLoadKw: "five" }).sanctionedLoadKw).toBe("Write a number, like 5 or 7.5");
  });

  test("the payload drops Hybrid answers for other systems and the shipping address when same as billing", () => {
    const payload = surveyPayload({
      ...emptyForm(),
      surveyDate: new Date(2026, 11, 11),
      sanctionedLoadKw: " 5 ",
      systemType: "on_grid",
      backupRequired: true,
      batteryType: "lithium",
      criticalLoad: "fans",
      mobile: "9810012345",
      billingAddress: " Model Town ",
      shippingSameAsBilling: true,
      shippingAddress: "Somewhere else",
      proposedCapacityKw: "4.5",
      discom: "uhbvn",
      discomOther: "ignored",
    });
    expect(payload).toMatchObject({
      surveyDate: "2026-12-11",
      sanctionedLoadKw: 5,
      backupRequired: null,
      batteryType: null,
      criticalLoad: "",
      billingAddress: "Model Town",
      shippingSameAsBilling: true,
      shippingAddress: "",
      proposedCapacityKw: 4.5,
      discomOther: "",
    });
  });

  test("a lead visit's survey goes on the lead, never on customer._id (which is null)", () => {
    const leadVisit = { _id: "v1", kind: "lead", target: { kind: "lead", _id: "l1", name: "Verma Villa", phone: "98100" }, customer: { _id: null, companyName: "Verma Villa" }, siteAddress: "Model Town" };
    expect(surveyTargetOfVisit(leadVisit)).toEqual({ leadId: "l1", customerId: undefined, name: "Verma Villa", phone: "98100", address: "Model Town" });
    const oldCustomerVisit = { _id: "v2", customer: { _id: "c1", companyName: "Gupta Mills", phone: "98" } };
    expect(surveyTargetOfVisit(oldCustomerVisit)).toMatchObject({ customerId: "c1", leadId: undefined, name: "Gupta Mills" });
  });
});

async function fillRequired(screen) {
  await fireEvent.changeText(screen.getByTestId("survey-sanctionedLoadKw"), "5");
  await fireEvent.changeText(screen.getByTestId("survey-billingAddress"), "12 Model Town");
  await fireEvent.changeText(screen.getByTestId("survey-proposedCapacityKw"), "4.5");
}

test("from a visit: a new survey with both languages, Hybrid questions only for Hybrid, checks, photo and one Idempotency-Key", async () => {
  const route = { params: { visitId: "v1", leadId: "l1", name: "Verma Villa", phone: "98100 12345", address: "Model Town" } };
  const screen = await render(<SiteSurveyScreen navigation={navigation} route={route} />);

  await waitFor(() => expect(screen.getByTestId("survey-save")).toBeTruthy());
  expect(listSiteSurveys).toHaveBeenCalledWith({ visitId: "v1" });
  expect(screen.getByText("Sanctioned load (kW) / स्वीकृत लोड (kW) *")).toBeTruthy();
  expect(screen.getByText("स्वीकृत लोड (kW)", { exact: false })).toBeTruthy();
  // Name and phone come from the visit.
  expect(screen.getByTestId("survey-customerName").props.value).toBe("Verma Villa");
  expect(screen.getByTestId("survey-mobile").props.value).toBe("98100 12345");

  // Nothing filled: no request, the red lines say what is missing.
  await fireEvent.press(screen.getByTestId("survey-save"));
  expect(createSiteSurvey).not.toHaveBeenCalled();
  expect(screen.getByTestId("survey-systemType-error")).toBeTruthy();
  expect(screen.getAllByText("Fill this in / यह भरें").length).toBe(2);

  expect(screen.queryByTestId("survey-hybrid")).toBeNull();
  await fireEvent.press(screen.getByTestId("survey-systemType-hybrid"));
  expect(screen.getByTestId("survey-hybrid")).toBeTruthy();
  await fillRequired(screen);
  await fireEvent.press(screen.getByTestId("survey-save"));
  expect(createSiteSurvey).not.toHaveBeenCalled();
  expect(screen.getByTestId("survey-backupRequired-error")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("survey-backupRequired-true"));
  await fireEvent.press(screen.getByTestId("survey-batteryType-lithium"));
  // "Same as billing" hides the shipping address.
  expect(screen.getByTestId("survey-shippingAddress")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("survey-shippingSameAsBilling"));
  expect(screen.queryByTestId("survey-shippingAddress")).toBeNull();
  // Discom "Others" asks for its name.
  await fireEvent.press(screen.getByTestId("survey-discom-other"));
  await fireEvent.changeText(screen.getByTestId("survey-discomOther"), "PSPCL");

  // The roof photo from the in-app camera.
  await fireEvent.press(screen.getByTestId("survey-take-photo"));
  await fireEvent.press(screen.getByTestId("survey-camera"));
  expect(screen.getByTestId("survey-roof-photo").props.source).toEqual({ uri: "file:///roof.jpg" });

  createSiteSurvey.mockRejectedValueOnce(Object.assign(new Error("Network Error"), { request: {} }));
  await fireEvent.press(screen.getByTestId("survey-save"));
  await waitFor(() => expect(screen.getByTestId("survey-error")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("survey-save"));
  await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());

  expect(createSiteSurvey).toHaveBeenCalledTimes(2);
  const [fields, options] = createSiteSurvey.mock.calls[1];
  expect(fields).toMatchObject({
    leadId: "l1",
    visitId: "v1",
    systemType: "hybrid",
    backupRequired: true,
    batteryType: "lithium",
    sanctionedLoadKw: 5,
    proposedCapacityKw: 4.5,
    shippingSameAsBilling: true,
    discom: "other",
    discomOther: "PSPCL",
    mobile: "98100 12345",
  });
  expect(fields).not.toHaveProperty("customerId");
  expect(options.photoUri).toBe("file:///roof.jpg");
  // The retry reuses the same key, so the server can never make two.
  expect(options.requestKey).toBeTruthy();
  expect(createSiteSurvey.mock.calls[0][1].requestKey).toBe(options.requestKey);
  await waitFor(() => expect(useFeedbackStore.getState().current).toMatchObject({ kind: "done" }));
});

test("from a visit that already has a survey: opens it, saves the change with PATCH", async () => {
  listSiteSurveys.mockReturnValue(ok([SAVED]));
  const screen = await render(<SiteSurveyScreen navigation={navigation} route={{ params: { visitId: "v1", leadId: "l1" } }} />);

  await waitFor(() => expect(screen.getByTestId("survey-sanctionedLoadKw").props.value).toBe("5"));
  expect(screen.getByTestId("survey-roof-photo").props.source).toEqual({ uri: "https://signed.test/roof" });
  expect(screen.getByTestId("survey-systemType-on_grid").props.accessibilityState.selected).toBe(true);

  await fireEvent.changeText(screen.getByTestId("survey-proposedCapacityKw"), "6");
  await fireEvent.press(screen.getByTestId("survey-save"));
  await waitFor(() => expect(updateSiteSurvey).toHaveBeenCalled());
  expect(createSiteSurvey).not.toHaveBeenCalled();
  expect(updateSiteSurvey.mock.calls[0][0]).toBe("s1");
  expect(updateSiteSurvey.mock.calls[0][1]).toMatchObject({ proposedCapacityKw: 6, discom: "uhbvn", plantType: "domestic" });
  expect(updateSiteSurvey.mock.calls[0][2]).toEqual({ photoUri: null });
});

test("a saved photo can be removed", async () => {
  getSiteSurvey.mockReturnValue(ok(SAVED));
  removeSurveyRoofPhoto.mockReturnValue(ok({ ...SAVED, roofPhoto: null }));
  const screen = await render(<SiteSurveyScreen navigation={navigation} route={{ params: { surveyId: "s1" } }} />);

  await waitFor(() => expect(screen.getByTestId("survey-remove-photo")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("survey-remove-photo"));
  await waitFor(() => expect(screen.queryByTestId("survey-roof-photo")).toBeNull());
  expect(removeSurveyRoofPhoto).toHaveBeenCalledWith("s1");
});

test("read only when the server says canEdit: false", async () => {
  getSiteSurvey.mockReturnValue(ok({ ...SAVED, canEdit: false }));
  const screen = await render(<SiteSurveyScreen navigation={navigation} route={{ params: { surveyId: "s1" } }} />);

  await waitFor(() => expect(screen.getByTestId("survey-read-only")).toBeTruthy());
  expect(screen.queryByTestId("survey-save")).toBeNull();
  expect(screen.queryByTestId("survey-take-photo")).toBeNull();
  expect(screen.getByTestId("survey-mobile").props.editable).toBe(false);
});

test("a lead's surveys: listed, opened by id; New survey only for the admin and managers", async () => {
  listSiteSurveys.mockReturnValue(ok([SAVED]));
  const target = { leadId: "l1", name: "Verma Villa", phone: "98100", address: "Model Town" };
  const screen = await render(<SurveyList target={target} navigation={navigation} testID="lead-surveys" />);

  await waitFor(() => expect(screen.getByTestId("lead-surveys-row-s1")).toBeTruthy());
  expect(listSiteSurveys).toHaveBeenCalledWith({ leadId: "l1" });
  expect(screen.getByText("10 Dec 2026 · On-grid / ऑन-ग्रिड")).toBeTruthy();
  expect(screen.queryByTestId("lead-surveys-new")).toBeNull();
  await fireEvent.press(screen.getByTestId("lead-surveys-row-s1"));
  expect(navigation.navigate).toHaveBeenCalledWith("SiteSurvey", { surveyId: "s1" });

  await act(async () => useSessionStore.setState({ user: { _id: "m1", role: "manager" } }));
  const again = await render(<SurveyList target={target} navigation={navigation} testID="lead-surveys" />);
  await waitFor(() => expect(again.getByTestId("lead-surveys-new")).toBeTruthy());
  await fireEvent.press(again.getByTestId("lead-surveys-new"));
  expect(navigation.navigate).toHaveBeenLastCalledWith("SiteSurvey", { leadId: "l1", name: "Verma Villa", phone: "98100", address: "Model Town" });
});
