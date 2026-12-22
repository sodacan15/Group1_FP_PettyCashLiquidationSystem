# UI & Design Guide

The interface is HTML + Bootstrap 5.3 + a custom theme (`public/css/styles.css`) in the project
palette. Bootstrap is vendored under `public/vendor/bootstrap/`, so the app works offline.

This guide defines the visual and interaction rules of the web frontend so that every screen uses
the same colors, type, spacing and components. Values come from the shipped frontend files
(`public/index.html`, `public/css/styles.css`, `public/js/app.js`), the background asset
(`public/assets/bg-aurora.svg`) and the group's five-color palette.

## 1. Overview and design principles

A calm, "pastel ledger" look: paper-white cards over a soft aurora background, a dark gunmetal
sidebar for contrast, and aquamarine as the single strong accent. Serif display type is used only
on the login screen; the application itself stays in a clean sans-serif for dense financial data.

| Principle | How it appears in the interface |
|---|---|
| Money is easy to read | Amounts are right-aligned in tabular figures, formatted as PHP currency, and the remaining balance is bold |
| One status vocabulary | The five advance statuses always use the same badge color and wording |
| Calm and professional | A soft aurora background, white cards and a restrained palette keep attention on the data |
| Always current | Every create, update or delete reloads the table from the database, then confirms with a toast |
| Safe by design | Deleting asks for confirmation, and blocked actions are disabled with a tooltip that says why |
| Inclusive by default | Every control has a visible label or accessible name, a clear focus ring, and reduced-motion support |

## 2. Colour

PettyCash applies the five-color palette on a light neutral base. Aquamarine marks the primary
action, Gunmetal anchors the navigation, and Dusty Mauve signals caution and errors in place of red.

### 2.1 Brand palette

| Color | HEX | RGB | CMYK | Role in the interface |
|---|---|---|---|---|
| Aquamarine | `#8BE8CB` | 139, 232, 203 | 40, 0, 13, 9 | Primary buttons, active navigation item, avatar, progress bars, focus accent |
| Cool Steel | `#7EA2AA` | 126, 162, 170 | 26, 5, 0, 33 | Approved status, department chips, links, secondary information |
| Lavender Grey | `#888DA7` | 136, 141, 167 | 19, 16, 0, 35 | Partially Liquidated status, lavender stat chip |
| Dusty Mauve | `#9C7A97` | 156, 122, 151 | 0, 22, 3, 39 | Pending status, errors, destructive actions, required-field marks |
| Gunmetal | `#303633` | 48, 54, 51 | 11, 0, 6, 79 | Sidebar, Reconciled status, toasts, text on Aquamarine |

The five brand colors are used for fills and accents. Text on a light surface uses the darker 700
or 800 shade of the same hue, which keeps the contrast above 4.5:1.

### 2.2 Tints and shades

| Token | HEX | Used for |
|---|---|---|
| `--pc-aqua-100` | `#E3F8F0` | Liquidated badge, voucher chip, empty-state icon background |
| `--pc-aqua-700` | `#4FB99A` | Input focus border, progress bar start |
| `--pc-aqua-800` | `#1F6F57` | Text and icons on Aquamarine tints |
| `--pc-steel-100` / `--pc-steel-700` | `#EDF3F4` / `#4C6D74` | Approved badge, department chip, links |
| `--pc-lavender-100` / `--pc-lavender-700` | `#EFF0F6` / `#5B6079` | Partially Liquidated badge, lavender stat chip |
| `--pc-mauve-100` / `--pc-mauve-700` | `#F5EEF4` / `#6E4C69` | Pending badge, alerts, delete button, invalid-input border |
| `--pc-gunmetal-100` | `#E9ECEA` | Hover fills, neutral usage badge |

### 2.3 Neutrals and surfaces

| Token or value | HEX | Used for |
|---|---|---|
| `--pc-ink` | `#232826` | Body and heading text |
| `--pc-muted` | `#5F6B66` | Secondary text, table headers, icon buttons |
| `--pc-line` | `#E3E8E5` | Card, table and divider borders |
| `--pc-paper` | `#F6F8F7` | Page background, under the aurora image |
| White | `#FFFFFF` | Cards, panels, modals, inputs |
| Form border | `#D5DDD9` | Input and select borders |
| Zebra row / hover row | `#FAFCFB` / `#F1F8F4` | Table striping and row hover |

### 2.4 Colour rules

- Use Aquamarine for the single most important action on a screen, filled with Gunmetal text and
  never white text.
- Use Dusty Mauve for errors, warnings and destructive actions. Do not introduce red, orange or
  yellow for these cases.
- Keep status colors tied to their status (Section 7) and never reuse them as decoration.
- Never rely on color alone: every badge, error and toast also carries a text label, and toasts add
  an icon.
- Put large areas of color only in the sidebar and the page background; cards stay white.
- All key text and background pairs meet the WCAG AA minimum of 4.5:1, with calculated ratios from
  5.0:1 (Steel-700 on Steel-100) to 14.0:1 (Ink on Paper).

## 3. Typography

The app uses the system sans-serif stack for everything except the login screen, where a serif
display face gives the brand a more formal tone. No web fonts are downloaded, so text renders
immediately in the user's native UI font.

| Role | Font stack | Where it is used |
|---|---|---|
| Interface text | `"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif` | All screens, forms, tables and dialogs |
| Display | `Georgia, "Times New Roman", serif` (`--pc-font-display`) | Login wordmark and the login headline only |
| Codes | Browser monospace in Mauve-700 | Official receipt (OR) numbers and the login hint |

### 3.1 Type scale

The base size is 16 px (1rem) with Bootstrap's 1.5 line height. Sizes are in rem so they follow the
user's browser setting.

| Style | Size | Weight | Tracking | Used for |
|---|---|---|---|---|
| Login headline | 2 to 2.85 rem | 500 | -0.02 em | "Petty cash, perfectly accounted." |
| Login title | 1.5 to 1.9 rem | 800 | -0.02 em | "Welcome back" |
| Page title | 1.5 to 1.8 rem | 800 | -0.02 em | "Cash Advances", "Dashboard" |
| Stat value | 1.3 to 1.7 rem | 700 | -0.03 em | Dashboard totals |
| Modal title | 1.25 rem | 500 | 0 | "New cash advance" |
| Panel title | 1.02 rem | 800 | -0.01 em | "Advance status", "Latest advances" |
| Body | 1 rem | 400 | 0 | Default text, inputs |
| Page subtitle | 0.92 rem | 400 | 0 | Line under the page title, in Muted |
| Navigation item | 0.92 rem | 600 | 0 | Sidebar links |
| Table cell | 0.88 rem | 400 | 0 | Table body |
| Form label | 0.875 rem | 600 | 0 | Field labels |
| Stat label, form hint | 0.84 rem, 0.8 rem | 600, 400 | 0 | Dashboard captions, helper text |
| Badge, chip | 0.74 to 0.8 rem | 700 | 0.01 em | Status badges, voucher and department chips |
| Table header | 0.72 rem | 800 | 0.06 em | Uppercase column titles, in Muted |

### 3.2 Typography rules

- Write headings, buttons and labels in sentence case ("New advance", "Record expense"). Reserve
  uppercase for table headers and the small tagline under the logo.
- Format money with the Philippine peso locale (`en-PH`, `PHP`), for example `₱2,000.00`, and always
  show two decimals.
- Right-align every numeric column and apply `.num` so digits use tabular figures and line up.
- Show the remaining balance in bold (`fw-semibold`) because it is the number users act on.
- Use weight 800 for titles and 600 for controls; avoid italics and underlines except for links.

## 4. Layout, spacing and shape

### 4.1 Application shell

After login the screen has two parts: a fixed Gunmetal sidebar and a scrolling main area. The
sidebar is 264 px wide, stays in place (`position: sticky`, full viewport height) and holds the
logo, the five navigation items and the signed-in user with a log-out button. The main area fills
the rest and uses a vertical grid with a 1.1 rem gap between blocks.

### 4.2 Page anatomy

Every module screen follows the same order, so users always know where to look:

1. **Page head**: title with the Aquamarine-to-Mauve underline accent, a one-line subtitle in
   Muted, and the primary action button aligned to the right.
2. **Filter bar**: one white card with a search field and the filter drop-downs. Departments and
   Categories show search only.
3. **Content card**: a table inside a white card, with a footer line such as "3 advances", or a set
   of panels on the Dashboard.

### 4.3 Spacing

Use 0.25-0.5 rem between inline items and row actions, 0.5 rem between a label and field, and 1 rem
between form fields. Blocks are 1.1 rem apart; panels and modals use about 1.2-1.4 rem padding,
filter bars 0.85 rem and table cells 0.74 x 0.9 rem.

### 4.4 Corner radius

6-8 px for small chips and the password toggle; 10 px for buttons, inputs, navigation and status
rows; 12 px for alerts, toasts, stat chips, floating-label inputs and the sidebar logo; 16 px for
cards; 18 px for dialogs; 24 px for the login card; pill for badges and progress bars; circle for
the avatar and large icons.

### 4.5 Borders and elevation

Cards use a 1 px Line border (`#E3E8E5`) and a soft two-layer shadow. Table rows, inputs and ghost
buttons are flat; shadows grow heavier for toasts, dialogs and the login card.

## 5. Logo and iconography

### 5.1 Logo

The PettyCash mark is a rounded mint tile containing a peso sign with a small sparkle, which links
the product to money and to the palette's star motif. It is delivered as
`public/assets/logo.svg` (64 x 64 viewBox) and reused as the favicon.

| Part | Specification |
|---|---|
| Tile | Rounded square, radius 16 of 64, gradient `#A9F2DB` to `#74D8BA` (top left to bottom right) |
| Peso glyph | Gunmetal `#303633`, 4 px stroke, round caps and joins, with two 3.4 px crossbars |
| Sparkle | Dusty Mauve `#9C7A97`, four-point star at the top right |
| Lockup in sidebar | 38 px mark, "PettyCash" in bold 1.12 rem white, "LIQUIDATION SYSTEM" in 0.68 rem uppercase with 0.09 em tracking at 55% white |
| Lockup on login | 52 px mark with a drop shadow, "PettyCash" in 1.55 rem Georgia |

Logo rules: keep the tile's corner radius and the peso glyph proportions, give the mark clear
space of at least a quarter of its width, and do not recolor, stretch, rotate or place it on a busy
background. The mark is decorative next to the wordmark, so it carries an empty `alt`.

### 5.2 Icons

All icons are inline SVG with one outline style: 24 x 24 grid, 1.8 px stroke, round caps and joins,
no fill, `currentColor`. The default size is 18 px; navigation and toasts use 20 px, stat chips
22 px, the confirmation dialog 24 px and empty states 26 px. They are marked `aria-hidden`, so text
or a hidden label carries the meaning.

Icon rules: pair every icon that triggers an action with visible text, or with a visually hidden
label and a `title` when it is icon-only (edit and delete). Do not mix filled and outline icons,
and do not add a new icon style from another library.

### 5.3 Background

`public/assets/bg-aurora.svg` - five blurred ellipses in the palette colors. Used at low opacity
behind the whole app (`.page-bg`) and fully on the login hero panel.

## 6. Components

Each component below lists its anatomy, its states and the rule for using it. Class names refer to
`public/css/styles.css`.

### 6.1 Buttons

Buttons have a 10 px radius, weight 600 and a 0.4 rem icon gap. On hover, primary darkens,
secondary and ghost fill with `#E9ECEA`, and ghost danger fills with Mauve-100. Focus shows a 3 px
Aquamarine outline (55% opacity, 2 px offset). Disabled buttons are at 42% opacity with an
explanatory `title`; loading buttons are disabled and show a progress label.

| Type | Class | Appearance | Use for |
|---|---|---|---|
| Primary | `btn-brand` | Aquamarine gradient `#9CEFD6` to `#74D8BA`, Gunmetal text, soft glow | The one main action: New advance, Save, Log in |
| Secondary | `btn-soft` | White, 1 px Line border, Ink text | Cancel, Approve, Reconcile, Reopen, View all, Retry |
| Ghost | `btn-ghost` | Transparent, Muted icon | Edit (icon-only) |
| Ghost danger | `btn-ghost-danger` | Transparent, Mauve-700 icon | Delete (icon-only) |
| Destructive | `btn-danger-soft` | Mauve-700 fill, white text | Confirming a deletion |

Button rules: show at most one primary button per view or dialog. In a dialog footer, place Cancel
first and the primary or destructive button last. Icon-only buttons need a visually hidden label
and a `title`.

### 6.2 Form fields

Form labels sit above fields (0.875 rem, weight 600), with a Mauve-700 asterisk for required
fields. Inputs are white with a 1 px `#D5DDD9` border and 10 px radius; focus adds an Aqua-700
border and Aquamarine ring. Helper text is 0.8 rem. Invalid fields get a Mauve-700 border and
message, and form errors an alert. Money inputs step by 0.01 (minimum 0.01), dates default to
today, selects start with "Choose an option", and login uses floating labels, a password toggle
and a Caps Lock hint.

### 6.3 Status badges and chips

Badges are pills (0.74 rem, weight 700) that always show the status as text (colors in Section 7).
Voucher chips use Aqua-100 with Aqua-800 text, department chips Steel-100 with Steel-700, and
usage badges Gunmetal-100, or Mauve-100 when the count is above zero.

### 6.4 Cards and panels

Cards are white with a 1 px Line border, 16 px radius and soft shadow. Panels add padding and a
title row. A stat card stacks a 42 px icon chip, a Muted label and a large value; each chip has its
own tint (Aqua, Steel, Lavender, Mauve) with the darker 700 or 800 shade for the icon.

### 6.5 Tables and navigation

Tables have a light header with uppercase Muted titles, striped rows with hover, right-aligned
tabular numbers, actions in the last column, horizontal scrolling when wide and a count or total
line. The 264 px sidebar lists five items; the active one has an Aquamarine gradient and Gunmetal
text. The signed-in user and log-out button sit at the bottom.

### 6.6 Dialogs

Forms and confirmations use a centered, scrollable modal (18 px radius, 45% backdrop).
Confirmations name the record and consequence, then offer Cancel and Delete. Success toasts are
Gunmetal and error toasts Mauve, at bottom right for 4 seconds; inline alerts are Mauve-100, with
Retry for load errors.

### 6.7 Toasts and alerts

Toasts carry an icon plus text and auto-hide after 4 s. Alerts sit inside the modal or page and stay
until the problem is resolved. Never show both for the same event.

### 6.8 Empty states and progress

An empty state is centered in its card with a 54 px Aqua-100 circle icon (inbox), a bold title and
one Muted sentence that tells the user what to do next, for example "No advances yet. Create your
first cash advance to get started."

The progress bar is 8 px high with a pill track `#E8EEEB` and an Aqua-700 to Aquamarine fill. It
shows the liquidated share of each department's issued cash and exposes `aria-valuenow`,
`aria-valuemin` and `aria-valuemax`.

## 7. Status system

Every cash advance moves through five statuses. Each status has one badge color, one workflow
button and fixed editing rules, so users can read the state of a record at a glance.

| Status | Badge design | Workflow button | Editing rules |
|---|---|---|---|
| Pending | Mauve-100 fill, Mauve-700 text | Approve | Edit and delete allowed; expenses cannot be recorded yet |
| Approved | Steel-100 fill, Steel-700 text | None | Edit allowed; expenses can be recorded |
| Partially Liquidated | Lavender-100 fill, Lavender-700 text | None | Edit allowed; delete blocked while expense entries exist |
| Liquidated | Aqua-100 fill, Aqua-800 text | Reconcile | Edit allowed; balance is zero |
| Reconciled | Gunmetal gradient `#3A423E` to `#303633`, Aquamarine text | Reopen | Locked: edit and delete are disabled |

### 7.1 Transitions

| Move | Trigger |
|---|---|
| Pending to Approved | Manual: Approve button |
| Approved to Partially Liquidated | Automatic: first expense recorded, balance above zero |
| Partially Liquidated to Liquidated | Automatic: expenses equal the advance amount |
| Liquidated to Reconciled | Manual: Reconcile button, which locks the advance |
| Reconciled to Liquidated | Manual: Reopen button |
| Liquidated back to Partially Liquidated or Approved | Automatic: an expense is edited or deleted so a balance reappears |

### 7.2 Status rules

- Always show the status as a text badge. The color supports the word and never replaces it.
- Use these five colors only for statuses. A new status needs its own tint and a contrast of at
  least 4.5:1.
- Keep the badge wording identical to the database value ("Partially Liquidated", not "Partial").
- Show a workflow button only when the status allows the next step, and disable locked actions
  with an explanatory tooltip.

## 8. Feedback, states and motion

Every action gets visible feedback. Changes reload the table and show a toast; deletion asks for
confirmation first. Validation errors keep the dialog open with a field message and alert. Failed
loads offer Retry, empty results suggest a next step, and an expired session returns to login.

### 8.1 Writing messages

- State the problem and the fix in plain words: "Liquidation exceeds the cash advance. Available
  balance: ₱2,050.00."
- Name the field next to the message, not in a general banner only.
- Use sentence case and a full stop; avoid codes, jargon and blame.
- Confirm the outcome in the past tense: "Status changed to Approved."
- In a confirmation dialog, name the record and the consequence: "Delete cash advance
  PCV-2026-001? This cannot be undone."

### 8.2 Motion

Motion is minimal and functional. The custom effects are a 0.16 s background and color fade on
navigation items and a toast that slides up 8 px in 0.18 s; Bootstrap adds its standard short
fades on dialogs and on button and field hover. The stylesheet honors
`prefers-reduced-motion: reduce` by cutting every animation and transition to 0.01 ms. New
animations must stay under 0.3 s, never loop, and respect the same setting.

## 9. Accessibility

PettyCash targets WCAG 2.1 level AA, with text labels on every status and message, keyboard-usable
native controls and reduced-motion support.

### 9.1 Accessibility rules for new screens

- Use native elements (`button`, `a`, `select`, `input`) before custom widgets.
- Give every control a visible label or an accessible name.
- Keep the tab order identical to the visual order and never remove the focus outline.
- Provide a text alternative or a text label for anything shown only by color or icon.
- Announce changes that happen without a page load, such as toasts and reloaded tables.
- Keep tap and click targets at least 24 x 24 px, with space between neighbors.

### 9.2 Password field

The login password input adds a show/hide toggle (`aria-pressed`, dynamic `aria-label`, eye icon
swap) and a Caps Lock warning (`role="status"`, `aria-live="polite"`), on top of the standard
`autocomplete="current-password"` and a real `<label>`.

### 9.3 Known gaps

Input borders (1.4:1) and the focus indicator (Aquamarine outline 1.2:1, field border 2.4:1) are
below 3:1; use `#86928D` borders and a 2 px Aqua-800 outline with a 2 px offset. Set field error
text to Mauve-700 instead of Bootstrap red. The Partially Liquidated badge currently renders in
the Liquidated style because of its two-word class name; use one slug class per status. Also stop
voucher numbers wrapping, raise text under 12 px to 0.75 rem, and show reasons for disabled
buttons without relying on tooltips.

## 10. Responsive behavior

The layout is designed desktop first and adapts downward with max-width queries at Bootstrap's
large (992 px) and small (576 px) breakpoints. The minimum supported width is 320 px.

| Width | Layout changes |
|---|---|
| 1200 px and above | Four stat cards in one row; Advance status (5 columns) sits beside By department (7 columns) |
| 992 to 1199 px | Stat cards wrap to two per row; the two dashboard panels stack; the sidebar stays on the left |
| Below 992 px | The sidebar becomes a top bar: logo and user on the first row, the five navigation items in a horizontally scrollable second row; the user's name and role are hidden, leaving the avatar and log-out button; the login hero panel is hidden and the login card becomes one column; filter fields stack |
| Below 576 px | Page action buttons span the full width; stat cards and icon chips shrink (36 px chips); toasts move closer to the edges (0.75 rem); table text columns shorten (150 px maximum) |

## 11. Screenshots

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
