import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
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

const DEVANAGARI = /[\u0900-\u097F]/;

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
    expect(mail.text).toContain("Role: Accountant");
  });

  it("the welcome email is English only, with a one-language subject, and keeps the logo and links", () => {
    const mail = buildWelcomeEmail({
      name: "Himanshu",
      loginEmail: "h@test.local",
      role: "sales_associate",
      createdBy: "Arjun Mehra",
      setPasswordUrl: "https://x.test/reset-password?token=t",
      webUrl: "https://x.test",
    });

    expect(mail.subject).toBe("Your Smartrays account is ready");
    expect(`${mail.subject} ${mail.html} ${mail.text}`).not.toMatch(DEVANAGARI);
    expect(mail.html).toContain("Sales associate");
    expect(mail.html).toContain("https://x.test/email/smartrays-logo.png");
    for (const body of [mail.html, mail.text]) {
      expect(body).toContain("https://x.test/reset-password?token=t");
      expect(body).toContain("https://x.test/app");
      expect(body).toMatch(/works once.*expires in 48 hours/);
    }
  });
});

// Owner, 15 Dec 2026: everything the server sends (emails, push messages,
// notifications, errors) is English. The app translates on the phone.
describe("server text", () => {
  it("has no Hindi anywhere in the server's source", () => {
    const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
    const withHindi = fs
      .readdirSync(src, { recursive: true })
      .filter((file) => file.endsWith(".js") && DEVANAGARI.test(fs.readFileSync(path.join(src, file), "utf8")));

    expect(withHindi).toEqual([]);
  });
});
