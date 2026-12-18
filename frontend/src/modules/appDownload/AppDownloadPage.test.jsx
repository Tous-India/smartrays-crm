import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "antd";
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
const IPHONE_SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const IPHONE_CHROME = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1";
const IPHONE_WHATSAPP = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const cardOrder = () => [...screen.getByTestId("app-cards").children].map((card) => card.dataset.testid);

function renderPage() {
  return render(
    <App>
      <MemoryRouter>
        <AppDownloadPage />
      </MemoryRouter>
    </App>
  );
}

let userAgent;
beforeEach(() => {
  localStorage.clear();
  userAgent = vi.spyOn(navigator, "userAgent", "get").mockReturnValue(ANDROID);
  globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(INFO) });
});
afterEach(() => {
  userAgent.mockRestore();
  delete window.navigator.standalone;
});

describe("AppDownloadPage (/app)", () => {
  it("offers the arm64 APK in English (the only language since 12 Dec), with version, size, the old-phone file, the QR and the SHA-256", async () => {
    renderPage();

    const download = await screen.findByTestId("app-page-download");
    expect(download).toHaveTextContent("Download for Android");
    expect(screen.getByTestId("app-card-android")).toHaveTextContent("Version 1.1");
    expect(screen.getByTestId("app-page-old-phone")).toHaveTextContent("Older phone? Download this version");
    expect(screen.getByText("How to install")).toBeInTheDocument();
    expect(download).toHaveAttribute("href", "/app/Smartrays.apk");
    expect(screen.getByTestId("app-page-meta")).toHaveTextContent("1.1 (2)");
    expect(screen.getByTestId("app-page-meta")).toHaveTextContent("36.0 MB");
    expect(screen.getByTestId("app-page-old-phone")).toHaveAttribute("href", "/app/Smartrays-armeabi-v7a.apk");
    expect(screen.getByTestId("app-page-qr")).toBeInTheDocument();
    expect(within(screen.getByTestId("app-page-sha")).getByText("a".repeat(64))).toBeInTheDocument();
    expect(screen.getAllByTestId("app-page-step")).toHaveLength(STEPS.length);
    expect(globalThis.fetch).toHaveBeenCalledWith("/app/version.json", expect.any(Object));
  });

  it("has no language switch (English only, owner 12 Dec)", async () => {
    renderPage();
    await screen.findByTestId("app-page-download");
    expect(screen.queryByTestId("app-page-language")).not.toBeInTheDocument();
    expect(screen.queryByText(/हिंदी/)).not.toBeInTheDocument();
  });

  it("on Android: the Android card first; the iPhone card shows a QR of this page", async () => {
    renderPage();
    await screen.findByTestId("app-page-download");
    expect(cardOrder()).toEqual(["app-card-android", "app-card-iphone"]);
    expect(within(screen.getByTestId("app-card-iphone")).getByText("Scan with your iPhone camera")).toBeInTheDocument();
    expect(screen.getByTestId("app-card-iphone")).toHaveTextContent("No download needed — install from Safari");
  });

  it("on a computer: both cards, Android then iPhone, and the QR", async () => {
    userAgent.mockReturnValue(DESKTOP);
    renderPage();
    await screen.findByTestId("app-page-download");
    expect(screen.getByTestId("app-cards")).toHaveAttribute("data-platform", "desktop");
    expect(cardOrder()).toEqual(["app-card-android", "app-card-iphone"]);
    expect(screen.getByTestId("app-iphone-qr")).toBeInTheDocument();
  });

  it("on an iPhone in Safari: iPhone card first, Install opens the 3 steps; no Android help below", async () => {
    userAgent.mockReturnValue(IPHONE_SAFARI);
    renderPage();
    await screen.findByTestId("app-page-download");
    expect(cardOrder()).toEqual(["app-card-iphone", "app-card-android"]);
    expect(screen.queryByText("How to install")).not.toBeInTheDocument();
    expect(screen.queryByTestId("app-page-qr")).not.toBeInTheDocument();

    await userEvent.click(screen.getByTestId("app-iphone-install"));
    const steps = await screen.findAllByTestId("app-iphone-step");
    expect(steps.map((step) => step.textContent)).toEqual([
      expect.stringContaining("Tap the Share button"),
      expect.stringContaining("Tap “Add to Home Screen”"),
      expect.stringContaining("Tap “Add”"),
    ]);
    expect(screen.getByText(/Then open Smartrays CRM from the Home Screen/)).toBeInTheDocument();
  });

  it.each([
    ["Chrome", IPHONE_CHROME],
    ["the WhatsApp in-app browser", IPHONE_WHATSAPP],
  ])("on an iPhone in %s: open in Safari, with Copy link", async (label, agent) => {
    userAgent.mockReturnValue(agent);
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    renderPage();

    expect(await screen.findByText("Open this page in Safari to install")).toBeInTheDocument();
    expect(screen.queryByTestId("app-iphone-install")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("app-iphone-copy"));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/app`);
  });

  it("opened from the iPhone Home Screen: Installed ✓ instead of the button", async () => {
    userAgent.mockReturnValue(IPHONE_SAFARI);
    window.navigator.standalone = true;
    renderPage();

    expect(await screen.findByTestId("app-iphone-installed")).toHaveTextContent("Installed ✓");
    expect(screen.queryByTestId("app-iphone-install")).not.toBeInTheDocument();
  });

  it("says the download is not available when version.json is missing", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 404 });
    renderPage();

    expect(await screen.findByText("The download is not available right now. Please ask the office.")).toBeInTheDocument();
  });

  it("asks search engines not to index the page", async () => {
    renderPage();
    await screen.findByTestId("app-page-download");

    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  });
});
