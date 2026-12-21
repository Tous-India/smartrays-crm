import { render, waitFor } from "@testing-library/react-native";
import WhoIsOffCard from "./WhoIsOffCard";
import { getWhoIsOff } from "../../leave/api/leaveApi";
import { addDays, indiaToday, rangeText, shortDate, splitWhoIsOff, todayLabel } from "../whoIsOff.utils";

/** "On leave today" on Home (21 Dec 2026): approved leave only, hidden when nobody is off. */
jest.mock("../../leave/api/leaveApi", () => ({ getWhoIsOff: jest.fn() }));

const today = indiaToday();
const reply = (people) => Promise.resolve({ data: { data: { people } } });

beforeEach(() => getWhoIsOff.mockReset());

test("today's people with 'till' / half day labels and later this week", async () => {
  getWhoIsOff.mockReturnValue(reply([
    { userId: "a", name: "Asha Rao", designation: "Engineer", from: today, to: addDays(today, 2), kind: "full" },
    { userId: "b", name: "Bilal Khan", department: "Sales", from: today, to: today, kind: "half" },
    { userId: "c", name: "Chitra N", from: addDays(today, 3), to: addDays(today, 3), kind: "short" },
  ]));
  const screen = await render(<WhoIsOffCard />);
  await waitFor(() => expect(screen.getByTestId("who-is-off-card")).toBeTruthy());

  expect(getWhoIsOff).toHaveBeenCalledWith(today, addDays(today, 6));
  expect(screen.getByTestId("who-is-off-today-a-label").props.children).toBe(`till ${shortDate(addDays(today, 2))}`);
  expect(screen.getByTestId("who-is-off-today-b-label").props.children).toBe("Half day");
  expect(screen.getByTestId("who-is-off-week-c-label").props.children).toContain("Short leave");
  expect(screen.getByText("Asha Rao")).toBeTruthy();
  expect(screen.getByText("Sales")).toBeTruthy();
});

test("nobody today but someone later: says everyone is in", async () => {
  getWhoIsOff.mockReturnValue(reply([{ userId: "c", name: "Chitra N", from: addDays(today, 1), to: addDays(today, 1), kind: "full" }]));
  const screen = await render(<WhoIsOffCard />);
  await waitFor(() => expect(screen.getByTestId("who-is-off-nobody-today")).toBeTruthy());
  expect(screen.getByTestId("who-is-off-week")).toBeTruthy();
});

test("hidden when nobody is off, and on an error", async () => {
  getWhoIsOff.mockReturnValue(reply([]));
  const empty = await render(<WhoIsOffCard />);
  await waitFor(() => expect(getWhoIsOff).toHaveBeenCalled());
  expect(empty.queryByTestId("who-is-off-card")).toBeNull();

  getWhoIsOff.mockReset();
  getWhoIsOff.mockReturnValue(Promise.reject(new Error("offline")));
  const failed = await render(<WhoIsOffCard />);
  await waitFor(() => expect(getWhoIsOff).toHaveBeenCalled());
  expect(failed.queryByTestId("who-is-off-card")).toBeNull();
});

test("utils: split, labels, ranges", () => {
  const day = "2026-12-22";
  const people = [{ from: day, to: "2026-12-23" }, { from: "2026-12-24", to: "2026-12-24" }];
  expect(splitWhoIsOff(people, day).today).toHaveLength(1);
  expect(splitWhoIsOff(people, day).later).toHaveLength(1);
  expect(todayLabel({ kind: "full", to: "2026-12-23" }, day)).toEqual({ text: "till {date}", params: { date: "23 Dec" } });
  expect(todayLabel({ kind: "full", to: day }, day)).toEqual({ text: "Today" });
  expect(todayLabel({ kind: "short", to: day }, day)).toEqual({ text: "Short leave" });
  expect(rangeText({ from: day, to: day })).toBe("Tue 22 Dec");
  expect(rangeText({ from: day, to: "2026-12-24" })).toBe("Tue 22 – Thu 24 Dec");
  expect(indiaToday(new Date("2026-12-21T19:00:00Z"))).toBe("2026-12-22");
});
