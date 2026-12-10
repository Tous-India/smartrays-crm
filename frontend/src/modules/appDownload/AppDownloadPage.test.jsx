import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import AppDownloadPage from "./AppDownloadPage";
import { STEPS } from "./appDownload.text";

const INFO = {
  version: "1.1",
  build: 2,
  releaseDate: "2026-12-10",
  url: "/app/Smartrays.apk",
  size: 36 * 1024 * 1024,
  sha256: "a".repeat(64),
  files: { "arm64-v8a": { url: "/app/Smartrays.apk", size: 36 * 1024 * 1024, sha256: "a".repeat(64) }, "armeabi-v7a": { url: "/app/Smartrays-armeabi-v7a.apk", size: 30 * 1024 * 1024, sha256: "b".repeat(64) } },
};

const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";

function renderPage() {
  return render(
    <MemoryRouter>
      <AppDownloadPage />
    </MemoryRouter>
  );
}

let userAgent;
beforeEach(() => {
  localStorage.clear();
  userAgent = vi.spyOn(navigator, "userAgent", "get").mockReturnValue(ANDROID);
  globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(INFO) });
});
afterEach(() => userAgent.mockRestore());

describe("AppDownloadPage (/app)", () => {
  it("offers the arm64 APK in Hindi by default, with version, size, the old-phone file, the QR and the SHA-256", async () => {
    renderPage();

    const download = await screen.findByTestId("app-page-download");
    expect(download).toHaveTextContent("Smartrays ऐप डाउनलोड करें");
    expect(download).toHaveAttribute("href", "/app/Smartrays.apk");
    expect(screen.getByTestId("app-page-meta")).toHaveTextContent("1.1 (2)");
    expect(screen.getByTestId("app-page-meta")).toHaveTextContent("36.0 MB");
    expect(screen.getByTestId("app-page-old-phone")).toHaveAttribute("href", "/app/Smartrays-armeabi-v7a.apk");
    expect(screen.getByTestId("app-page-qr")).toBeInTheDocument();
    expect(within(screen.getByTestId("app-page-sha")).getByText("a".repeat(64))).toBeInTheDocument();
    expect(screen.getAllByTestId("app-page-step")).toHaveLength(STEPS.length);
    expect(globalThis.fetch).toHaveBeenCalledWith("/app/version.json", expect.any(Object));
  });

  it("switches to English and remembers it", async () => {
    renderPage();
    await screen.findByTestId("app-page-download");

    await userEvent.click(screen.getByTestId("app-page-language"));

    expect(screen.getByTestId("app-page-download")).toHaveTextContent("Download Smartrays app");
    expect(screen.getByText("How to install")).toBeInTheDocument();
    expect(localStorage.getItem("smartrays.appPage.language")).toBe("en");
  });

  it("on an iPhone says Android only, with no download button", async () => {
    userAgent.mockReturnValue(IPHONE);
    renderPage();

    expect(await screen.findByTestId("app-page-iphone")).toHaveTextContent("अभी सिर्फ़ Android के लिए");
    expect(screen.queryByTestId("app-page-download")).not.toBeInTheDocument();
  });

  it("says the download is not available when version.json is missing", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 404 });
    renderPage();

    expect(await screen.findByText("डाउनलोड अभी उपलब्ध नहीं है। ऑफ़िस से पूछें।")).toBeInTheDocument();
  });

  it("asks search engines not to index the page", async () => {
    renderPage();
    await screen.findByTestId("app-page-download");

    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  });
});
