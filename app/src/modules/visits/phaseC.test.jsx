import { Linking } from "react-native";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import SiteVisitsScreen from "./screens/SiteVisitsScreen";
import SiteVisitDetailScreen from "./screens/SiteVisitDetailScreen";
import { addDaysToKey } from "../../components/DayBar";
import { getVisit, listVisitsForDay } from "./api/visitApi";
import { todayKey } from "../live/live.utils";

jest.mock("./api/visitApi", () => ({ listVisitsForDay: jest.fn(), getVisit: jest.fn() }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn() }));

/**
 * App redesign phase C (2026-12-10): the office's view of the day's site
 * visits, problems first, and one visit's proof.
 */
const navigation = { goBack: jest.fn(), navigate: jest.fn() };
const at = (h, m) => new Date(2026, 11, 10, h, m).toISOString();
const VISITS = [
  { _id: "v1", status: "verified", customer: { companyName: "Sharma Residence", phone: "98100 12345" }, assignee: { name: "Suresh" }, arrival: { at: at(10, 5) }, minutesOnSite: 42, photoCount: 3 },
  { _id: "v2", status: "not_at_site", customer: { companyName: "Gupta Mills", phone: null }, assignee: { name: "Ravi" } },
  { _id: "v3", status: "at_site", customer: { companyName: "Joshi Traders" }, assignee: { name: "Deepak" }, arrival: { at: at(11, 0) } },
  { _id: "v4", status: "verified", customer: { companyName: "Mehta Farm" }, assignee: { name: "Suresh" } },
];

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  listVisitsForDay.mockResolvedValue({ data: { data: VISITS } });
});

test("days step back and forward by the calendar", () => {
  expect(addDaysToKey("2026-03-01", -1)).toBe("2026-02-28");
  expect(addDaysToKey("2026-12-31", 1)).toBe("2027-01-01");
});

test("the day's visits: problems first, counts filter, search, other days", async () => {
  const screen = await render(<SiteVisitsScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByTestId("visit-row-v1")).toBeTruthy());
  expect(listVisitsForDay).toHaveBeenCalledWith(todayKey());
  expect(screen.getAllByTestId(/^visit-row-/).map((row) => row.props.testID)).toEqual(["visit-row-v2", "visit-row-v3", "visit-row-v1", "visit-row-v4"]);
  expect(screen.getByText("Suresh · arrived 10:05 AM · 42 min on site · 3 photos")).toBeTruthy();
  expect(screen.queryByTestId("visit-call-v2")).toBeNull();

  await fireEvent.press(screen.getByTestId("visits-count-verified"));
  expect(screen.getAllByTestId(/^visit-row-/).length).toBe(2);
  await fireEvent.press(screen.getByTestId("visits-count-verified"));
  expect(screen.getAllByTestId(/^visit-row-/).length).toBe(4);

  await fireEvent.changeText(screen.getByTestId("visits-search"), "gupta");
  expect(screen.getAllByTestId(/^visit-row-/).map((row) => row.props.testID)).toEqual(["visit-row-v2"]);

  await fireEvent.press(screen.getByTestId("visit-row-v2"));
  expect(navigation.navigate).toHaveBeenCalledWith("SiteVisitDetail", { visitId: "v2" });

  await fireEvent.press(screen.getByTestId("visits-day-prev"));
  await waitFor(() => expect(listVisitsForDay).toHaveBeenLastCalledWith(addDaysToKey(todayKey(), -1)));
});

test("one visit: arrival and done with their distance, time on site, when it left, and the photos", async () => {
  getVisit.mockResolvedValue({
    data: {
      data: {
        _id: "v9",
        status: "left_early",
        purpose: "Site survey",
        dueDate: "2026-12-10",
        customer: { companyName: "Gupta Mills", phone: "98765 43210" },
        assignee: { name: "Ravi" },
        arrival: { at: at(10, 0), distanceMeters: 35 },
        completion: null,
        leftAt: at(10, 20),
        photos: [{ _id: "p1", url: "https://img.example.test/p1.jpg", takenAt: at(10, 10), distanceMeters: 40 }],
      },
    },
  });
  const screen = await render(<SiteVisitDetailScreen navigation={navigation} route={{ params: { visitId: "v9" } }} />);

  await waitFor(() => expect(screen.getByText("Gupta Mills")).toBeTruthy());
  expect(screen.getByText("Left early")).toBeTruthy();
  expect(screen.getByText("10:00 AM · 35 m from the site")).toBeTruthy();
  expect(screen.getByText("Not yet")).toBeTruthy();
  expect(screen.getByText("10:20 AM")).toBeTruthy();
  expect(screen.getByText("Site photos (1)")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("site-visit-photo-0"));
  expect(Linking.openURL).toHaveBeenCalledWith("https://img.example.test/p1.jpg");
  await fireEvent.press(screen.getByTestId("site-visit-call"));
  expect(Linking.openURL).toHaveBeenCalledWith("tel:9876543210");
});
