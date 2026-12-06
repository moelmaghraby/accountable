# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice in this browser (localStorage), not in the database. The saved mode applies before the page draws, so a dark page never flashes light on load.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Dark mode follows the dark surfaces in docs/BRAND.md: a `#04232E` page with black panels and cards. The Midnight hero panel on the dashboard and the pipeline stays Midnight `#073B4C`, with the same text colors as today, so it stays the lightest surface on the screen.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
4. The end-to-end axe WCAG AA check runs on every page in dark mode as well as light mode, and passes.
5. An end-to-end test reads the computed colors of key parts in light mode (page, panels, ink, buttons, badges and chart marks) and finds the same values as before this change.
