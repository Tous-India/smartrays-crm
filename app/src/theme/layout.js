/**
 * Sizes every screen shares (2026-12-11, app redesign B1). Field staff tap
 * with thumbs, often outdoors: nothing a person taps is smaller than
 * `minTap` (Android's 48dp guideline), the main buttons are bigger still.
 */
export const layout = {
  // The smallest thing anyone taps: a back arrow, the bell, a list row.
  minTap: 48,
  // A normal button and a big one (the main action on a screen).
  button: 52,
  buttonLarge: 60,
  // A row in a list (ListItem) and a KPI card.
  listItem: 64,
  kpiCard: 104,
  // The bottom tab bar, above the phone's own navigation bar.
  tabBar: 64,
  // The header with the logo and the bell, on every tab.
  appHeader: 60,
};
