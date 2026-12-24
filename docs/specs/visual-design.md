# Spec: Visual design

Part of the [Accountable spec](../spec.md), which summarizes the product and lists where every ID and design decision lives.

The look follows Accountable's brand guidelines in `docs/BRAND.md`, which take priority over any general design guidance. It comes in a light mode and a dark mode, chosen in the menu or following the device (MODE-1), is designed for a laptop or desktop screen, and is called "Midnight hero" (decision 8). Each of the two main screens opens on one large rounded Midnight panel holding the screen's title and its most important figures, so the big picture comes first. Everything below it is panels on the page, with ink and the brand colors used for meaning (stages, statuses, charts) rather than decoration. Other sections (Deals, Contacts, Organizations and the record pages) and the sign-in screen use the ordinary panels only, so the Midnight panel stays special to the dashboard and the pipeline.

In **light mode**, panels are white on a cool grey page, with Midnight ink. In **dark mode**, panels are black on a deep teal page (`#04232E`), with Sea Mist ink, as `docs/BRAND.md` sets out. The Midnight panel and everything inside it look the same in both modes (decision 13). In dark mode it's the lightest surface on the screen. Below, "panel" means white in light mode and black in dark mode, and each token name stands for whichever value the current mode gives it.

## Color

Brand colors, with darker shades for text and fine marks so they meet AA on white and on the light page (decision 1), and lighter shades so they meet AA on black and on the dark page (decision 15). Light ratios are against white, then `#F0F4F5`. Dark ratios are against black, then `#04232E`, then Midnight `#073B4C`, the raised surface for menus and secondary buttons (decision 14). A token with one value is the same in both modes.

| Token | Light | Dark | Use | Contrast, light | Contrast, dark |
|---|---|---|---|---|---|
| `--page` | `#F0F4F5` | `#04232E` | Page background; hover tint for table rows and follow-ups; tracks | | |
| `--panel` | `#FFFFFF` | `#000000` | Panels, cards, dialogs, table rows, the top bar, unticked checkboxes | | |
| `--raised` | `#FFFFFF` | Midnight `#073B4C` | Things that float or press over a panel: secondary buttons, menus, pickers, the stage control's list and chart tooltips outside the Midnight panel | | |
| `--ink` | Midnight `#073B4C` | Sea Mist `#CDD8DB` | Headings, body text, primary icons | 12.1, 10.9 | 14.4, 11.2, 8.3 |
| `--ink-muted` | `#52707A` | `#8FA4AB` | Secondary text, labels, axis text, timestamps | 5.3, 4.8 | 8.1, 6.3, 4.6 |
| `--line` | `#DCE5E8` | `#1E3D48` | Table row dividers, the dividers in a record's details panel and the account menu, the timeline rail and chart grid lines only, never panel outlines | | |
| `--field-border` | `#8FA4AB` | `#6A8790` | The 1px border of inputs, selects and pickers | 2.6, 2.4 | 5.5, 4.3, 3.2 |
| `--strong` | Midnight `#073B4C` | Sea Mist `#CDD8DB` | The strongest neutral fill: the current section, the chosen filter or activity type, the stage chip, the skip link, and the Won stage (decision 16) | | |
| `--on-strong` | `#FFFFFF` | Midnight `#073B4C` | Text and icons on `--strong` | 12.1 | 8.3 |
| `--sea-green` | `#06D6A0` | | Primary button fill (Midnight text, 6.4), New stage, the menu button (decision 23), large fills | | |
| `--sea-green-hover` | `#05C793` | | Primary button and menu button hover | | |
| `--sea-green-ink` | `#047F5F` | `#3DE0B4` | Sea Green text and small icons; ticked checkbox fill, with a `--panel` check (5.0 light, 12.5 dark) | 5.0, 4.5 | 12.5, 9.7, 7.2 |
| `--sea-green-mark` | `#049F77` | `#06D6A0` | Sea Green chart lines and small marks | 3.4, 3.0 | 11.1, 8.7 |
| `--marigold` | `#FFC145` | | Qualified stage and status fills (Midnight text, 7.5) | | |
| `--marigold-ink` | `#976400` | `#FFD27A` | Marigold text | 5.1, 4.6 | 14.8, 11.5, 8.5 |
| `--marigold-mark` | `#BF8000` | `#FFC145` | Marigold chart marks | 3.3, 3.0 | 13.0, 10.1 |
| `--coral` | `#F78C6B` | | Proposal stage and Lead status fills (Midnight text, 5.1) | | |
| `--coral-ink` | `#CD390B` | `#F9A68C` | Coral text | 5.0, 4.5 | 10.9, 8.5, 6.2 |
| `--coral-mark` | `#F3592A` | `#F78C6B` | Coral chart marks | 3.4, 3.0 | 8.9, 6.9 |
| `--cerulean` | `#118AB2` | | Links in large text, focus ring, chart marks, the outline on a highlighted menu item | 4.0, 3.6 | 5.3, 4.1, 3.05 |
| `--cerulean-ink` | `#0F789B` | `#5CBDDF` | Links and Cerulean text at normal size, the "session has ended" note | 5.0, 4.5 | 9.8, 7.6, 5.6 |
| `--cerulean-fill` | `#0F789B` | | Fill behind small white text: the Negotiation stage | 5.0 with white | |
| `--raspberry` | `#EF476F` | | Late and Overdue markers, chart marks | 3.6, 3.3 | 5.8, 4.5, 3.3 |
| `--raspberry-ink` | `#D91342` | `#F58BA3` | Raspberry text, such as error messages, the sign-in screen's error, the Delete menu item and late close dates | 5.1, 4.6 | 9.1, 7.1, 5.2 |
| `--raspberry-fill` | `#D91342` | | Fill behind small white text: the Late badge, the overdue count chip, the Lost stage and the destructive button | 5.1 with white | |
| `--raspberry-fill-hover` | `#C01039` | | Destructive button hover | | |
| `--midnight` | `#073B4C` | | The Midnight panel, the brand mark | | |
| `--white` | `#FFFFFF` | | White text on fills, and the white tooltip and table inside the Midnight panel | | |
| `--sea-mist` | `#CDD8DB` | | Secondary text, labels and axis text on Midnight panels | 8.3 on Midnight | |
| `--mist-08` | Sea Mist at 8% (`rgb(205 216 219 / 8%)`) | | Tiles inside a Midnight panel, such as the headline figures | | |
| `--mist-14` | Sea Mist at 14% | | Grid lines inside a Midnight panel | | |

The "+" buttons on the board's column headings sit on a stage fill, not on the page, so they're the same in both modes: a 12% Midnight circle (20% on hover, `--wash-on-light`) on the light fills, a 16% white circle (26% on hover, `--wash-on-dark`) on the dark fills. Won's fill is `--strong`, which is dark in light mode and light in dark mode, so its "+" and the × on the stage chip use `--wash-on-strong`: white at 16% (26% on hover) in light mode, Midnight at 12% (20% on hover) in dark mode. Other washes on the board are tokens with a value for each mode: a column being dragged over (`--wash-column-over`, Midnight at 4% / Sea Mist at 4%), the gap where a card will land (`--wash-drop-gap`, Midnight at 8% / Sea Mist at 8%) and the note box in an empty or closed column (`--wash-note`, white at 55% / black at 40%).

Tints for badge backgrounds and hover states, always with the matching `-ink` color as text. In light mode each brand color is mixed with white at 8% (decision 10); in dark mode, with black at 16%. Every `-ink` text meets AA on its tint in both modes, as does `--ink-muted` (6.1 or more in dark).

| Tint | Light | Dark |
|---|---|---|
| `--tint-sea-green` | `#EBFCF7` | `#01221A` |
| `--tint-marigold` | `#FFFAF0` | `#291F0B` |
| `--tint-coral` | `#FEF6F3` | `#281611` |
| `--tint-cerulean` | `#ECF6F9` | `#03161C` |
| `--tint-raspberry` | `#FEF0F3` | `#260B12` |
| `--tint-strong` | `#EBF0F1` (Midnight) | `#212323` (Sea Mist) |

**On Midnight panels** only three colors are used for text and marks, in both modes: white for main figures and headings (12.1:1), `--sea-mist` for everything secondary (8.3:1), and the full brand Sea Green `#06D6A0` for the one figure or line that should stand out (6.4:1). Cerulean and Raspberry are never used on Midnight, because they fall below 3:1 on the tiles. These come from the tokens that don't change with the mode (`--white`, `--sea-mist`, `--sea-green`, `--midnight`), never from `--ink` or `--panel`. The two white islands inside the Midnight panel, the revenue chart's tooltip and its "View as table" box, set `--ink`, `--ink-muted` and `--line` back to their light values (the `.light-surface` scope in `tokens.css`), so they read the same in both modes.

**Stage colors** (decision 2): New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won `--strong` (Midnight in light mode, Sea Mist in dark mode), Lost Raspberry. They appear as solid column headings on the board, as dots and tints in stage badges, and as fills in the pipeline visual and the funnel, always next to the stage name. Where a stage color carries small white text, it uses its darker shade: Negotiation `--cerulean-fill`, Lost `--raspberry-fill`. Sea Green, Marigold and Coral always carry Midnight text, and Won carries `--on-strong`. The fills are the same in both modes, apart from Won; badge dots and thin marks use the `-mark` shade of the mode, and Won's mark is `--strong`.

**Status colors** (three side by side): Lead Coral, Qualified Marigold, Customer Sea Green, as tinted badges with the status name.

**Messages** (Sonner) use three tokens: `--toast-bg`, `--toast-border` and `--toast-text`. In light mode they're Sonner's own light colors, as before dark mode (`#FFFFFF`, `#EDEDED`, `#171717`), so light mode doesn't change. In dark mode they're black, `--line` and Sea Mist (14.4:1).

**Shadows** in light mode are Midnight at low opacity, as in [Shape, space and depth](#shape-space-and-depth). In dark mode they're black at higher opacity so they still show on the dark page: panels `0 1px 2px rgb(0 0 0 / 30%), 0 4px 16px rgb(0 0 0 / 30%)`, hover `0 2px 4px rgb(0 0 0 / 40%), 0 8px 24px rgb(0 0 0 / 40%)`, lifted `0 12px 32px rgb(0 0 0 / 60%), 0 4px 8px rgb(0 0 0 / 40%)`. The dialog overlay is Midnight at 40% in light mode and at 70% in dark mode, which lifts the page behind a black dialog so the dialog's edges show (decision 14).

**Charts:**

- **Revenue won** sits inside the dashboard's Midnight panel and is the same in both modes. It's full width and about 260px tall. The line is Sea Green, 3px, with round joins. Below it, a Sea Green area fill fades from about 30% to nothing, the one gradient in the app. Points are Midnight circles with a Sea Green ring; the current month's point is solid Sea Green with a white ring and a dotted guide line down to the axis. The highest month is labelled with its figure in Sea Green. Grid lines are Sea Mist at 14%, axis labels Sea Mist in JetBrains Mono 12px (`$0` to `$100k`), month labels in Instrument Sans with the current month in white, 600. Hovering or focusing a point shows a white tooltip with the month, the number of deals and the revenue in Midnight.
- **Deals won** is a panel with the 12-month total as a large figure ("13 deals won since January") above `--sea-green-mark` bars, `--line` grid lines, `--ink-muted` axis labels and the current month's label in `--ink`, 600. Its tooltip is `--raised` with `--ink` text, and the hover band behind a bar is `--page`.
- **Stage-based charts** use the stage colors, with `-mark` shades where a mark is thin.

## Type

Fonts are served locally through Fontsource.

| Role | Font | Size and weight |
|---|---|---|
| Page title (`h1`) | Instrument Sans | 28px, 600 |
| Panel title (`h2`) | Instrument Sans | 18px, 600 |
| Body, table cells, form fields | Instrument Sans | 14px, 400; labels 13px, 500 |
| Small text (timestamps, captions, who added it) | Instrument Sans | 12px, 400, `--ink-muted` |
| Headline figures | JetBrains Mono | 32px, 600 |
| Money, percentages, counts, dates in tables and cards | JetBrains Mono | 13 to 14px, 500, with tabular figures |
| Accent | Instrument Serif, italic | 20px, used once on the dashboard under the title ("Here's how sales are going this month."), and in the "Not found" page. Nowhere else |

Line height 1.5 for body text, 1.2 for headings. Sentence case for all titles, labels and buttons.

## Shape, space and depth

- 4px spacing grid. Page padding 32px; gaps between panels 24px, on a 12-column grid; padding inside panels 24px, and 32px inside the Midnight panels.
- Radius: panels, Midnight panels and dialogs 16px; tiles inside a Midnight panel and stage blocks 12px; cards and inputs 10px; buttons 8px; badges, chips and board column headings fully rounded.
- Panels have no outline. They stand off the page with a soft shadow: `0 1px 2px rgb(7 59 76 / 6%), 0 4px 16px rgb(7 59 76 / 6%)` in light mode, and the black shadows in [Color](#color) in dark mode. A card being dragged lifts with a larger shadow and a slight tilt.
- No borders on one edge of a panel or card, and no line across the top of the page. The top bar is a panel with the same radius and shadow, set inside the page padding. Late cards are marked with a badge, not a colored edge.
- Content width up to 1440px, centered. Designed for screens 1280px wide and up; it stays usable down to 1024px. The board's six columns share the width equally with 16px gaps (decision 9) and never get narrower than 200px; below that, the board scrolls sideways.

## Focus

Every focusable element shows a 2px Cerulean ring with a 2px gap (`outline: 2px solid var(--cerulean); outline-offset: 2px`), on keyboard focus only (`:focus-visible`), in both modes. Cerulean against white is 4.0:1, above the 3:1 needed; in dark mode it's 5.3:1 against black, 4.1:1 against the page and 3.05:1 against the Midnight raised surface. Inside a Midnight panel the ring is Sea Green instead (6.4:1), because Cerulean is too close to Midnight there. Inside a solid fill, where the ring is drawn on the fill itself (the "+" on a board column heading, the × on the stage chip), the ring takes the fill's text color: Midnight on Sea Green, Marigold and Coral, white on Negotiation and Lost, and `--on-strong` on Won and the stage chip (decision 19).

## Components

- **Buttons:** primary is Sea Green with Midnight text, 600, with a leading icon; on the dashboard and pipeline it sits at the top right of the Midnight panel ("New deal"). Secondary is `--raised` with `--ink` text and a soft shadow: white with Midnight text in light mode, Midnight with Sea Mist text in dark mode. Quiet buttons are text only, in `--cerulean-ink` on a panel (with a `--tint-cerulean` hover) and in Sea Mist on Midnight; "View as table" and "Open pipeline" are quiet buttons with an icon. Destructive is `--raspberry-fill` with white text (`--raspberry-fill-hover` on hover); primary hovers to `--sea-green-hover`. Heights 36px (default) and 32px (quiet and in tables). Each screen has at most one primary button.
- **Badges and chips:** stage and status badges are tinted pills with a colored dot and the name. Late is a solid `--raspberry-fill` pill with white text, 12px, 600: "Late". Counts beside a group heading are small round chips in JetBrains Mono: solid `--raspberry-fill` with white text for overdue, `--page` with `--ink-muted` text otherwise.
- **Tables:** a panel; header row in 12px, 600, `--ink-muted`; rows 48px high with `--line` dividers between them; hover tints the row with `--page`. Numbers right-aligned in JetBrains Mono.
- **Board columns:** untinted, straight on the page background. Each column starts with a solid stage-colored heading pill, 40px tall and fully rounded, with the stage name (14px, 600), the card count in JetBrains Mono and a round 28px "+" button at the right (a 12% Midnight circle on the light pills, a 16% white circle on the dark ones; Won's pill is dark in light mode and light in dark mode). Under the pill, a line with the column's total value in JetBrains Mono at the left and "Expected $47,125" at the right in `--ink-muted`. Cards follow, 12px apart. Won and Lost end with the note "Deals closed more than 90 days ago are in Deals", with Deals as a link, underlined.
- **Pipeline cards:** `--panel`, 10px radius, soft shadow, 12px padding, and a grab cursor; hover deepens the shadow. A late card has the Late pill at the top. Then the deal name in 14px, 600; the organization with a small building icon and the main contact with a small person icon, both 13px `--ink-muted`; and a footer with the value in JetBrains Mono 14px, 600 and the probability in 12px `--ink-muted` at the left, and the close date in JetBrains Mono 12px at the right, in `--raspberry-ink` 600 when the deal is late.
- **Headline figure tiles** (inside the Midnight panel): `--mist-08` background, 12px radius, 20px padding. A Sea Mist label with a small icon, the figure in JetBrains Mono 32px, 600 in white, and a Sea Mist note below with its numbers in white ("vs $74,800 last month"). Revenue won this month is the one figure in Sea Green.
- **Pipeline by stage:** four stage blocks side by side, 8px apart, each as wide as its share of the open value, with a minimum width so a small stage stays readable, at least 144px tall, 12px radius, filled with the stage color. Each block shows the stage name at the top and the value at the bottom, both 24px, 600 (the value in JetBrains Mono). Under each block: "6 deals · 18%" and "Expected $14,200" in `--ink-muted`. Clicking a block opens the Pipeline.
- **Funnel:** one row per stage, New to Won. Each row has the stage dot and name at the left and the value and its share of New at the right, above a 32px track in `--page` with the stage-colored bar centered in it, as wide as its share. A footer note in a `--page` box sums it up: "40% of the value that entered New was won."
- **Follow-ups:** two groups, Overdue and Next 7 days, each with a count chip. Each row has a checkbox, the description, the linked deal or contact below it in `--cerulean-ink` with a small icon, and the date at the right in JetBrains Mono (overdue dates in `--raspberry-ink`, 600). Rows tint with `--page` on hover.
- **Timeline and recent activity:** a vertical list with a 32px type icon in a tinted circle for each entry (call Sea Green, email Cerulean, note Marigold, system entries `--page` with a muted icon), joined by a 2px `--line` rail. Each entry has the description (system entries in `--ink-muted`), below it the linked deal or contact in `--cerulean-ink` followed by " · Maria Lopez", who added it, in 12px `--ink-muted` (or the name alone when there's no link), and the time at the right in 12px `--ink-muted` ("2 hours ago").
- **Who added it, on record pages:** the last thing in the details panel, under a `--line` divider: "Added by Maria Lopez on 3 Dec 2026" and, on the next line, "Last changed by Sam Lee on 5 Dec 2026", both small text in `--ink-muted`.
- **Dialogs:** `--panel`, 16px radius, 560px wide for forms, over a Midnight overlay (40% in light mode, 70% in dark mode).
- **Menus and pickers** (row menus, the record picker, the stage control's list, "Move to", the search list and the account menu): `--raised` with the lifted shadow, `--ink` text, and the highlighted item in `--tint-cerulean` with a Cerulean outline. Destructive items are in `--raspberry-ink`.
- **Top bar search:** a form field 240px wide (180px below 1280px), 36px tall, with a 16px magnifier icon in `--ink-muted` inside at the left and "Search" as its placeholder in `--ink-muted`.
- **Search list:** a menu 400px wide, lined up with the right edge of the box, 8px below it, as tall as its matches up to the window's height, then scrolling. Group headings ("Organizations", "Contacts", "Deals") are 12px, 600, `--ink-muted`, like table headings. Each match is a row 48px high with a 16px icon in `--ink-muted` (a building for an organization, a person for a contact, a handshake for a deal), the name in 14px `--ink` with the typed part in 600, and the detail below it in 12px `--ink-muted`, with values in JetBrains Mono. "Searching…", "No … match" and "Couldn't search" sit in the list in 14px `--ink-muted`, the last with a quiet "Try again" button.
- **Menu button:** a 32px circle filled with `--sea-green`, with the initials in Midnight, Instrument Sans 13px, 600 (6.4:1), the same in both modes (decision 23). Hover is `--sea-green-hover`.
- **Account menu:** 260px wide, opening below the menu button, lined up with its right edge. At the top, the person's name in 14px, 600, `--ink`, and their email below it in 12px `--ink-muted`, then a `--line` divider. Then "Theme" in 12px, 600, `--ink-muted`, and three items, each with a 16px icon: a sun for Light, a moon for Dark and a monitor for System, with a check at the right of the current one. Another divider, then "Sign out" with a log-out icon, in `--ink`.
- **Form fields:** `--panel` with a 1px `--field-border`, `--ink` text, Cerulean border on focus and `--raspberry-ink` border with an error. Checkboxes are `--panel` with a `--ink-muted` border, and `--sea-green-ink` with a `--panel` check when ticked.
- **Messages:** Sonner's box at the bottom right, in `--toast-bg` with a 1px `--toast-border` and `--toast-text`.

## Layout

**Top bar:** a panel, 64px tall, 16px radius, inside the page padding. At the left, the brand mark (a 32px Midnight square with 8px radius holding a Sea Green check) and "Accountable" in Instrument Sans 18px, 600. In the middle, the five section links as a segmented control: a `--page` track with 4px padding holding the links (14px, 500, `--ink-muted`), with the current section as a solid `--strong` pill with `--on-strong` text (Midnight and white in light mode, Sea Mist and Midnight in dark mode). At the right, the search box (SEARCH-1) and, 12px after it, the menu button (MENU-1). Everything fits on one line down to 1024px.

**Sign-in screen:** no top bar. On the page background, a column 400px wide, centered across the window and a little above the middle. At the top, the brand mark and "Accountable", as in the top bar. Below them, 24px down, a panel with 32px padding holding "Sign in" as the `h1`, the Email and Password fields, and a full-width primary "Sign in" button. A message about the whole sign-in, such as a wrong password, sits between the heading and the fields in a box with 12px padding and a 10px radius: `--tint-raspberry` with `--raspberry-ink` text and an alert icon for an error, `--tint-cerulean` with `--cerulean-ink` text for "Your session has ended". The stand-in's note (RUN-5) sits there too, in `--tint-marigold` with `--marigold-ink` text. Under the panel, "Need an account? Ask whoever runs Accountable for your team." in 13px `--ink-muted`, centered. It follows the theme like every other page.

**Other section pages** (Deals, Contacts, Organizations) start with the title on the page, a one-line description in `--ink-muted`, and the page's main action at the right, then a panel with the table.

**Record pages:** two columns. The left (about a third) is a details panel with the fields, Edit and Delete. The right holds linked records and the timeline, with "Log activity" at the top of the timeline.

### Dashboard layout

1. The top bar.
2. **The Midnight panel**, full width:
   - At the top: "Dashboard" in white, the serif accent line in Sea Mist below it, and at the right today's date in JetBrains Mono ("Wednesday 2 December 2026") and the "New deal" button.
   - A row of four headline figure tiles (DASH-1).
   - The revenue won line chart across the full width, with its title, the 12-month total ("$511,550 won from January to December 2026"), a legend and "View as table".
3. A row of panels: pipeline by stage (8 of 12 columns) beside deals won by month (4 columns).
4. A row of three equal panels: the funnel, follow-ups, and recent activity.

### Pipeline layout

1. The top bar.
2. **A slimmer Midnight panel**, full width: "Pipeline" in white with "Drag a card to change its stage or its place in a column." in Sea Mist below it; at the right, three `--mist-08` tiles for open deals, total value and expected revenue (JetBrains Mono 24px, white, with expected revenue in Sea Green), and the "New deal" button.
3. The six columns side by side, sharing the width (decision 9). Each column grows with its cards and the page scrolls; a column longer than the window scrolls on its own.

## Tone

Plain business English, short labels, no exclamation marks, no jargon. Buttons say what they do ("Save deal", "Delete contact", "Log activity"). Messages are short and factual ("Deal moved to Negotiation", "Couldn't save the deal. Try again."). Money always has its currency.

## Design decisions

**1. Brand colors and WCAG AA.** White text on Cerulean is 3.96:1 and white on Raspberry is 3.62:1, below the 4.5:1 that normal-size text needs. Sea Green, Marigold and Coral on white are 1.6 to 2.4:1, too faint even for chart lines and icons, which need 3:1. So the brand colors are used for fills and large shapes, and the darker shades in [Color](#color) are used for any text, small icons, chart lines and small white-text badges. The colors still read as the brand.

**2. Six stages, five brand colors.** The brand gives a color order for up to five things side by side. The four open stages take Sea Green, Marigold, Coral and Cerulean in that order. Won uses the strongest neutral, as the finished state: Midnight in light mode and Sea Mist in dark mode (decision 16). Lost uses Raspberry. Sea Green then means "New", not "won", so the revenue charts use Midnight and Sea Green for won money, never the stage colors.

**8. The look is "Midnight hero".** Three mockups of the dashboard and pipeline were made: Airy (calm and spacious), Midnight hero (a dark panel leads each screen) and Bento ledger (dense and figure-led). Midnight hero was chosen because it looked the best of the three. This file describes it in full.

**9. Board columns share the width.** Six 280px columns don't fit on a 1440px screen, so the six columns share the content width equally, about 216px each at 1440px.

**10. Tints are 8%, not 15%.** At 15%, the `-ink` text on badge and hover tints fell just short of WCAG AA, so the tints are mixed at 8%.

**13. Dark mode keeps the Midnight panel.** `docs/BRAND.md` gives dark mode a `#04232E` page with black panels and cards. The Midnight panel that leads the dashboard and the pipeline stays Midnight, with the same text, tiles and revenue chart, so it's the lightest surface on a dark screen and still leads it. Everything inside it uses tokens that don't change with the mode, so there's one version of it to build and check.

**14. A raised surface for things that float.** Light mode separates menus, pickers, tooltips and secondary buttons from white panels with shadows, which hardly show on black. In dark mode they're Midnight instead (`--raised`), which stands off black panels and the dark page. Dialogs stay black, as the brand asks for panels, and the overlay behind them is stronger (Midnight at 70%), so it lifts the page and the dialog's edges show. Text on the Midnight surface was checked too: `--ink-muted` is 4.6:1 and the focus ring 3.05:1, both just above the minimum.

**15. Separate shades for text and for white-text fills.** In light mode one darker shade (`-ink`) serves as Cerulean and Raspberry text and as the fill behind small white text. Dark mode needs lighter text shades, but those can't carry white text, so the fills got their own tokens (`--cerulean-fill`, `--raspberry-fill`), with the same values in both modes. The dark `-ink` shades are lightened as the brand asks, and the dark `-mark` shades are the brand colors themselves, which are 3:1 or more on black and on the dark page.

**16. Won and selected states use the strongest neutral.** Midnight on black is 1.7:1, so a Midnight Won column, current section pill or chosen filter would disappear in dark mode. They use `--strong`, which is Midnight in light mode and Sea Mist in dark mode, with `--on-strong` text (8.3:1 in dark).

**18. Light-mode messages keep Sonner's colors.** Save and error messages have always used Sonner's own light colors, a neutral near-black on white rather than Midnight. To keep light mode exactly as it was, those values became the light message tokens. Dark mode uses black and Sea Mist from the brand.

**19. A ring inside a solid fill takes the fill's text color.** The "+" buttons on the board's column headings and the × on the stage chip sit 4 to 6px inside their fill, so their ring is drawn on the fill, not the page. Cerulean is 1.3 to 2.5:1 on the stage fills in both modes, and 2.7:1 on Won's Sea Mist in dark mode, below the 3:1 a focus ring needs. The text on each fill already meets 4.5:1 against it, so the ring uses that color (`.solid-fill` in `global.css`). This changes those rings in light mode too, which the person agreed to during review.

**23. The initials sit on Sea Green.** The menu button is the one round, filled thing in the top bar, and it should read as the person, not as a section or an action. `--strong` would make it look like the current section beside it, and Midnight would all but vanish on a black top bar in dark mode. Sea Green with Midnight initials is the brand's primary color, matches the check in the brand mark, passes 6.4:1 and is the same in both modes. It isn't a primary button, so the rule of one primary button per screen still holds.
