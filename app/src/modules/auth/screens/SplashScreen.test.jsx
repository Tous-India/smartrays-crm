import { fireEvent, render } from "@testing-library/react-native";
import SplashScreen from "./SplashScreen";

/**
 * The first JS screen while the session restore runs: the logo with the
 * brand tagline under it (client, 14 Dec 2026), then a spinner — or a Retry
 * when the server could not be reached.
 */

test("the boot screen shows the logo with 'We Deliver, What we Commit' under it", async () => {
  const screen = await render(<SplashScreen />);
  expect(screen.getByTestId("splash-screen")).toBeTruthy();
  expect(screen.getByLabelText("Smartrays")).toBeTruthy();
  expect(screen.getByText("We Deliver, What we Commit")).toBeTruthy();
});

test("the unreachable boot screen keeps the tagline and offers Retry", async () => {
  const onRetry = jest.fn();
  const screen = await render(<SplashScreen unreachable onRetry={onRetry} />);
  expect(screen.getByText("We Deliver, What we Commit")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("splash-retry"));
  expect(onRetry).toHaveBeenCalledTimes(1);
});
