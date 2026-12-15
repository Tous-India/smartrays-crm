import { Linking } from "react-native";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import SiteVisitsScreen from "./screens/SiteVisitsScreen";
import SiteVisitDetailScreen from "./screens/SiteVisitDetailScreen";
import MyWorkScreen from "../field/screens/MyWorkScreen";
import FieldJobScreen from "../field/screens/FieldJobScreen";
import { recentDoneVisits } from "../field/field.utils";
import { getVisit, listVisitsForDay } from "./api/visitApi";
import { listComplaints } from "../complaints/api/complaintApi";
import { listServices } from "../services/api/serviceApi";
import apiClient from "../../api/apiClient";
import useSessionStore from "../../store/sessionStore";
import { clearPermissionsCache } from "../../hooks/useMyPermissions";

jest.mock("./api/visitApi", () => ({ listVisitsForDay: jest.fn(), getVisit: jest.fn(), arriveAtVisit: jest.fn() }));
jest.mock("../complaints/api/complaintApi", () => ({ listComplaints: jest.fn(), changeComplaintStatus: jest.fn() }));
jest.mock("../services/api/serviceApi", () => ({ listServices: jest.fn(), setServiceStatus: jest.fn() }));
jest.mock("../../api/apiClient", () => ({ __esModule: true, default: { get: jest.fn() } }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn() }));

/**
 * Visits for a new lead (2026-12-11): the server names the lead in `target`
 * and fills `customer` with the lead's name and `_id: null`. The app shows
 * the lead's name with a "New lead" tag, never opens a customer page for it,
 * and offers the site survey once the visit is done.
 */
const ok = (data) => Promise.resolve({ data: { data } });
const navigation = { goBack: jest.fn(), navigate: jest.fn() };
const at = (h, m) => new Date(2026, 11, 11, h, m).toISOString();

const LEAD_VISIT = {
  _id: "v9",
  serviceId: "s9",
  status: "verified",
  kind: "lead",
  target: { kind: "lead", _id: "l7", name: "Kapoor Farmhouse", phone: "98110 22222" },
  lead: { _id: "l7", name: "Mr Kapoor", companyName: "Kapoor Farmhouse", phone: "98110 22222" },
  customer: { _id: null, companyName: "Kapoor Farmhouse", phone: "98110 22222" },
  assignee: { _id: "u1", name: "Suresh" },
  siteAddress: "Sohna Road",
  arrival: { at: at(10, 0) },
  completion: { at: at(10, 40) },
  photos: [],
};
const CUSTOMER_VISIT = {
  _id: "v1",
  status: "at_site",
  kind: "customer",
  target: { kind: "customer", _id: "c1", name: "Sharma Residence", phone: "98100 12345" },
  lead: null,
  customer: { _id: "c1", companyName: "Sharma Residence", phone: "98100 12345" },
  assignee: { _id: "u2", name: "Ravi" },
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  useSessionStore.setState({ user: { _id: "u1", name: "Suresh", role: "employee" } });
  // 2026-12-11 (app parity B2): Site visits asks for permissions (the Assign button).
  apiClient.get.mockReturnValue(ok({ role: "employee", permissions: {} }));
});

test("the day's list: the lead's name with a New lead tag; customers have none", async () => {
  listVisitsForDay.mockReturnValue(ok([LEAD_VISIT, CUSTOMER_VISIT]));
  const screen = await render(<SiteVisitsScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByText("Kapoor Farmhouse")).toBeTruthy());
  expect(screen.getByTestId("visit-lead-v9")).toBeTruthy();
  expect(screen.getByText("New lead / नया लीड")).toBeTruthy();
  expect(screen.queryByTestId("visit-lead-v1")).toBeNull();
});

test("a lead visit opens the lead (never a customer page) and offers the site survey once done", async () => {
  getVisit.mockReturnValue(ok(LEAD_VISIT));
  const screen = await render(<SiteVisitDetailScreen navigation={navigation} route={{ params: { visitId: "v9" } }} />);

  await waitFor(() => expect(screen.getByTestId("site-visit-lead")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("site-visit-open-target"));
  expect(navigation.navigate).toHaveBeenCalledWith("LeadDetail", { leadId: "l7" });
  expect(navigation.navigate).not.toHaveBeenCalledWith("CustomerDetail", expect.anything());

  await fireEvent.press(screen.getByTestId("site-visit-survey"));
  expect(navigation.navigate).toHaveBeenLastCalledWith("SiteSurvey", {
    visitId: "v9",
    leadId: "l7",
    customerId: undefined,
    name: "Kapoor Farmhouse",
    phone: "98110 22222",
    address: "Sohna Road",
  });
});

test("a visit not done yet has no survey button; a customer visit opens the customer", async () => {
  getVisit.mockReturnValue(ok(CUSTOMER_VISIT));
  const screen = await render(<SiteVisitDetailScreen navigation={navigation} route={{ params: { visitId: "v1" } }} />);

  await waitFor(() => expect(screen.getByTestId("site-visit-open-target")).toBeTruthy());
  expect(screen.queryByTestId("site-visit-survey")).toBeNull();
  expect(screen.queryByTestId("site-visit-lead")).toBeNull();
  await fireEvent.press(screen.getByTestId("site-visit-open-target"));
  expect(navigation.navigate).toHaveBeenCalledWith("CustomerDetail", { customerId: "c1" });
});

test("My Work: an arrived lead visit is tagged and has the survey; a visit done lately stays listed for its survey", async () => {
  // An earlier test's person had no services permission.
  clearPermissionsCache();
  listComplaints.mockReturnValue(ok([]));
  listServices.mockReturnValue(ok([{ _id: "s5", title: "Site visit", assignedToId: "u1", status: "todo", dueDate: "2026-12-11" }]));
  const now = Date.now();
  const arrived = { ...LEAD_VISIT, _id: "v5", serviceId: "s5", completion: null, arrival: { at: new Date(now - 600000).toISOString() } };
  const doneToday = { ...LEAD_VISIT, completion: { at: new Date(now - 3600000).toISOString() } };
  const doneLongAgo = { ...LEAD_VISIT, _id: "v0", completion: { at: new Date(now - 10 * 86400000).toISOString() } };
  apiClient.get.mockReturnValue(ok([arrived, doneToday, doneLongAgo]));

  // The job's own screen (review 12 Dec): the lead tag and the survey.
  const job = await render(<FieldJobScreen navigation={navigation} route={{ params: { jobKey: "visit-v5" } }} />);
  await waitFor(() => expect(job.getByTestId("job-visit-v5")).toBeTruthy());
  expect(job.getByTestId("job-lead-visit-v5")).toBeTruthy();

  await fireEvent.press(job.getByTestId("job-survey-visit-v5"));
  expect(navigation.navigate).toHaveBeenLastCalledWith("SiteSurvey", expect.objectContaining({ visitId: "v5", leadId: "l7" }));

  const screen = await render(<MyWorkScreen navigation={navigation} />);
  await waitFor(() => expect(screen.getByTestId("job-row-visit-v5")).toBeTruthy());

  expect(screen.getByTestId("done-visit-v9")).toBeTruthy();
  expect(screen.queryByTestId("done-visit-v0")).toBeNull();
  await fireEvent.press(screen.getByTestId("done-visit-survey-v9"));
  expect(navigation.navigate).toHaveBeenLastCalledWith("SiteSurvey", expect.objectContaining({ visitId: "v9", leadId: "l7" }));
});

test("recently done visits: mine only, newest first", () => {
  const now = new Date(2026, 11, 11, 18, 0);
  const done = (id, hoursAgo, assignee = "u1") => ({ _id: id, assignee: { _id: assignee }, completion: { at: new Date(now.getTime() - hoursAgo * 3600000).toISOString() } });
  const rows = recentDoneVisits([done("a", 30), done("b", 2), done("c", 1, "u2"), done("d", 100), { _id: "e" }], "u1", now);
  expect(rows.map((visit) => visit._id)).toEqual(["b", "a"]);
});
