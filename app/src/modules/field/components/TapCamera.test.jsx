import { BackHandler } from "react-native";
import { act, render } from "@testing-library/react-native";
import TapCamera from "./TapCamera";

/**
 * The site survey opens this camera over a long form (app audit, 2026-12-15):
 * Android's Back must do what the arrow does — close the camera — and not
 * leave the survey with everything filled in lost.
 */
jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));

jest.mock("../../../utils/permissions.utils", () => ({ ...jest.requireActual("../../../utils/permissions.utils"), requestPermission: jest.fn(async () => "granted") }));

test("Android's Back does what the arrow does", async () => {
  let back;
  jest.spyOn(BackHandler, "addEventListener").mockImplementation((name, handler) => {
    if (name === "hardwareBackPress") back = handler;
    return { remove: jest.fn() };
  });
  const onClose = jest.fn();
  await render(<TapCamera title="Roof" onPhoto={jest.fn()} onClose={onClose} />);

  let handled;
  await act(async () => {
    handled = back?.();
  });
  expect(handled).toBe(true);
  expect(onClose).toHaveBeenCalledTimes(1);
});
