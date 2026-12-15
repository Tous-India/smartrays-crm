import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "antd";
import UserActionButtons from "./UserActionButtons";
import * as userApi from "../api/userApi";

vi.mock("../api/userApi", () => ({ sendTestNotification: vi.fn() }));

const USER = { _id: "u-1", name: "Himanshu", isActive: true };
const ADMIN = { _id: "a-1", role: "admin" };

function renderButtons(props = {}) {
  return render(
    <App>
      <UserActionButtons user={USER} currentUser={ADMIN} isAdmin onEdit={vi.fn()} {...props} />
    </App>
  );
}

async function send() {
  await userEvent.click(screen.getByRole("button", { name: "More for Himanshu" }));
  await userEvent.click(await screen.findByText("Send test notification"));
}

beforeEach(() => vi.clearAllMocks());

describe("Send test notification", () => {
  it("sends to that user and shows the server's answer", async () => {
    userApi.sendTestNotification.mockResolvedValue({ data: { data: { sent: 1, reason: null, message: "Sent to 1 device" } } });
    renderButtons();
    await send();
    await waitFor(() => expect(userApi.sendTestNotification).toHaveBeenCalledWith("u-1"));
    expect(await screen.findByText("Himanshu: Sent to 1 device")).toBeInTheDocument();
  });

  it("shows why nothing was sent", async () => {
    userApi.sendTestNotification.mockResolvedValue({ data: { data: { sent: 0, reason: "no_app", message: "No app installed" } } });
    renderButtons();
    await send();
    expect(await screen.findByText("Himanshu: No app installed")).toBeInTheDocument();
  });

  it("is for the admin, on active accounts", () => {
    const { unmount } = renderButtons({ isAdmin: false });
    expect(screen.queryByRole("button", { name: /More for/ })).not.toBeInTheDocument();
    unmount();
    renderButtons({ user: { ...USER, isActive: false } });
    expect(screen.queryByRole("button", { name: /More for/ })).not.toBeInTheDocument();
  });
});
