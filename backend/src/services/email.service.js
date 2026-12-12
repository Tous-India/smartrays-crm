import nodemailer from "nodemailer";
import { env } from "../config/env.js";

/**
 * One shared SMTP transporter for the whole app, same pattern as
 * webPush.service.js/cloudinary.service.js — configured once at import time
 * from env, mocked at the module boundary in tests (no test ever sends a
 * real email). Nodemailer's `createTransport()` does not validate the host/
 * port/credentials synchronously (unlike `web-push`'s `setVapidDetails()`),
 * so this is safe to construct eagerly without risking an import-time crash
 * across the whole test suite the way an invalid VAPID key would.
 */
const transporter = nodemailer.createTransport({
  host: env.smtpHost,
  port: Number(env.smtpPort),
  secure: Number(env.smtpPort) === 465,
  auth: {
    user: env.smtpUser,
    pass: env.smtpPassword,
  },
  // A request that sends an email (creating a user) waits for it, so a dead
  // SMTP server must fail in seconds, not nodemailer's default 2 minutes.
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 20000,
});

// Hosts that are someone's example, not a mail server: the .env.example
// placeholders and the test suite's dummy host (2026-12-10).
const PLACEHOLDER_HOST = /example|placeholder|your[-_.]|changeme|\.local$|^smtp\.test\b/i;

/**
 * Whether real SMTP settings are present. Without them a welcome email is
 * not attempted at all — the admin is told it was not sent — instead of
 * waiting on a connection to a host that does not exist.
 */
export function isEmailConfigured() {
  const host = String(env.smtpHost || "").trim();
  return Boolean(host && env.smtpUser && env.smtpPassword && env.smtpFrom) && !PLACEHOLDER_HOST.test(host);
}

/**
 * Sends the password-reset email. One function per email, each with its own
 * words; the transporter is the only thing they share.
 */
export async function sendPasswordResetEmail({ to, resetUrl }) {
  await transporter.sendMail({
    from: env.smtpFrom,
    to,
    subject: "Reset your Smartrays CRM password",
    html: `
      <p>We received a request to reset your Smartrays CRM password.</p>
      <p><a href="${resetUrl}">Click here to reset your password</a></p>
      <p>This link expires in 1 hour. If you didn't request this, you can safely ignore this email.</p>
    `,
  });
}

const ROLE_LABELS = {
  admin: ["Admin", "एडमिन"],
  manager: ["Manager", "मैनेजर"],
  employee: ["Employee", "कर्मचारी"],
  sales_associate: ["Sales associate", "सेल्स एसोसिएट"],
  accountant: ["Accountant", "अकाउंटेंट"],
  customer: ["Customer", "ग्राहक"],
};

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * The welcome email (2026-12-10): sent when an admin creates a user. Short
 * Hindi + English, readable on a phone (one column, large button), the
 * colour logo, the person's details, and a one-time "Set your password"
 * link (the reset-token flow, valid 48 hours). Never a password.
 */
export function buildWelcomeEmail({ name, loginEmail, role, createdBy, setPasswordUrl, webUrl }) {
  const [roleEn, roleHi] = ROLE_LABELS[role] || [role, role];
  const web = String(webUrl || "").replace(/\/+$/, "");
  const appUrl = `${web}/app`;
  const logoUrl = `${web}/email/smartrays-logo.png`;
  const row = (labelEn, labelHi, value) => `
            <tr>
              <td style="padding:6px 0;color:#5b6475;font-size:14px;width:40%;vertical-align:top">${labelEn}<br><span style="font-size:13px">${labelHi}</span></td>
              <td style="padding:6px 0;color:#1f2937;font-size:15px;font-weight:600;vertical-align:top;word-break:break-word">${value}</td>
            </tr>`;

  const subject = "Your Smartrays account is ready / आपका Smartrays अकाउंट तैयार है";
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:#f3f5f9;font-family:Arial,Helvetica,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f9">
    <tr><td align="center" style="padding:16px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e3e8f0">
        <tr><td style="background:#163b78;padding:20px;text-align:center">
          <div style="display:inline-block;background:#ffffff;border-radius:12px;padding:10px 14px">
            <img src="${escapeHtml(logoUrl)}" alt="Smartrays" width="160" style="display:block;width:160px;max-width:100%;height:auto;border:0">
          </div>
        </td></tr>
        <tr><td style="padding:24px 20px 8px">
          <h1 style="margin:0 0 4px;font-size:22px;color:#163b78">Welcome, ${escapeHtml(name)}!</h1>
          <p style="margin:0 0 16px;font-size:18px;color:#163b78">स्वागत है, ${escapeHtml(name)}!</p>
          <p style="margin:0 0 6px;font-size:15px;line-height:1.5;color:#1f2937">Your Smartrays account is ready. Set your own password to sign in.</p>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#1f2937">आपका Smartrays अकाउंट तैयार है। लॉग इन करने के लिए अपना पासवर्ड बनाएँ।</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e3e8f0;border-bottom:1px solid #e3e8f0;margin-bottom:20px">${row("Name", "नाम", escapeHtml(name))}${row("Login email", "लॉग इन ईमेल", escapeHtml(loginEmail))}${row("Role", "पद", `${escapeHtml(roleEn)} / ${escapeHtml(roleHi)}`)}${row("Created by", "किसने बनाया", escapeHtml(createdBy))}
          </table>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
            <a href="${escapeHtml(setPasswordUrl)}" style="display:block;background:#1d8343;color:#ffffff;text-decoration:none;font-size:17px;font-weight:700;padding:16px 20px;border-radius:10px;text-align:center">Set your password / अपना पासवर्ड बनाएँ</a>
          </td></tr></table>
          <p style="margin:12px 0 20px;font-size:13px;line-height:1.5;color:#5b6475;text-align:center">This link works once and expires in 48 hours.<br>यह लिंक एक बार चलेगा और 48 घंटे में बंद हो जाएगा।</p>
          <p style="margin:0 0 6px;font-size:14px;line-height:1.5;color:#1f2937">Then sign in at <a href="${escapeHtml(web)}" style="color:#163b78;font-weight:700">${escapeHtml(web.replace(/^https?:\/\//, ""))}</a> or in the Android app: <a href="${escapeHtml(appUrl)}" style="color:#163b78;font-weight:700">${escapeHtml(appUrl.replace(/^https?:\/\//, ""))}</a></p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#1f2937">फिर वेबसाइट या Android ऐप में लॉग इन करें।</p>
        </td></tr>
        <tr><td style="padding:14px 20px;background:#f7f9fc;border-top:1px solid #e3e8f0;font-size:12px;line-height:1.5;color:#5b6475">
          If you were not expecting this, you can ignore this email — nobody can sign in with this link once it expires.<br>
          अगर आपको यह ईमेल अपेक्षित नहीं था तो इसे अनदेखा करें।
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = [
    `Welcome, ${name}! / स्वागत है, ${name}!`,
    "Your Smartrays account is ready. / आपका Smartrays अकाउंट तैयार है।",
    "",
    `Name / नाम: ${name}`,
    `Login email / लॉग इन ईमेल: ${loginEmail}`,
    `Role / पद: ${roleEn} / ${roleHi}`,
    `Created by / किसने बनाया: ${createdBy}`,
    "",
    "Set your password (works once, expires in 48 hours) / अपना पासवर्ड बनाएँ (48 घंटे तक):",
    setPasswordUrl,
    "",
    `Website: ${web}`,
    `Android app: ${appUrl}`,
  ].join("\n");

  return { subject, html, text };
}

export async function sendWelcomeEmail({ to, ...details }) {
  const { subject, html, text } = buildWelcomeEmail(details);
  await transporter.sendMail({ from: env.smtpFrom, to, subject, html, text });
}
