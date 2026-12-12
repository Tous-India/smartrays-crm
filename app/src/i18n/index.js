import { create } from "zustand";
import hi from "./hi";
import { writeSetting } from "../store/settingsStorage";

/**
 * Hindi and English (2026-12-08, owner's tap-only brief). Hindi is the
 * default; English is one tap away (Me → Language, and on the sign-in
 * screen).
 *
 * THE RULE: every word a person reads goes through `t()`, written in
 * English — the English IS the key:
 *
 *   t("Check In")                      → "Check In" / "चेक इन"
 *   t("Hello, {name}", { name })       → placeholders in braces
 *
 * A word kept in a constant map (status labels, categories) is marked with
 * `markT("Approved")` where it is defined and passed through `t()` where it
 * is shown. `src/i18n/coverage.test.js` reads every `t("…")` and
 * `markT("…")` in the source and fails when the Hindi file lacks one, so a
 * missing translation is a failing test, not an English word on a Hindi
 * screen.
 *
 * A language change re-mounts the navigation tree (RootNavigator keys it by
 * language and restores the route), so a `t()` call anywhere — a screen, a
 * util — picks up the new language without a hook.
 */
export const LANGUAGES = { HI: "hi", EN: "en" };
// Owner, 12 Dec 2026: English only — no language choice anywhere in the app.
// The Hindi dictionary and t() stay in place, unused, so this is one line to undo.
export const DEFAULT_LANGUAGE = LANGUAGES.EN;
const LANGUAGE_SETTING = "app.language";

const DICTIONARIES = { hi };

// Tests read the English screens (jest.setup.js sets global.__TEST_LANGUAGE__ = "en").
const START_LANGUAGE = global.__TEST_LANGUAGE__ || DEFAULT_LANGUAGE;

export const useLanguageStore = create(() => ({ language: START_LANGUAGE, chosen: false }));

export function getLanguage() {
  return useLanguageStore.getState().language;
}

/** The current language, as a hook — for the few places that must re-render on a change. */
export function useLanguage() {
  return useLanguageStore((state) => state.language);
}

function interpolate(text, params) {
  if (!params) {
    return text;
  }

  return text.replace(/\{(\w+)\}/g, (match, key) => (params[key] === undefined || params[key] === null ? match : String(params[key])));
}

/** The text in the current language; English when no translation exists. */
export function t(text, params) {
  if (typeof text !== "string") {
    return text;
  }

  const dictionary = DICTIONARIES[getLanguage()];
  const translated = dictionary && Object.prototype.hasOwnProperty.call(dictionary, text) ? dictionary[text] : text;

  return interpolate(translated, params);
}

/** Marks an English string for translation where it is defined; `t()` translates it where it is shown. */
export function markT(text) {
  return text;
}

/** Sets the language for this session only (tests, previews). */
export function setLanguageNow(language) {
  useLanguageStore.setState({ language, chosen: true });
}

/** Sets the language and remembers it on the phone. */
export async function chooseLanguage(language) {
  setLanguageNow(language);
  await writeSetting(LANGUAGE_SETTING, language).catch(() => {});
}

/**
 * At launch: always English (owner, 12 Dec 2026). A phone that had chosen
 * Hindi before is switched back, and the old choice is forgotten.
 */
export async function loadLanguage() {
  useLanguageStore.setState({ language: LANGUAGES.EN, chosen: true });
  await writeSetting(LANGUAGE_SETTING, LANGUAGES.EN).catch(() => {});
  return getLanguage();
}

export function isHindi() {
  return getLanguage() === LANGUAGES.HI;
}
