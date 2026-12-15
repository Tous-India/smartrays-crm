import { t } from "../i18n";

/** The same email test the backend's validators use (auth.validation.js). */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Client-side checks for the sign-in form — the ones the server would make
 * anyway, run first so an empty field never costs a round trip. Returns a
 * map of field → message; empty when the form may be submitted.
 */
export function validateLoginForm({ email, password }) {
  const errors = {};

  if (!email || !email.trim()) {
    errors.email = t("Email is required");
  } else if (!EMAIL_PATTERN.test(email.trim())) {
    errors.email = t("Enter a valid email address");
  }

  if (!password) {
    errors.password = t("Password is required");
  }

  return errors;
}

/** The first sign-in's own password: long enough, and typed the same twice. */
export function validateNewPasswordForm({ newPassword, repeatPassword }) {
  const errors = {};

  if (!newPassword || newPassword.length < 8) {
    errors.newPassword = t("Password must be at least 8 characters");
  } else if (newPassword !== repeatPassword) {
    errors.repeatPassword = t("The two passwords are not the same");
  }

  return errors;
}

/** A TOTP code is six digits; a recovery code is longer. Either way, not empty. */
export function validateTwoFactorForm({ token }) {
  const errors = {};

  if (!token || !token.trim()) {
    errors.token = t("Enter the code from your authenticator app, or a recovery code");
  }

  return errors;
}
