import { useState } from "react";
import { fireEvent, render } from "@testing-library/react-native";
import DateTimeField from "./DateTimeField";
import DateField from "./DateField";
import TimeField from "../modules/leave/components/TimeField";
import { setLanguageNow } from "../i18n";

// The phone's dialog: "pick" 20 Dec 2026 (date) / 16:30 (time), or cancel.
jest.mock("@react-native-community/datetimepicker", () => {
  const React = require("react");
  const { Pressable, View } = require("react-native");
  return function MockPicker(props) {
    global.pickerRenders = [...(global.pickerRenders || []), props];
    const picked = props.mode === "time" ? new Date(2026, 11, 20, 16, 30) : new Date(2026, 11, 20, 13, 5);
    return React.createElement(
      View,
      null,
      React.createElement(Pressable, { testID: `picker-${props.mode}`, onPress: () => props.onValueChange({ nativeEvent: {} }, picked) }),
      React.createElement(Pressable, { testID: `picker-${props.mode}-cancel`, onPress: () => props.onDismiss() })
    );
  };
});

beforeEach(() => {
  setLanguageNow("en");
  global.pickerRenders = [];
});

function Harness({ onState, alwaysShowTime }) {
  const [day, setDay] = useState(null);
  const [time, setTime] = useState("");
  onState?.({ day, time });
  return (
    <DateTimeField
      dateLabel="Follow-up date"
      timeLabel="Time"
      day={day}
      time={time}
      onDayChange={setDay}
      onTimeChange={setTime}
      alwaysShowTime={alwaysShowTime}
      testID="f"
    />
  );
}

/** Client bug (14 Dec 2026): a follow-up's date and time must be exactly what was picked. */
describe("DateTimeField", () => {
  test("the date dialog's OK opens the time dialog; both values are shown and kept", async () => {
    let state;
    const screen = await render(<Harness onState={(next) => (state = next)} />);
    expect(screen.queryByTestId("f-time")).toBeNull();

    await fireEvent.press(screen.getByTestId("f-date"));
    await fireEvent.press(screen.getByTestId("picker-date"));
    // Day at local midnight; the time dialog is up by itself.
    expect(state.day).toEqual(new Date(2026, 11, 20));
    expect(screen.queryByTestId("picker-date")).toBeNull();
    expect(screen.getByTestId("picker-time")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("picker-time"));
    expect(state.time).toBe("16:30");
    expect(screen.queryByTestId("picker-time")).toBeNull();
    expect(screen.getByTestId("f-date").props.accessibilityLabel).toBe("Follow-up date: 20 Dec 2026");
    expect(screen.getByTestId("f-time").props.accessibilityLabel).toBe("Time: 16:30");
  });

  test("cancelling the date dialog changes nothing and opens no time dialog", async () => {
    let state;
    const screen = await render(<Harness onState={(next) => (state = next)} />);
    await fireEvent.press(screen.getByTestId("f-date"));
    await fireEvent.press(screen.getByTestId("picker-date-cancel"));
    expect(state.day).toBeNull();
    expect(screen.queryByTestId("picker-time")).toBeNull();
  });

  test("cancelling the time dialog keeps the date and the shown default time", async () => {
    let state;
    const screen = await render(<Harness onState={(next) => (state = next)} />);
    await fireEvent.press(screen.getByTestId("f-date"));
    await fireEvent.press(screen.getByTestId("picker-date"));
    await fireEvent.press(screen.getByTestId("picker-time-cancel"));
    expect(state.day).toEqual(new Date(2026, 11, 20));
    expect(state.time).toBe("");
    expect(screen.getByTestId("f-time").props.accessibilityLabel).toBe("Time: 10:00");
  });

  test("alwaysShowTime shows the time field before a day, and it opens on a tap", async () => {
    const screen = await render(<Harness alwaysShowTime />);
    await fireEvent.press(screen.getByTestId("f-time"));
    expect(screen.getByTestId("picker-time")).toBeTruthy();
    // The dialog starts at the shown time.
    const props = global.pickerRenders.filter((item) => item.mode === "time").pop();
    expect([props.value.getHours(), props.value.getMinutes()]).toEqual([10, 0]);
  });
});

describe("DateField / TimeField dialogs", () => {
  test("DateField: same handlers and starting value across redraws while open; no deprecated onChange", async () => {
    const onChange = jest.fn();
    const screen = await render(<DateField label="Day" value={null} onChange={onChange} testID="d" />);
    await fireEvent.press(screen.getByTestId("d"));
    await screen.rerender(<DateField label="Day" value={null} onChange={() => onChange()} testID="d" />);
    await screen.rerender(<DateField label="Day" value={null} onChange={onChange} error="x" testID="d" />);

    const renders = global.pickerRenders;
    expect(renders.length).toBeGreaterThan(2);
    renders.forEach((props) => {
      expect(props.onChange).toBeUndefined();
      expect(props.onValueChange).toBe(renders[0].onValueChange);
      expect(props.onDismiss).toBe(renders[0].onDismiss);
      expect(props.value).toBe(renders[0].value);
    });

    // The latest onChange is the one called.
    await fireEvent.press(screen.getByTestId("picker-date"));
    expect(onChange).toHaveBeenCalledWith(new Date(2026, 11, 20));
  });

  test("TimeField: picks HH:MM, keeps its handlers across redraws, and starts at the shown time", async () => {
    const onChange = jest.fn();
    const screen = await render(<TimeField label="From" value="09:15" onChange={onChange} testID="t" />);
    await fireEvent.press(screen.getByTestId("t"));
    await screen.rerender(<TimeField label="From" value="09:15" onChange={(v) => onChange(v)} testID="t" />);

    const renders = global.pickerRenders;
    expect(renders[0].onValueChange).toBe(renders[renders.length - 1].onValueChange);
    expect(renders[0].value).toBe(renders[renders.length - 1].value);
    expect([renders[0].value.getHours(), renders[0].value.getMinutes()]).toEqual([9, 15]);

    await fireEvent.press(screen.getByTestId("picker-time"));
    expect(onChange).toHaveBeenCalledWith("16:30");
    expect(screen.queryByTestId("picker-time")).toBeNull();
  });
});
