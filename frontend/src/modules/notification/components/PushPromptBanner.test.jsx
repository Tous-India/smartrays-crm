import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import * as push from "../pushSubscription";
import PushPromptBanner from "./PushPromptBanner";
import PushNotificationToggle from "./PushNotificationToggle";

// iPhone PWA, Step 3 (18 Dec 2026): permission only after a tap.

vi.mock("../pushSubscription", () => ({
  enablePush: vi.fn(),
  disablePush: vi.fn(),
  getExistingSubscription: vi.fn(),
  getPermissionState: vi.fn(),
  getVapidPublicKey: vi.fn(),
  isPushSupported: vi.fn(),
  needsHomeScreenForPush: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  push.isPushSupported.mockReturnValue(true);
  push.getVapidPublicKey.mockReturnValue("key");
  push.getPermissionState.mockReturnValue("default");
  push.getExistingSubscription.mockResolvedValue(null);
  push.needsHomeScreenForPush.mockReturnValue(false);
});

describe("Turn on notifications banner", () => {
  it("shows when this phone can take push and has none — and asks nothing until the tap", async () => {
    render(<PushPromptBanner />);
    expect(await screen.findByTestId("push-prompt")).toHaveTextContent("Turn on notifications to get new tasks");
    expect(push.enablePush).not.toHaveBeenCalled();
  });

  it("the tap asks for permission and subscribes; then the banner goes", async () => {
    push.enablePush.mockResolvedValue({ ok: true, permission: "granted" });
    render(<PushPromptBanner />);
    await userEvent.click(await screen.findByTestId("push-prompt-on"));
    expect(push.enablePush).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByTestId("push-prompt")).not.toBeInTheDocument());
  });

  it("Not now hides it for a few days", async () => {
    const { unmount } = render(<PushPromptBanner />);
    await userEvent.click(await screen.findByTestId("push-prompt-later"));
    expect(screen.queryByTestId("push-prompt")).not.toBeInTheDocument();
    unmount();
    render(<PushPromptBanner />);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId("push-prompt")).not.toBeInTheDocument();
  });

  it.each([
    ["already subscribed", () => push.getExistingSubscription.mockResolvedValue({ endpoint: "x" })],
    ["blocked", () => push.getPermissionState.mockReturnValue("denied")],
    ["no push here (iPhone Safari tab, old browser)", () => push.isPushSupported.mockReturnValue(false)],
  ])("stays hidden when %s", async (_, arrange) => {
    arrange();
    render(<PushPromptBanner />);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId("push-prompt")).not.toBeInTheDocument();
  });
});

describe("Push setting on an iPhone in Safari", () => {
  it("says to add the CRM to the Home Screen first, with a link to /app", () => {
    push.needsHomeScreenForPush.mockReturnValue(true);
    push.isPushSupported.mockReturnValue(false);
    render(
      <MemoryRouter>
        <PushNotificationToggle />
      </MemoryRouter>
    );
    const note = screen.getByTestId("push-iphone-install-first");
    expect(note).toHaveTextContent("Home Screen");
    expect(note.querySelector("a")).toHaveAttribute("href", "/app");
  });
});
