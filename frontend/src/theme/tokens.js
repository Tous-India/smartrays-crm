/**
 * Smartrays design tokens: the ONE place colours, spacing, radius, shadows and
 * type are defined (UI redesign 2026-12). Everything else reads from here:
 * - `antdTheme.js` turns these into Ant Design ConfigProvider tokens, so every
 *   Ant component inherits them;
 * - `styles/index.css` `@theme` mirrors the same values as CSS variables, so
 *   Tailwind utilities (`bg-navy-700`, `text-ink-500`, `shadow-card`) match;
 * - `status.js` maps every status in the product to one of the `tone`s below.
 * Documented in `.context/design-system.md`. Change a value here AND in the
 * `@theme` block (a test checks they agree).
 *
 * Brand: navy #163b78 and the logo green #1d8343 are fixed. Contrast figures
 * are on white unless stated, measured from painted pixels.
 */

/** Brand navy, built around the logo's #163b78 (= 700). */
export const navy = {
  50: "#eef3fb",
  100: "#dbe5f5",
  200: "#b8cbeb",
  300: "#8ea9da",
  400: "#5d80c2",
  500: "#3a61a8",
  600: "#24498f",
  700: "#163b78", // brand: 10.2:1
  800: "#112f61",
  900: "#0c234a",
  950: "#081833",
};

/** Logo green #1d8343 (= 600). For text use 700 (6.9:1); 600 is 4.9:1. */
export const green = {
  50: "#ecf8f0",
  100: "#d3efdd",
  200: "#a8dfbb",
  300: "#73c793",
  400: "#41a96a",
  500: "#26924f",
  600: "#1d8343", // logo
  700: "#176a37",
  800: "#13532c",
  900: "#0e4023",
};

/** Neutral greys ("ink"), slightly cool to sit with the navy. */
export const ink = {
  0: "#ffffff",
  25: "#fcfcfd",
  50: "#f8fafc",
  100: "#f1f4f8",
  200: "#e4e9f0",
  300: "#cfd6e0",
  400: "#98a2b3",
  500: "#5b6478", // secondary text: 5.9:1 (was #667085; small captions painted under 4.5 on phones)
  600: "#475467", // body-secondary: 7.4:1
  700: "#344054",
  800: "#1d2939",
  900: "#101828", // primary text: 17.7:1
};

/** Page canvas behind cards. */
export const canvas = "#f4f6fa";

/**
 * Semantic tones. `fg` is text on `bg` (all ≥ 4.5:1 on their own `bg` and on
 * white), `solid` is a filled dot/bar/chart colour, `border` the soft outline.
 * `tag` is the Ant Design preset colour name a <Tag> uses for that tone, so
 * existing `color="green"` call sites keep working; `styles/index.css` repaints
 * those presets with these values.
 */
export const tones = {
  success: { fg: "#067647", bg: "#ecfdf3", border: "#abefc6", solid: "#17b26a", tag: "green" },
  warning: { fg: "#b54708", bg: "#fffaeb", border: "#fedf89", solid: "#f79009", tag: "gold" },
  danger: { fg: "#b42318", bg: "#fef3f2", border: "#fecdca", solid: "#f04438", tag: "red" },
  info: { fg: "#175cd3", bg: "#eff8ff", border: "#b2ddff", solid: "#2e90fa", tag: "blue" },
  progress: { fg: "#3538cd", bg: "#eef4ff", border: "#c7d7fe", solid: "#6172f3", tag: "geekblue" },
  accent: { fg: "#6927da", bg: "#f4f3ff", border: "#d9d6fe", solid: "#875bf7", tag: "purple" },
  teal: { fg: "#0e7090", bg: "#ecfdff", border: "#a5f0fc", solid: "#06aed4", tag: "cyan" },
  orange: { fg: "#b93815", bg: "#fef6ee", border: "#f9dbaf", solid: "#ef6820", tag: "orange" },
  neutral: { fg: "#344054", bg: "#f2f4f7", border: "#e4e7ec", solid: "#98a2b3", tag: "default" },
};

/**
 * Soft pastel lead cards (owner, 15 Dec 2026): no thick left stripe. A hot
 * lead is peach, an overdue follow-up rose (hot + overdue = rose). Chip text
 * on chip background: hot 6.1:1, overdue 6.7:1 (WCAG AA).
 */
export const leadCard = {
  hot: { bg: "#FFF4EC", border: "#FFE0CC", chipBg: "#FFE6D5", chipFg: "#9A3412" },
  overdue: { bg: "#FFF1F2", border: "#FFD9DD", chipBg: "#FFE4E6", chipFg: "#9F1239" },
};

/** Which pastel a lead card gets: "overdue" wins over "hot"; otherwise "normal". */
export function leadCardTone({ isHot, overdue }) {
  if (overdue) return "overdue";
  if (isHot) return "hot";
  return "normal";
}

/** 4 px spacing scale (px). Tailwind's own 4 px scale matches it 1:1. */
export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48 };

export const radius = { sm: 6, md: 8, lg: 12, xl: 16, full: 999 };

export const shadow = {
  xs: "0 1px 2px rgba(16, 24, 40, 0.05)",
  card: "0 1px 3px rgba(16, 24, 40, 0.06), 0 1px 2px rgba(16, 24, 40, 0.04)",
  raised: "0 4px 8px -2px rgba(16, 24, 40, 0.08), 0 2px 4px -2px rgba(16, 24, 40, 0.04)",
  overlay: "0 12px 24px -4px rgba(16, 24, 40, 0.12), 0 4px 8px -2px rgba(16, 24, 40, 0.05)",
};

/**
 * Type. Inter (self-hosted, variable 100–900) for everything; Montserrat 700
 * (self-hosted, the login heading's face) for page titles and the brand only.
 * Sizes in px / line-height px.
 */
export const fontFamily = {
  sans: '"Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", "Helvetica Neue", Arial, sans-serif',
  display: '"Montserrat", "Inter", ui-sans-serif, system-ui, sans-serif',
};

export const type = {
  caption: [12, 16],
  small: [13, 20],
  body: [14, 22],
  lead: [16, 24],
  h4: [16, 24],
  h3: [18, 26],
  h2: [20, 28],
  h1: [24, 32], // page title (Montserrat)
  kpi: [28, 36], // dashboard numbers (Inter, tabular)
};

export const layout = { siderWidth: 248, siderCollapsedWidth: 72, topbarHeight: 64, contentMaxWidth: 1600 };
