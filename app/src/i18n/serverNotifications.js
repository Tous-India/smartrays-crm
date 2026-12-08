import { isHindi } from "../i18n";

/**
 * Notification texts in Hindi (2026-12-08). The server writes a
 * notification's title and body in English (and stays unchanged); the app
 * shows them in Hindi when the phone is in Hindi — the in-app list, the
 * banner for one that arrives while the app is open.
 *
 * PATTERNS: [field ("title" | "body"), regular expression, (match) => Hindi].
 * An unknown text stays as the server wrote it (names and numbers inside a
 * notification are worth more than a vague Hindi line).
 */
export const PATTERNS = [
];

function translate(field, text) {
  if (!text) {
    return text;
  }

  for (const [patternField, pattern, render] of PATTERNS) {
    if (patternField !== field) continue;
    const match = String(text).match(pattern);
    if (match) return render(match);
  }

  return text;
}

/** `{ ...notification, title, body }` in the app's language. */
export function localizeNotification(notification) {
  if (!notification || !isHindi()) {
    return notification;
  }

  return { ...notification, title: translate("title", notification.title), body: translate("body", notification.body) };
}
