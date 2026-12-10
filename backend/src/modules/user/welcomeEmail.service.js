import User from "./user.model.js";
import ApiError from "../../utils/ApiError.js";
import { issuePasswordSetLink } from "../auth/auth.service.js";
import { isEmailConfigured, sendWelcomeEmail } from "../../services/email.service.js";
import { env } from "../../config/env.js";

/** How long the welcome email's "Set your password" link works. */
export const WELCOME_LINK_TTL_MS = 48 * 60 * 60 * 1000;

/**
 * Emails a new user their welcome (2026-12-10). Never throws: creating the
 * account must succeed whether or not the email goes, so the outcome is
 * returned — `{ sent: true }` or `{ sent: false }` — for the admin to see.
 * The reason a send failed goes to the server log, never to the client.
 */
export async function sendWelcomeToUser(user, createdByName) {
  try {
    if (!isEmailConfigured()) {
      console.warn("[welcome] email settings are missing; welcome email not sent");
      return { sent: false };
    }

    const setPasswordUrl = await issuePasswordSetLink(user, WELCOME_LINK_TTL_MS, { welcome: true });
    await sendWelcomeEmail({
      to: user.email,
      name: user.name,
      loginEmail: user.email,
      role: user.role,
      createdBy: createdByName || "Smartrays",
      setPasswordUrl,
      webUrl: env.clientOrigin,
    });
    return { sent: true };
  } catch (error) {
    console.error(`[welcome] welcome email could not be sent: ${error.message}`);
    return { sent: false };
  }
}

/** "Resend welcome email" on the user's page: a fresh link replaces the old one. */
export async function resendWelcome(userId, createdByName) {
  const user = await User.findById(userId);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  if (!user.isActive) {
    throw new ApiError(400, "This account is deactivated. Reactivate it before sending the welcome email.");
  }

  return sendWelcomeToUser(user, createdByName);
}
