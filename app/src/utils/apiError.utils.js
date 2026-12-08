import { SESSION_EXPIRED_CODE } from "../constants/api.constants";
import { isHindi, t } from "../i18n";
import { generalMessageForStatus, knownServerMessageInHindi } from "../i18n/serverMessages";

/**
 * The message a screen shows for a failed request: the backend's own
 * `message` when there is one (validation text, "Invalid email or password",
 * the 2FA lockout), a plain network line when the server was never reached,
 * and a generic fallback otherwise. Backend messages are never swallowed.
 *
 * In Hindi (2026-12-08) the server's message is shown in Hindi: a known one
 * word for word (src/i18n/serverMessages.js), an unknown one as a short
 * Hindi line for its kind of refusal — never raw English, never a code.
 */
export function messageFromError(error, fallback) {
  const serverMessage = error?.response?.data?.message;

  if (serverMessage) {
    if (!isHindi()) {
      return serverMessage;
    }

    return knownServerMessageInHindi(serverMessage) || generalMessageForStatus(error.response.status);
  }

  if (error?.request && !error.response) {
    return t("Could not reach the server. Check your connection and try again.");
  }

  return localMessage(error?.message) || fallback || t("Something went wrong. Please try again.");
}

/**
 * A message the app itself threw (a location fix that failed, a camera
 * error). The app throws its own words through t() already; anything else —
 * a library's English ("Network Error") — becomes the general line in Hindi.
 */
function localMessage(message) {
  if (!message) {
    return null;
  }

  if (message === "Network Error" || /timeout of \d+ms exceeded/.test(message)) {
    return t("Could not reach the server. Check your connection and try again.");
  }

  if (!isHindi() || /[ऀ-ॿ]/.test(message)) {
    return message;
  }

  const known = knownServerMessageInHindi(message);

  if (known) {
    return known;
  }

  const translated = t(message);

  return translated !== message ? translated : t("Something went wrong. Please try again.");
}

/** True when the server answered at all (as opposed to a network failure). */
export function hasServerResponse(error) {
  return Boolean(error?.response);
}

export function isSessionExpired(error) {
  const errors = error?.response?.data?.errors;

  return Array.isArray(errors) && errors.some((entry) => entry?.code === SESSION_EXPIRED_CODE);
}
