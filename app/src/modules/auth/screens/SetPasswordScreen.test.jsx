import { fireEvent, render, waitFor } from "@testing-library/react-native";
import SetPasswordScreen from "./SetPasswordScreen";
import { setOwnPassword, signOut } from "../session.service";

jest.mock("../session.service", () => ({ setOwnPassword: jest.fn(), signOut: jest.fn() }));

/** First sign-in (owner, 15 Dec 2026): the office's password only opens this screen. */
const fill = async (screen, first, second = first) => {
  await fireEvent.changeText(screen.getByTestId("set-password-new"), first);
  await fireEvent.changeText(screen.getByTestId("set-password-repeat"), second);
  await fireEvent.press(screen.getByTestId("set-password-submit"));
};

beforeEach(() => jest.clearAllMocks());

test("says why it is there", async () => {
  const screen = await render(<SetPasswordScreen />);
  expect(screen.getByText("Please set your own password to continue.")).toBeTruthy();
});

test("a short password and two that differ never reach the server", async () => {
  const screen = await render(<SetPasswordScreen />);
  await fill(screen, "short");
  expect(await screen.findByText("Password must be at least 8 characters")).toBeTruthy();
  await fill(screen, "MyOwn#Pass9", "MyOwn#Pass8");
  expect(await screen.findByText("The two passwords are not the same")).toBeTruthy();
  expect(setOwnPassword).not.toHaveBeenCalled();
});

test("saves once, and shows the server's reason when it refuses", async () => {
  const error = new Error("400");
  error.response = { status: 400, data: { message: "Please choose a password different from the one you were given" } };
  setOwnPassword.mockRejectedValueOnce(error).mockResolvedValueOnce(undefined);
  const screen = await render(<SetPasswordScreen />);
  await fill(screen, "Welcome@123");
  expect(await screen.findByText(/different from the one you were given/)).toBeTruthy();
  await fill(screen, "MyOwn#Pass9");
  await waitFor(() => expect(setOwnPassword).toHaveBeenLastCalledWith("MyOwn#Pass9"));
  expect(setOwnPassword).toHaveBeenCalledTimes(2);
});

test("the person can sign out instead", async () => {
  const screen = await render(<SetPasswordScreen />);
  await fireEvent.press(screen.getByTestId("set-password-sign-out"));
  expect(signOut).toHaveBeenCalledTimes(1);
});
