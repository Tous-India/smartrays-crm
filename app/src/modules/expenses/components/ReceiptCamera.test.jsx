import { BackHandler, StyleSheet } from "react-native";
import { act, render, waitFor } from "@testing-library/react-native";
import ReceiptCamera from "./ReceiptCamera";
import { requestPermission } from "../../../utils/permissions.utils";

/**
 * The camera opens INSIDE the form (app audit, 2026-12-15): Android's Back
 * must close the camera, not the form with everything typed in it. And the
 * preview sits in a clipped frame — styled itself, Android drew it at the top
 * of the screen, over the title.
 */
jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));
jest.mock("../../../utils/permissions.utils", () => ({ ...jest.requireActual("../../../utils/permissions.utils"), requestPermission: jest.fn() }));

beforeEach(() => requestPermission.mockResolvedValue("granted"));
afterEach(() => jest.restoreAllMocks());

test("Android's Back closes the camera and is handled here", async () => {
  let back;
  const remove = jest.fn();
  jest.spyOn(BackHandler, "addEventListener").mockImplementation((name, handler) => {
    if (name === "hardwareBackPress") back = handler;
    return { remove };
  });
  const onCancel = jest.fn();
  const screen = await render(<ReceiptCamera onTaken={jest.fn()} onCancel={onCancel} />);

  let handled;
  await act(async () => {
    handled = back();
  });
  expect(handled).toBe(true);
  expect(onCancel).toHaveBeenCalledTimes(1);

  await screen.unmount();
  expect(remove).toHaveBeenCalled();
});

test("the preview fills a clipped frame", async () => {
  const screen = await render(<ReceiptCamera onTaken={jest.fn()} onCancel={jest.fn()} />);
  await waitFor(() => expect(screen.getByTestId("receipt-camera-view")).toBeTruthy());
  expect(StyleSheet.flatten(screen.getByTestId("receipt-camera-view").props.style)).toMatchObject({ position: "absolute" });
});
