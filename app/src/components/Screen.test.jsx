import NetInfo from "@react-native-community/netinfo";
import { Text } from "react-native";
import { act, render } from "@testing-library/react-native";
import Screen, { usePullSpinner } from "./Screen";

/**
 * Every screen says when the phone is offline (2026-10-23) — one banner in
 * the shared frame instead of each screen deciding on its own.
 */
test("offline → a banner on top of any screen; online → none", async () => {
  NetInfo.addEventListener.mockImplementationOnce((listener) => {
    listener({ isConnected: false, isInternetReachable: false });
    return () => {};
  });
  const offline = await render(
    <Screen>
      <Text>Body</Text>
    </Screen>
  );
  expect(offline.getByTestId("offline-banner")).toBeTruthy();
  expect(offline.getByText(/No internet/)).toBeTruthy();

  const online = await render(
    <Screen>
      <Text>Body</Text>
    </Screen>
  );
  expect(online.queryByTestId("offline-banner")).toBeNull();
});

/**
 * Review 12 Dec: a white spinner stayed stuck over the greeting after a pull.
 * Screens give onRefresh without `refreshing`, and Android's spinner waits
 * for a true → false that never came. The frame now turns it on for the pull
 * and off once the reload is done.
 */
const hook = {};
function Pull({ onRefresh }) {
  const [pulled, onPull] = usePullSpinner(onRefresh);
  hook.pull = onPull;
  return <Text>{pulled ? "spinning" : "still"}</Text>;
}

test("pull to refresh: the spinner shows while reloading, then goes", async () => {
  let finish;
  const onRefresh = jest.fn(() => new Promise((resolve) => { finish = resolve; }));
  const screen = await render(<Pull onRefresh={onRefresh} />);
  expect(screen.getByText("still")).toBeTruthy();

  await act(async () => { hook.pull(); });
  expect(onRefresh).toHaveBeenCalledTimes(1);
  expect(screen.getByText("spinning")).toBeTruthy();

  await act(async () => { finish(); await new Promise((r) => setTimeout(r, 700)); });
  expect(screen.getByText("still")).toBeTruthy();
});

test("pull to refresh: a reload that returns nothing, or fails, still ends the spinner", async () => {
  for (const onRefresh of [() => {}, () => Promise.reject(new Error("offline"))]) {
    const screen = await render(<Pull onRefresh={onRefresh} />);
    await act(async () => { hook.pull(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
    expect(screen.getByText("still")).toBeTruthy();
  }
});

// Overnight 12 Dec (review item 2): screens reload on focus through refetch(),
// which set `refreshing` — the pull spinner then sat over the title on every
// visit. Only the user's own pull shows it now.
test("a reload the user did not pull for never shows the pull spinner over the title", async () => {
  const screen = await render(
    <Screen onRefresh={() => Promise.resolve()} refreshing>
      <Text>Work</Text>
    </Screen>
  );
  const scroll = screen.getByTestId("screen-scroll");
  expect(scroll.props.refreshControl.props.refreshing).toBe(false);
});
