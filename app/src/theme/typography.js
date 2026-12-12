import { colors } from "./colors";

/**
 * Type (2026-12-12, app redesign v2): ONE font — Inter, the CRM web's font
 * (android/app/src/main/res/font/inter.xml, four weights) — and five sizes
 * only: 12 · 14 · 16 · 20 · 24. Sentence case everywhere, no capitals
 * shouting. 2026-12-12 (owner: "text is too large"): body text is 14, as on
 * the web; the phone's own font-size setting still scales on top.
 *
 *   display  24 bold      a big figure (rare)
 *   title    20 semibold  a screen's title, the greeting on Home
 *   heading  16 semibold  a section heading, a card's title
 *   body     14 regular   what people read
 *   label    14 medium    a form field's label
 *   small    12 regular   the line under a row's title
 *   caption  12 regular   dates, hints, chips
 *   kpi      20 bold      the number on a stat card
 *   button   14 semibold  the words on a button
 */
export const FONT_FAMILY = "Inter";
export const FONT_SIZES = [12, 14, 16, 20, 24];

const font = { fontFamily: FONT_FAMILY };

export const typography = {
  display: { ...font, fontSize: 24, lineHeight: 32, fontWeight: "700", color: colors.textPrimary },
  title: { ...font, fontSize: 20, lineHeight: 28, fontWeight: "600", color: colors.textPrimary },
  heading: { ...font, fontSize: 16, lineHeight: 24, fontWeight: "600", color: colors.textPrimary },
  subtitle: { ...font, fontSize: 14, lineHeight: 20, fontWeight: "400", color: colors.textSecondary },
  label: { ...font, fontSize: 14, lineHeight: 20, fontWeight: "500", color: colors.textLabel },
  body: { ...font, fontSize: 14, lineHeight: 20, fontWeight: "400", color: colors.textPrimary },
  bodyStrong: { ...font, fontSize: 14, lineHeight: 20, fontWeight: "500", color: colors.textPrimary },
  small: { ...font, fontSize: 12, lineHeight: 16, fontWeight: "400", color: colors.textSecondary },
  button: { ...font, fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.textOnBrand },
  kpi: { ...font, fontSize: 20, lineHeight: 28, fontWeight: "700", color: colors.textPrimary },
  caption: { ...font, fontSize: 12, lineHeight: 16, fontWeight: "400", color: colors.textSecondary },
};
