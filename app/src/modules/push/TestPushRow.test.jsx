import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { PermissionsAndroid } from "react-native";
import apiClient from "../../api/apiClient";
import { saveTokens } from "../../store/tokenStorage";
import { useFeedbackStore } from "../../feedback/feedback";
import TestPushRow from "./TestPushRow";

let answer;
let calls;

beforeEach(async () => {
  calls = [];
  useFeedbackStore.setState({ current: null });
  global.mockFirebase.apps = [{ name: "[DEFAULT]" }];
  global.mockFirebase.token = "fcm-token-1";
  jest.spyOn(PermissionsAndroid, "check").mockResolvedValue(true);
  jest.spyOn(PermissionsAndroid, "request").mockResolvedValue(PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN);
  await saveTokens({ accessToken: "a", refreshToken: "r" });
  apiClient.defaults.adapter = async (config) => {
    calls.push(`${config.method} ${config.url}`);
    return { status: 200, statusText: "200", headers: {}, config, data: { data: config.url.endsWith("/test") ? answer : {} } };
  };
});
afterEach(() => jest.restoreAllMocks());

const feedback = () => useFeedbackStore.getState().current;

async function press() {
  const screen = await render(<TestPushRow />);
  await fireEvent.press(screen.getByTestId("me-test-push"));
}

test("registers this phone, sends one test push to myself and says it was sent", async () => {
  answer = { sent: 1, reason: null };
  await press();
  await waitFor(() => expect(feedback()).toMatchObject({ kind: "done", message: "Sent to 1 device" }));
  expect(calls).toEqual(["post /notifications/devices", "post /notifications/test"]);
});

test("an expired token is a clear problem, not a tick", async () => {
  answer = { sent: 0, reason: "token_expired" };
  await press();
  await waitFor(() => expect(feedback()?.message).toMatch(/expired/));
  expect(feedback().kind).not.toBe("done");
});

test("notifications off on the phone: says so, offers settings and sends nothing", async () => {
  PermissionsAndroid.check.mockResolvedValue(false);
  await press();
  await waitFor(() => expect(feedback()?.message).toMatch(/off on this phone/));
  expect(feedback().fix.label).toBe("Open settings");
  expect(calls).toEqual([]);
});
