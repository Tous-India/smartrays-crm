import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { __resetWebDeviceId, attendanceDeviceId, getWebDeviceId } from "./webDeviceId";
import apiClient from "../../services/apiClient";
import { checkIn, checkOut } from "./api/attendanceApi";

// iPhone PWA, Step 2: the phone binding, like the Android app's install id.

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

function asDevice(ua) {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(ua);
}

beforeEach(() => {
  __resetWebDeviceId();
  window.localStorage.clear();
  vi.spyOn(apiClient, "post").mockResolvedValue({ data: {} });
});
afterEach(() => vi.restoreAllMocks());

describe("web device id", () => {
  it("is made once and then kept (same id every time)", async () => {
    const first = await getWebDeviceId();
    expect(first).toMatch(/^web-ios-/);
    __resetWebDeviceId();
    expect(await getWebDeviceId()).toBe(first);
  });

  it("an iPhone sends it with check-in and check-out", async () => {
    asDevice(IPHONE);
    const id = await attendanceDeviceId();
    expect(id).toMatch(/^web-ios-/);
    await checkIn({ coords: { lat: 1, lng: 2 }, photo: "data:x" });
    await checkOut({ coords: { lat: 1, lng: 2 }, photo: "data:x" });
    expect(apiClient.post).toHaveBeenNthCalledWith(1, "/attendance/check-in", expect.objectContaining({ deviceId: id }));
    expect(apiClient.post).toHaveBeenNthCalledWith(2, "/attendance/check-out", expect.objectContaining({ deviceId: id }));
  });

  it("a computer never sends one, so an office browser never binds to anyone", async () => {
    asDevice(WINDOWS);
    await checkIn({ coords: { lat: 1, lng: 2 }, photo: "data:x" });
    expect(apiClient.post.mock.calls[0][1]).not.toHaveProperty("deviceId");
  });
});
