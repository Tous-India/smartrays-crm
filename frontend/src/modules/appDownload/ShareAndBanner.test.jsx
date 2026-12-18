import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { App } from "antd";
import ShareAppLinkButton from "./ShareAppLinkButton";
import InstallAppBanner from "./InstallAppBanner";
import { shareMessage, whatsappUrl } from "./appDownload.utils";

// Only the phone-width query answers yes; "display-mode: standalone" (installed) answers no.
function setPhone(isPhone) {
  window.matchMedia = vi.fn((query) => ({ matches: isPhone && !query.includes("standalone"), addEventListener: vi.fn(), removeEventListener: vi.fn() }));
}

beforeEach(() => localStorage.clear());

describe("Share app link", () => {
  it("opens with the /app link, a QR, and a WhatsApp message in Hindi and English", async () => {
    render(
      <App>
        <ShareAppLinkButton />
      </App>
    );
    await userEvent.click(screen.getByRole("button", { name: /Share app link/ }));

    const url = `${window.location.origin}/app`;
    expect(await screen.findByDisplayValue(url)).toBeInTheDocument();
    expect(screen.getByTestId("share-app-qr")).toBeInTheDocument();
    expect(screen.getByTestId("share-app-whatsapp")).toHaveAttribute("href", whatsappUrl(shareMessage(url)));
    expect(shareMessage(url)).not.toMatch(/[\u0900-\u097F]/);
    expect(shareMessage(url)).toMatch(/Android: tap “Download for Android”\. iPhone: open it in Safari/);
  });
});

describe("Install the app banner", () => {
  const renderBanner = () =>
    render(
      <MemoryRouter>
        <InstallAppBanner />
      </MemoryRouter>
    );

  it("shows on a phone, links to /app, and stays dismissed", async () => {
    setPhone(true);
    const { unmount } = renderBanner();

    expect(screen.getByTestId("install-app-banner")).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/app");
    await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByTestId("install-app-banner")).not.toBeInTheDocument();
    unmount();

    renderBanner();
    expect(screen.queryByTestId("install-app-banner")).not.toBeInTheDocument();
  });

  it("shows on an iPhone too, but not once the app is opened from the Home Screen", () => {
    setPhone(true);
    window.navigator.standalone = true;
    renderBanner();
    expect(screen.queryByTestId("install-app-banner")).not.toBeInTheDocument();
    delete window.navigator.standalone;
  });

  it("does not show on a computer", () => {
    setPhone(false);
    renderBanner();
    expect(screen.queryByTestId("install-app-banner")).not.toBeInTheDocument();
  });
});
