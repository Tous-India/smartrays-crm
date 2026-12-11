import { colors } from "./colors";

/**
 * Type scale matching frontend/src/constants/authStyles.constants.js:
 * title text-2xl semibold, subtitle text-sm slate-500, labels text-xs
 * uppercase semibold tracking-wider slate-600. Montserrat (the web's brand
 * heading) is not bundled yet; the system font carries the same weights.
 *
 * Bigger for field staff (2026-12-08): body 16, small 14, title 26 — read on
 * a small phone, often outdoors, by people who are not used to reading on a
 * screen. The phone's own font-size setting still scales on top.
 */
export const typography = {
  title: {
    fontSize: 26,
    fontWeight: "600",
    letterSpacing: -0.3,
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: 15,
    color: colors.textSecondary,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    color: colors.textLabel,
  },
  body: {
    fontSize: 16,
    color: colors.textPrimary,
  },
  small: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  button: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.textOnBrand,
  },
  // 2026-12-11 (redesign B1): a section heading inside a screen, the number
  // on a KPI card, and the small line under it.
  heading: {
    fontSize: 19,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  kpi: {
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.3,
    color: colors.textPrimary,
  },
  caption: {
    fontSize: 13,
    color: colors.textSecondary,
  },
};
