/**
 * The CRM's colours on the phone (2026-12-12, app redesign v2) — the web's
 * design tokens (frontend/src/theme/tokens.js), value for value:
 *
 *   navy 700  the brand and the ONE action colour (buttons, links, the tab
 *             you are on, icons)
 *   canvas    the light grey page behind the white cards
 *   ink       text and the thin card outlines
 *
 * Status colours (green / amber / red / blue) live in tones.js and are used
 * only for status chips, never to decorate a tile or an icon.
 */
export const colors = {
  brandNavy: "#163b78",
  brandNavyDark: "#112f61",
  brandGreen: "#1d8343",
  // The one colour for actions (= the brand navy, as the web's primary buttons).
  action: "#163b78",

  // Kept for the sign-in screens' brand panel and splash.
  gradientNear: "#163b78",
  gradientMid: "#10607f",
  gradientFar: "#0d6e52",
  brandPanel: "#f7f3ec",
  brandPanelAlt: "#f1f4f8",

  // Surfaces: the web's canvas behind cards, the white card, the outlines.
  page: "#f5f7fa",
  canvas: "#f5f7fa",
  card: "#ffffff",
  border: "#cfd6e0",
  inputBorder: "#cfd6e0",
  cardBorder: "#e4e9f0",
  // A pressed row / cell.
  pressed: "#f1f4f8",

  // Text — the web's ink 900 / 700 / 500 / 400.
  textPrimary: "#101828",
  textLabel: "#344054",
  textSecondary: "#5b6478",
  textMuted: "#98a2b3",
  textOnBrand: "#ffffff",

  // Errors: the web's danger tone.
  danger: "#b42318",
  dangerBg: "#fef3f2",
  dangerBorder: "#fecdca",

  disabled: "#98a2b3",
  disabledBg: "#e4e9f0",

  // Navy 50 / 100: behind icons, the selected chip, avatars.
  navyTint: "#eef3fb",
  navyTintStrong: "#dbe5f5",
};
