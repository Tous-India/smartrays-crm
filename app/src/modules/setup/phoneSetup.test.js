import { allowLocation, readPhoneSetup } from "./phoneSetup";
import * as tracking from "../tracking/trackingAdapter";
import { getDisclosureAnswer, requestTrackingPermissions } from "../tracking/tracking.service";
import { hasPermission } from "../../utils/permissions.utils";

jest.mock("../tracking/trackingAdapter", () => ({ getPermissionState: jest.fn() }));
jest.mock("../tracking/tracking.service", () => ({ getDisclosureAnswer: jest.fn(), requestTrackingPermissions: jest.fn() }));
jest.mock("../tracking/oem.utils", () => ({ getOemGuidance: () => null }));
jest.mock("../../store/settingsStorage", () => ({ readSetting: jest.fn(() => Promise.resolve(null)), writeSetting: jest.fn() }));
jest.mock("../../utils/permissions.utils", () => ({
  CAMERA_PERMISSION: "camera",
  PERMISSION_STATUS: { GRANTED: "granted", DENIED: "denied", BLOCKED: "blocked" },
  hasPermission: jest.fn(),
  openAppSettings: jest.fn(),
  requestPermission: jest.fn(),
}));

/**
 * The emulator walk (2026-12-08) found "Location all the time" stayed red
 * with everything allowed: the saved disclosure answer is { answer, version },
 * and was compared as if it were the bare answer.
 */
beforeEach(() => {
  hasPermission.mockResolvedValue(true);
  tracking.getPermissionState.mockResolvedValue({ fine: true, background: true, notifications: true });
});

test("location all the time is green once the disclosure was accepted and the permission given", async () => {
  getDisclosureAnswer.mockResolvedValue({ answer: "granted", version: 1 });
  expect((await readPhoneSetup()).locationAlways).toBe(true);
});

test("location all the time stays red when the disclosure was declined or never answered", async () => {
  getDisclosureAnswer.mockResolvedValue({ answer: "declined", version: 1 });
  expect((await readPhoneSetup()).locationAlways).toBe(false);
  getDisclosureAnswer.mockResolvedValue(null);
  expect((await readPhoneSetup()).locationAlways).toBe(false);
});

test("allow location asks Android directly once the disclosure was accepted", async () => {
  getDisclosureAnswer.mockResolvedValue({ answer: "granted", version: 1 });
  requestTrackingPermissions.mockResolvedValue({ fine: "granted", background: "granted" });
  expect(await allowLocation()).toBe("asked");
  getDisclosureAnswer.mockResolvedValue(null);
  expect(await allowLocation()).toBe("disclosure");
});
