# UI & Design Guide

The interface is HTML + Bootstrap 5.3 + a custom theme (`public/css/styles.css`) in the project
palette. Bootstrap is vendored under `public/vendor/bootstrap/`, so the app works offline.

## Design concept

A calm, "pastel ledger" look: paper-white cards over a soft aurora background, a dark gunmetal
sidebar for contrast, and aquamarine as the single strong accent. Serif display type is used only
on the login screen; the application itself stays in a clean sans-serif for dense financial data.

## Colour palette

| Name | Hex | Role in the UI |
|---|---|---|
| Aquamarine | `#8BE8CB` | Primary accent: brand tile, primary buttons, active nav item, progress fill |
| Cool Steel | `#7EA2AA` | Secondary: department chips, "Approved" badge, muted data accents |
| Lavender Grey | `#888DA7` | Tertiary: "Partially Liquidated" badge, background wash |
| Dusty Mauve | `#9C7A97` | Attention: error/destructive states, "Pending" badge, sparkle in the logo |
| Gunmetal | `#303633` | Ink: sidebar, headings, body text, "Reconciled" badge |

Supporting tints are derived from the palette: `#E3F8F0` (mint wash), `#EDF3F4` (steel wash),
`#EFF0F6` (lavender wash), `#F5EEF4` (mauve wash), `#F6F8F7` (paper), `#E3E8E5` (lines).

Contrast: body text is Gunmetal on white/paper (AAA). Buttons pair dark text with the light
aquamarine gradient (AAA). Badges use dark text on light tints. The one dark badge
("Reconciled") pairs aquamarine on gunmetal.

## Typography

- UI: `"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif`
- Display (login + brand): `Georgia, "Times New Roman", serif`
- Table headers use an uppercase micro-label (11-12 px, letter-spacing `.06em`).
- Money uses tabular figures (`font-variant-numeric: tabular-nums`).

## Logo

`public/assets/logo.svg` (also used as the favicon) is a rounded mint tile containing:

- a **peso glyph** (P with two bars) drawn as strokes - petty cash in the Philippine context,
- a **four-point sparkle** in Dusty Mauve, echoing the sparkle motif of the palette card.

The mark is paired with the wordmark **PettyCash** / "Liquidation System" in the sidebar.

## Background

`public/assets/bg-aurora.svg` - five blurred ellipses in the palette colours. Used at low opacity
behind the whole app (`.page-bg`) and fully on the login hero panel.

## Layout & components

- **App shell**: fixed gunmetal sidebar (brand, nav, user card) + fluid main area. Below 992 px the
  sidebar collapses into a top bar with horizontally scrollable nav.
- **Login**: two-panel card - aurora hero (hidden on mobile) and a form with floating labels.
- **Page head**: title with a small aquamarine-to-mauve gradient underline, subtitle, primary action.
- **Stat cards**: icon chip in a palette tint, label, large tabular value.
- **Tables**: white cards, sticky-looking gradient header, subtle zebra + mint hover, voucher
  numbers as mint pills, status badges, icon actions on the right, footer count.
- **Status badges**: one class per exact status text (`.badge.Pending`, `.badge.Approved`,
  `.badge.Partially\ Liquidated`, `.badge.Liquidated`, `.badge.Reconciled`).
- **Modals**: Bootstrap modals with per-field invalid states and an alert for non-field errors.
- **Toast**: bottom-right, gradient gunmetal (success) or mauve (error), auto-hides after 4 s.

## Accessibility

- Every input has a real `<label>`; floating labels stay visible.
- Login password: **show/hide toggle** (`aria-pressed`, dynamic `aria-label`, eye icon swap) and a
  **Caps Lock warning** (`role="status"`, `aria-live="polite"`).
- The login error box is `role="alert"`.
- Tables use `<th scope="col">`; icon-only buttons carry `title` + visually hidden text.
- Disabled actions explain themselves with a `title` (locked advance, in-use lookup, ...).
- Focus rings are visible on all interactive elements; modals trap and restore focus (Bootstrap).
- `prefers-reduced-motion` disables animations.
- Progress bars expose `role="progressbar"` with min/max/now values.

## Responsive behaviour

| Width | Behaviour |
|---|---|
| >= 992 px | Sidebar layout, 4 stat cards per row, full login split screen |
| < 992 px | Sidebar becomes a top bar with scrollable nav; stat cards 2 per row; login hero hidden |
| < 576 px | Single-column actions, compact cards, shorter table cells, toast closer to the edge |

## Screenshots

| File | Shows |
|---|---|
| `fig-01-login.png` | Login screen |
| `fig-02-dashboard.png` | Dashboard totals, status list, department progress, latest advances |
| `fig-03-create-advance.png` | "New cash advance" dialog, filled |
| `fig-04-record-expense.png` | "Record expense" dialog with the remaining-balance hint |
| `fig-05-lookups.png` | Departments table with the "New department" dialog |
| `fig-06-advances-search-filter.png` | Advances list with search + status filter |
| `fig-07-liquidations-list.png` | Liquidations list with count and running total |
| `fig-08-edit-advance.png` | Edit advance dialog |
| `fig-09-edit-liquidation.png` | Edit liquidation dialog (advance locked) |
| `fig-10-delete-confirmation.png` | Delete confirmation |
| `fig-11-liquidated-reconciled.png` | Liquidated and Reconciled statuses side by side |
| `fig-12-validation-errors.png` | Field-level validation errors |
| `fig-13-business-rule-errors.png` | Over-liquidation error |
| `fig-14-db-connection-error.png` | Database connection error on login |
| `fig-15-github-branches.png` | GitHub branches: `main`, `dev` and the feature branches |
| `fig-16-github-commits.png` | Commit history with per-feature merge commits |
| `fig-17-github-pull-requests.png` | Pull requests (open and merged) |
