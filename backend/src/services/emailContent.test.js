import { describe, it, expect, vi } from "vitest";

/**
 * What the emails say (2026-12-12). The product is "Smartrays CRM" in every
 * email a person reads — never "CMS". Nodemailer is mocked: nothing is sent.
 */
const sendMail = vi.fn(async () => ({}));
vi.mock("nodemailer", () => ({
  default: { createTransport: () => ({ sendMail: (...args) => sendMail(...args) }) },
}));

const { sendPasswordResetEmail, buildWelcomeEmail } = await import("./email.service.js");

describe("email wording", () => {
  it("the password-reset email says Smartrays CRM, never CMS", async () => {
    await sendPasswordResetEmail({ to: "a@test.local", resetUrl: "https://x.test/reset-password?token=t" });

    const mail = sendMail.mock.calls.at(-1)[0];
    expect(mail.subject).toBe("Reset your Smartrays CRM password");
    expect(mail.html).toContain("Smartrays CRM");
    expect(`${mail.subject} ${mail.html}`).not.toMatch(/\bCMS\b/);
  });

  it("the welcome email never says CMS, and names the accountant role properly", () => {
    const mail = buildWelcomeEmail({
      name: "Himanshu",
      loginEmail: "h@test.local",
      role: "accountant",
      createdBy: "Arjun Mehra",
      setPasswordUrl: "https://x.test/reset-password?token=t",
      webUrl: "https://x.test",
    });

    expect(`${mail.subject} ${mail.html} ${mail.text}`).not.toMatch(/\bCMS\b/);
    expect(mail.text).toContain("Role / पद: Accountant / अकाउंटेंट");
  });
});
