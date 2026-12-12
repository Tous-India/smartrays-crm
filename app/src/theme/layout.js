/**
 * Sizes every screen shares (2026-12-12, app redesign v2). Nothing a person
 * taps is smaller than `minTap` (Android's 48dp); the look stays compact —
 * clean layout, not giant tiles.
 */
export const layout = {
  // The smallest thing anyone taps: a back arrow, the bell, a chip.
  minTap: 48,
  // A normal button and the main one at the bottom of a form.
  button: 48,
  buttonLarge: 52,
  // A list row and a stat card.
  listItem: 56,
  kpiCard: 84,
  // The bottom tab bar, above the phone's own navigation bar.
  tabBar: 64,
  // The header with the logo and the bell, on every tab.
  appHeader: 56,
  // Inside a card, and the gap at the screen's sides.
  cardPadding: 16,
  screenPadding: 16,
};
