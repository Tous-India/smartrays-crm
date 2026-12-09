# Smartrays CRM — design system (web)

Introduced by the UI redesign of December 2026 on the `ui-redesign-2026-12` branch. The goal is a calm, confident,
premium business product that stays fast and easy to use for a busy solar-company owner.

**Visual only.** No business rule, API call, permission or calculation changes because of this system.

## 1. Where things live (one place each)

| What | File |
|---|---|
| Tokens: colours, tones, spacing, radius, shadows, type, layout sizes | `frontend/src/theme/tokens.js` |
| Ant Design theme (every Ant component inherits it) | `frontend/src/theme/antdTheme.js` → `<ConfigProvider theme>` in `App.jsx` |
| Tailwind utilities with the same values | `@theme` block at the top of `frontend/src/styles/index.css` |
| **Every status colour** (leads, attendance, live staff, complaints, priority, leave, expenses, visits, payroll, customers, AMC, follow-ups) | `frontend/src/theme/status.js` |
| Shared building blocks | `frontend/src/components/ui/` (`PageHeader`, `SectionCard`, `EmptyState`, `ErrorState`, `KpiCard`, `StatusTag`, `StatusDot`) |
| App shell (sidebar, top bar, content surface) | `frontend/src/layouts/MainLayout.jsx` |

`frontend/src/theme/tokens.test.js` checks three things: that `tokens.js` and the CSS `@theme` agree, that every tone's
text clears 4.5:1, and that the tag repaint matches the tones. If you change a value, change it in both places.

## 2. Colour

- **Brand navy** `#163b78` is `navy-700`. It is the primary colour for buttons, links, focus, active tabs and selected
  states. The full scale runs `navy-50 … navy-950`; the sidebar is `navy-950`→`navy-900`.
- **Logo green** `#1d8343` is `leaf-600`. Use it for success accents and the active-item bar in the sidebar (`leaf-400`
  on dark). For green text on white use `leaf-700` (6.9:1).
- **Neutrals (`ink`)**:
  - `ink-900` is primary text (17.7:1).
  - `ink-600` is secondary text (7.4:1).
  - `ink-500` is captions and labels (4.8:1). Do not use `ink-500` for long text, and never lighter than `ink-500`
    for text.
  - `ink-200` is borders and `ink-50`/`ink-100` are fills.
- The page canvas is `canvas` (`#f4f6fa`). Cards are white.
- **Tones** (`tokens.tones`): `success`, `warning`, `danger`, `info`, `progress`, `accent`, `teal`, `orange` and
  `neutral`. Each has:
  - `fg`: text, ≥ 4.5:1 on its own `bg` and on white;
  - `bg`: the tint;
  - `border`;
  - `solid`: dots, bars, chart series and map markers;
  - `tag`: the Ant preset name.

  Tailwind exposes `text-success-fg`, `bg-danger-bg`, `border-warning-border`, `bg-info-solid` and so on.
- Ant Tag presets (`green`, `gold`, `red`, `blue`, `geekblue`, `purple`, `cyan`, `orange`, `default`) are repainted
  once in `index.css` with the tone pairs, because Ant's own preset text fails 4.5:1. Keep using
  `<Tag color="green">` or, better, `<StatusTag domain status>`.

## 3. Status colours: one mapping

`theme/status.js` → `STATUS_TONES[domain][status] = tone`. Meaning is the same everywhere:

| Tone | Means |
|---|---|
| success | done, approved, present, verified, at site, active |
| warning | waiting on someone, pending, stationary, due today |
| danger | problem, declined, absent, overdue, not at site, not assigned, location off |
| info | assigned, moving, scheduled |
| progress | on the way |
| accent | on leave (everywhere — it used to be blue in one place, purple in another, indigo in a third) |
| neutral | not started, inactive, checked out, not checked in, disconnected |

Lead stages are a sequence, not good or bad, so they spread across `neutral → teal → accent → orange → warning →
success / danger`.

How to use it:
- `statusTagColor(domain, status)`, or `<StatusTag domain="leave" status="approved">Approved</StatusTag>`.
- `statusTone(domain, status).solid` for dots and charts.
- The domain constants files (`LEAD_STATUS_COLORS`, `LEAVE_STATUS_COLORS`, `ATTENDANCE_STATUS_COLORS`,
  `CUSTOMER_STATUS_COLORS`, `STAFF_STATUS`, `PRIORITIES`, `VISIT_STATUS`, expense `STATUS_TAGS`) are now built from
  this file. **Never hard-code a status colour in a component again.**

## 4. Type

- **Inter** (self-hosted variable font, `assets/fonts/inter-latin-wght-normal.woff2`, OFL, `font-display: swap`) is
  used for everything. Body text is 14/22. Numbers use `tabular-nums` (on by default in tables and Statistic).
- **Montserrat 700** (self-hosted, the login heading's face) is used **only** for page titles (`PageHeader`,
  `font-display`) and the brand. It is never used for body text.
- Scale:

  | Role | Size / line height (px) |
  |---|---|
  | caption | 12/16 |
  | small | 13/20 |
  | body | 14/22 |
  | card title | 15/24 semibold |
  | section | 18/26 |
  | page title | 22–24/32 Montserrat |
  | KPI number | 26–28/32 Inter semibold |

- Eyebrows and labels: 11–12 px, uppercase, `tracking-wider`, `ink-500`, semibold.

## 5. Space, radius, shadow

- Spacing uses a 4 px scale (Tailwind's own): 4, 8, 12, 16, 20, 24, 32, 40, 48.
  - Card padding: 20 px (16 px on phones).
  - Gap between cards: 16 px (12 px on phones).
  - Page header to content: 24 px.
- Radius:
  - `sm` 6: chips, small buttons;
  - `md` 8: inputs, buttons;
  - `lg` 12: cards, tables;
  - `xl` 16: modals;
  - `full` 999: tags and pills.
- Shadow:
  - `shadow-card`: every card, a 1 px soft shadow plus the `ink-200` border;
  - `shadow-raised`: hover on clickable cards;
  - `shadow-overlay`: dropdowns, popovers and modals.

  No heavy or coloured shadows.

## 6. Patterns

- **Page**: `<PageHeader title description extra={primary action(s)} />`, then content. The title is the page's only
  `<h1>`. The primary action sits on the right and wraps below the title on phones.
- **Content surface**:
  - The dashboard sits on the canvas as separate cards.
  - Every other page sits in one white surface (`app-page-surface`, given by `MainLayout`). Inside it, group with
    dividers or light `ink-50` panels, not nested shadows.
- **Cards**: `<SectionCard title subtitle icon extra isLoading error onRetry isEmpty emptyTitle>`. It has built-in
  states: a skeleton while loading, an inline error with "Try again", and a calm empty state. One failing request only
  ever affects its own card.
- **KPI**: `<KpiCard icon label value delta goodWhen highlight to>`. The change is coloured by meaning: more Money In is
  good, more complaints is bad.
- **Tables**:
  - Ant `Table` with the theme: `ink-50` header in `ink-600` 12–13 px semibold, 12 px row padding, hover `ink-50`.
  - Use `sticky` headers on long lists, right-aligned money, and row actions as icon buttons (with tooltip and
    aria-label) in the last column.
  - On phones use a card list or a horizontally scrolling table *inside its own box* — the page itself never scrolls
    sideways.
- **Forms**: group fields under small section labels; two columns from `md` up and one on phones. The primary button
  sits bottom-right.
- **Filters**: one toolbar row above the table — search on the left, filters, then actions on the right. It wraps on
  narrow screens.
- **Empty / error / loading**: always `EmptyState` / `ErrorState` / `Skeleton`. Never a blank card, and never a bare
  spinner in the middle of a page.

## 7. Rules kept from before

- **§7.59 loading-button contrast**: a solid button that is loading keeps the navy background and white text
  (`.auth-submit-button.ant-btn-loading`). Don't fade a busy primary button.
- **Indian formats**: money is `₹1,23,456` (`en-IN` grouping, `utils` formatters), and dates are `DD MMM YYYY` /
  `DD/MM/YYYY` as each page already does. Reuse the existing formatters and never reformat by hand.
- **Maps**: OpenStreetMap tiles only (`constants/mapTiles.constants.js`). There is no Google Maps on the web.
- **Contrast**: text ≥ 4.5:1 on its painted background. This is checked from painted pixels in a real browser, not
  only from CSS values.
- **No new paid fonts or libraries.** Charts use the existing `@ant-design/charts`.

## 8. App shell

- **Sidebar** (248 px, or 72 px collapsed to icons on desktop; the choice is remembered):
  - deep navy with the white logo;
  - sections Sales · Customers · Money · Team · Admin (`More` for employees);
  - the active item is a soft white pill with a green bar;
  - badge counts are kept, and become a dot on the icon when collapsed.
- **Mobile (< 992 px)**: the sidebar is an off-canvas drawer with a backdrop. The menu button sits in the top bar's top
  left and the drawer closes on every navigation.
- **Top bar** (64 px, white): the section and current page on the left; the clock (from `xl` up), attendance control
  (not for admin), notifications, settings and profile on the right. There is no global search because no search
  endpoint exists.
