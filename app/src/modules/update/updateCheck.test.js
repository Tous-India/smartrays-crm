jest.mock("react-native-config", () => ({ WEB_APP_URL: "https://crm.example.test" }));

import { CHECK_EVERY_MS, checkForUpdate, downloadPageUrl, isDue, newerRelease, useUpdateStore, versionFileUrl } from "./updateCheck";
import { APP_BUILD } from "../../constants/appVersion";

const okJson = (body) => jest.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(body) });

beforeEach(() => useUpdateStore.setState({ available: null, dismissed: false }));

test("reads the version file and opens the download page on the web app", () => {
  expect(versionFileUrl()).toBe("https://crm.example.test/app/version.json");
  expect(downloadPageUrl("https://crm.example.test/")).toBe("https://crm.example.test/app");
});

test("a newer build is offered; the same or an older one, or a broken file, is not", () => {
  expect(newerRelease({ build: APP_BUILD + 1, version: "9.9" })).toEqual({ build: APP_BUILD + 1, version: "9.9" });
  expect(newerRelease({ build: APP_BUILD })).toBeNull();
  expect(newerRelease({ build: APP_BUILD - 1 })).toBeNull();
  expect(newerRelease({ build: "x" })).toBeNull();
  expect(newerRelease(null)).toBeNull();
});

test("checks again only after a day", () => {
  const now = 1_000_000_000_000;
  expect(isDue(null, now)).toBe(true);
  expect(isDue(now - CHECK_EVERY_MS + 1, now)).toBe(false);
  expect(isDue(now - CHECK_EVERY_MS, now)).toBe(true);
});

test("on launch it always checks, and a newer build shows the notice", async () => {
  const fetchImpl = okJson({ build: APP_BUILD + 1, version: "1.2" });

  await expect(checkForUpdate({ force: true, now: 5, fetchImpl })).resolves.toEqual({ build: APP_BUILD + 1, version: "1.2" });
  expect(fetchImpl).toHaveBeenCalledWith("https://crm.example.test/app/version.json", expect.any(Object));
  expect(useUpdateStore.getState().available).toEqual({ build: APP_BUILD + 1, version: "1.2" });

  // Back to the front an hour later: not due, no second request.
  await checkForUpdate({ now: 5 + 60 * 60 * 1000, fetchImpl });
  expect(fetchImpl).toHaveBeenCalledTimes(1);
});

test("offline or a server error is silent and shows nothing", async () => {
  await expect(checkForUpdate({ force: true, fetchImpl: jest.fn().mockRejectedValue(new Error("offline")) })).resolves.toBeNull();
  await expect(checkForUpdate({ force: true, fetchImpl: jest.fn().mockResolvedValue({ ok: false }) })).resolves.toBeNull();
  expect(useUpdateStore.getState().available).toBeNull();
});
