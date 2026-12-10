import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ResendWelcomeEmailButton from "./ResendWelcomeEmailButton";
import { resendWelcomeEmail } from "../api/userApi";

const mockMessage = { success: vi.fn(), warning: vi.fn(), error: vi.fn() };
vi.mock("antd", async (importOriginal) => {
  const actual = await importOriginal();
  actual.App.useApp = () => ({ message: mockMessage });
  return actual;
});
vi.mock("../api/userApi", () => ({ resendWelcomeEmail: vi.fn() }));

/** "Resend welcome email" (2026-12-10): one request, and the answer shown. */
describe("ResendWelcomeEmailButton", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sends it again and says so", async () => {
    resendWelcomeEmail.mockResolvedValue({ data: { data: { sent: true } } });
    render(<ResendWelcomeEmailButton userId="u1" />);

    await userEvent.click(screen.getByRole("button", { name: /Resend welcome email/ }));

    await waitFor(() => expect(mockMessage.success).toHaveBeenCalledWith("Welcome email sent"));
    expect(resendWelcomeEmail).toHaveBeenCalledWith("u1");
  });

  it("a failed send is a warning, not an error page", async () => {
    resendWelcomeEmail.mockResolvedValue({ data: { data: { sent: false } } });
    render(<ResendWelcomeEmailButton userId="u1" />);

    await userEvent.click(screen.getByRole("button", { name: /Resend welcome email/ }));

    await waitFor(() => expect(mockMessage.warning).toHaveBeenCalledWith("Email could not be sent"));
  });
});
