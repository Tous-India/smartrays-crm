/**
 * The server's messages in Hindi (2026-12-08). The backend answers in
 * English and stays unchanged; the app shows its words in Hindi when the
 * phone is in Hindi. Three layers, tried in order:
 *
 *   EXACT     the message word for word → Hindi
 *   PATTERNS  a message with a number or a name in it → Hindi, keeping them
 *   by status an unknown message never reaches staff in English: a short
 *             Hindi line for its kind of refusal (generalMessageForStatus)
 *
 * Only Hindi is looked up; in English the server's own words are shown.
 */
export const EXACT = {
};

/** [regular expression, (match) => Hindi] — the match's groups carry the numbers and names. */
export const PATTERNS = [
];

const BY_STATUS = {
  400: "यह नहीं हो सका। जानकारी जाँचकर फिर से कोशिश करें।",
  401: "आपका लॉग-इन खत्म हो गया। फिर से लॉग-इन करें।",
  403: "आपको यह करने की अनुमति नहीं है।",
  404: "यह नहीं मिला। हो सकता है हटा दिया गया हो।",
  409: "यह पहले से हो चुका है।",
  413: "फ़ोटो बहुत बड़ी है।",
  429: "बहुत बार कोशिश हुई। थोड़ी देर बाद फिर करें।",
};
const SERVER_TROUBLE = "सर्वर में दिक्कत है। थोड़ी देर बाद फिर कोशिश करें।";
const GENERAL = "कुछ गड़बड़ हो गई। फिर से कोशिश करें।";

export function generalMessageForStatus(status) {
  if (status >= 500) return SERVER_TROUBLE;
  return BY_STATUS[status] || GENERAL;
}

/** The server's message in Hindi, or null when it is not a known one. */
export function knownServerMessageInHindi(message) {
  const text = String(message || "").trim();

  if (Object.prototype.hasOwnProperty.call(EXACT, text)) {
    return EXACT[text];
  }

  for (const [pattern, render] of PATTERNS) {
    const match = text.match(pattern);

    if (match) {
      return render(match);
    }
  }

  return null;
}
