# App design system (v2, 2026-12-12)

The Android app looks and feels like the CRM web redesign: a professional
business app. The owner rejected the old big coloured tiles ("cheap, a kids'
launcher"). These rules hold for every role and every screen.

## Tokens (`src/theme`)

| Token | Value | Use |
| --- | --- | --- |
| `colors.brandNavy` / `colors.action` | `#163b78` | the brand AND the one action colour: primary buttons, links, the selected tab, icons |
| `colors.page` (= `canvas`) | `#f5f7fa` | light grey page behind the cards |
| `colors.card` | `#ffffff` | cards, rows, inputs |
| `colors.cardBorder` | `#e4e9f0` | thin card / row outline and dividers |
| `colors.inputBorder` | `#cfd6e0` | input and outline-button border |
| `colors.textPrimary` / `textLabel` / `textSecondary` / `textMuted` | ink 900 / 700 / 500 / 400 | text |
| `colors.navyTint` / `navyTintStrong` | navy 50 / 100 | soft square behind icons, avatars |
| `TONES` (`theme/tones.js`) | the web's status tones | **status chips only**: green done, amber waiting, red problem, blue in hand, grey not started |

No other colours. Status colours (TONES) appear ONLY inside chips and as the
4dp left border of an `AlertCard` — never as a tile, button or box
background. No coloured icon circles: every icon is navy on `navyTint`. Red
text is for errors, overdue and Log out only.

Type: **Inter** (the web's font, `android/app/src/main/res/font/inter.xml`),
sizes **12 / 14 / 16 / 20 / 24 only** (`FONT_SIZES`; the one exception is the tab bar's 11sp labels), weights 400–700,
sentence case, never uppercase. Use the `typography` tokens
(`display`, `title`, `heading`, `body`, `bodyStrong`, `label`, `small`,
`caption`, `kpi`, `button`); a raw `fontSize` must be one of the five sizes and
carry `fontFamily: "Inter"` (a test checks both).

Spacing: the 4px scale (`spacing`). Screens 16 at the sides; cards 16
inside; 24 between sections. Radius: cards and rows 12 (`radius.lg`), inputs
and buttons 8 (`radius.md`), chips round (`radius.full`).

Tap targets: never under 48dp (`layout.minTap`). Rows 56dp, buttons 48dp (52 large).

## Components (`src/components`)

| Component | What |
| --- | --- |
| `Screen` | safe area, grey page, scroll, pull to refresh (`onRefresh`), offline line, `footer` for a sticky bar |
| `ScreenHeader` | a screen's title (20) + line under it + back arrow |
| `AppHeader` | the 56dp white bar on every tab: colour logo left, bell with count right (opens Messages) |
| `AlertCard` | slim alert: white card, 4dp amber/red left border, small icon, one line, text button |
| `Card` | white, 12 radius, thin border, soft shadow, 16 padding |
| `ListRow` | icon · title · subtitle · value/chip/badge · chevron (settings-style) |
| `ListGroup` | rows in one white card, split by thin lines, optional heading |
| `SectionTitle` | 16 semibold heading with an optional "See all" link |
| `StatCard` / `StatRow` | a small stat: number (20 bold) + label (12), three in a row; a tap opens the list |
| `QuickActionGrid` | a white card, 4 columns: 24dp navy outline icon in a 44dp light-navy circle, 12sp label under |
| `Chip` (= `StatusPill`, `Tag`) | status chip: tone background, dot, 12 text |
| `Button` | primary (navy), secondary (white + outline), danger, ghost |
| `TextField` | label above (14 medium), 48dp field, error under |
| `FormSection` | a white card grouping fields under a heading |
| `StickyFooter` | the form's main button, always on screen (pass as `Screen` `footer`) |
| `SearchBar` | magnifier, words, clear |
| `ChoiceChips` / `SegmentedControl` | filters on top of a list |
| `EmptyState` | small icon + one short line (+ optional button) |
| `Checklist` | numbered steps with a tick when done (setup screens) |
| `Illustration` | the small navy picture on top of a setup / info screen |
| `Avatar` | initials in a soft navy circle |

## Screens

- **Home** (every role, the owner's exact layout, light grey #F5F7FA, scrolls):
  1. `AppHeader` (tab header, 56dp): logo left, bell with badge right.
  2. Greeting: "Good afternoon, <first name>" (20, navy), date · role under it (12, grey).
  3. `AlertCard` only when needed (e.g. "Shift running 10 h — please check out" · Check out).
  4. Shift card (`TodayShiftCard`): chip On shift / Not checked in / Checked out,
     "In 09:58 · 6 h 12 m", one full-width navy 48dp button — the only big button.
     The admin (no check-in) gets the Live map rows instead.
  5. Three `StatCard`s: Open work · Leave balance (Staff in for the admin) · Messages.
  6. "Quick actions": `QuickActionGrid`, per role, at most 8.
  7. "Today": `TodayList` rows (icon, title, subtitle, status chip, chevron) + "View all".
- **Tabs** (every role, 5): Home · Work · Leave · Messages · Me — white, navy
  active, grey inactive, 24dp icons, 11sp labels. Team, money, leads,
  customers, AMC, payroll, reports are rows inside Work (`tabs.config.js`).
- **Lists**: search / filter chips on top, rows (12 radius, 16 padding),
  status chips, pull to refresh, `EmptyState` with one short line. Count
  filters are chips with the number in the label, never coloured tiles.
- **Forms**: `FormSection`s, labels above fields, main button in a
  `StickyFooter`.
- **Setup**: clean white cards, a small `Illustration`, a numbered
  `Checklist`, one primary button.
- **Me**: profile card, grouped rows, Log out, the app version.
- Hindi + English for every word (`t()`; `i18n/coverage.test.js`).
