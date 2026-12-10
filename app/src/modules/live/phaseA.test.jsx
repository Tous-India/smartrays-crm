import { fireEvent, render, waitFor } from "@testing-library/react-native";
import TeamLiveSection from "./components/TeamLiveSection";
import PersonDayScreen, { shiftDayKey } from "./screens/PersonDayScreen";
import { metaFrom, todayKey } from "./live.utils";
import { getDayTimeline } from "./api/liveApi";

jest.mock("./api/liveApi", () => ({ getDayTimeline: jest.fn() }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn() }));
jest.mock("../tracking/locationApi", () => ({ getLocationConfig: jest.fn(() => new Promise(() => {})) }));

/**
 * App redesign phase A (2026-12-10): the live list in the CRM's colours with
 * a name search and the person's details in a bottom sheet; the location
 * history steps back through earlier days.
 */
const meta = metaFrom(null);
const people = [
  { employeeId: "e1", name: "Ravi Kumar", status: "location_off", since: new Date().toISOString(), battery: 40 },
  { employeeId: "e2", name: "Sunil Yadav", status: "moving", speedKmh: 20 },
];
const live = { isLoading: false, error: null, data: { people, counts: { location_off: 1, moving: 1 } }, refetch: jest.fn() };

test("live statuses use the CRM's tones — the same colours as the website", () => {
  expect(meta.location_off).toEqual(expect.objectContaining({ tone: "danger", color: "#f04438" }));
  expect(meta.moving).toEqual(expect.objectContaining({ tone: "info", color: "#2e90fa" }));
  expect(meta.on_leave).toEqual(expect.objectContaining({ tone: "accent" }));
});

test("search by name narrows the list; a person's details open in a bottom sheet", async () => {
  const onOpenPerson = jest.fn();
  const screen = await render(<TeamLiveSection live={live} meta={meta} onOpenPerson={onOpenPerson} />);

  await fireEvent.changeText(screen.getByTestId("team-live-search"), "sunil");
  expect(screen.getAllByTestId(/^live-row-/).map((row) => row.props.testID)).toEqual(["live-row-e2"]);

  await fireEvent.changeText(screen.getByTestId("team-live-search"), "");
  await fireEvent.press(screen.getByTestId("live-row-e1"));
  expect(screen.getByText("Battery 40 %")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("team-live-open-day"));
  expect(onOpenPerson).toHaveBeenCalledWith(people[0]);
});

test("location history: ‹ goes to the day before, › never past today", async () => {
  getDayTimeline.mockResolvedValue({ data: { data: { entries: [{ at: new Date().toISOString(), status: "moving", label: "Moving" }] } } });
  const navigation = { goBack: jest.fn() };
  const screen = await render(<PersonDayScreen navigation={navigation} route={{ params: { person: people[1] } }} />);

  await waitFor(() => expect(getDayTimeline).toHaveBeenCalledWith("e2", todayKey()));
  expect(screen.getByTestId("person-day-title").props.children).toBe("Today");
  expect(screen.getByTestId("person-day-next").props.accessibilityState.disabled).toBe(true);

  await fireEvent.press(screen.getByTestId("person-day-prev"));
  await waitFor(() => expect(getDayTimeline).toHaveBeenLastCalledWith("e2", shiftDayKey(todayKey(), -1)));
  expect(screen.getByTestId("person-day-title").props.children).toBe("Yesterday");
  await waitFor(() => expect(screen.getByTestId("person-day-step-0")).toBeTruthy());

  await fireEvent.press(screen.getByTestId("person-day-next"));
  await waitFor(() => expect(screen.getByTestId("person-day-title").props.children).toBe("Today"));
});

test("shiftDayKey crosses months and years", () => {
  expect(shiftDayKey("2026-01-01", -1)).toBe("2025-12-31");
  expect(shiftDayKey("2026-02-28", 1)).toBe("2026-03-01");
});
