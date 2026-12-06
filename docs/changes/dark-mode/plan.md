# Plan: dark mode

How the change in `intent.md` gets built. `docs/spec.md` already describes the result (MODE-1 to MODE-4, the two-column [Color](../../spec.md#color) table, decisions 13 to 18), so this plan only says which files change, in what order, what could go wrong and how we prove it works.

No backend change and no new dependency. Everything happens in `frontend/`, `e2e/` and the docs.

## Files that change

### Mode mechanics (new)

| File | Change |
|---|---|
| `frontend/index.html` | A small inline, non-module script in `<head>`, before the app's module script. It reads `localStorage["accountable-mode"]` inside `try`/`catch`, and when the value is `dark` sets `data-mode="dark"` and `style.colorScheme = "dark"` on `<html>`. Anything else leaves light (MODE-2). |
| `frontend/src/lib/mode.ts` (new) | The one place the mode is read, saved and applied: `readSavedMode()` (missing, unknown or unreadable means `light`), `saveMode()` (ignores a storage that throws), `applyMode()` (sets `data-mode` and `color-scheme` on `<html>`), and a `useMode()` hook built on `useSyncExternalStore`, so components re-render when the mode changes without anything remounting. |
| `frontend/src/components/ModeButton.tsx` (new) | The quiet 32px button: moon and "Dark mode" in light mode, sun and "Light mode" in dark mode (MODE-1). Pressing it applies and saves the other mode. Focus stays on it because it doesn't remount. |
| `frontend/src/components/Layout.tsx` | The mode button takes the place of the empty spacer at the right of the top bar, so it's on every page, "Not found" included. |
| `frontend/src/lib/useTokens.ts` | Re-reads the tokens when `useMode()` changes, instead of once per mount, so charts redraw in the new colors without a reload. Adds the tokens the charts now need (`raised`, `white`). |

### Tokens

| File | Change |
|---|---|
| `frontend/src/styles/tokens.css` | Brought in line with the spec's Color table. New tokens: `--raised`, `--field-border`, `--strong`, `--on-strong`, `--focus-on-strong`, `--sea-green-hover`, `--cerulean-fill`, `--raspberry-fill`, `--raspberry-fill-hover`, `--white`, `--toast-bg`, `--toast-border`, `--toast-text`, and the board washes (column dragged over, drop gap, note box). `--tint-midnight` is renamed `--tint-strong`. Every light value equals what the app draws today. Then a `:root[data-mode="dark"]` block with every dark value from the spec, the dark shadows, the 70% overlay and `color-scheme: dark` (`:root` gets `color-scheme: light`). Finally a light-surface scope (such as `.light-surface`) that resets `--ink`, `--ink-muted` and `--line` to their light values, for the white tooltip and white table inside the Midnight panel (decision 13). |
| `frontend/src/styles/global.css` | The `--focus-on-strong` ring inside `--strong` fills. Nothing else: body already uses `--page` and `--ink`. |

### Components and pages that lose raw colors or use the wrong token

The audit found 40-odd raw `#ffffff`, `#8fa4ab`, `#05c793`, `#c01039` and `rgb(...)` values in CSS modules and TSX, plus places that use a token for its *value* rather than its *role* (for example `--ink` as "Midnight text on a Sea Green fill", which turns Sea Mist in dark mode). Each one moves to the token for its role:

| File | Change |
|---|---|
| `components/Button.module.css` | Primary text `--midnight` (not `--ink`), hover `--sea-green-hover`; secondary `--raised`; destructive `--raspberry-fill` with `--white`, hover `--raspberry-fill-hover`. |
| `components/Badge.module.css` | Late pill and overdue chip on `--raspberry-fill` with `--white`. |
| `components/Field.module.css`, `Select.module.css`, `RecordPicker.module.css`, `DataTable.module.css`, `ActivityDialog.module.css` | Input borders `--field-border`. Menus and pickers on `--raised`. The chosen activity type on `--strong` with `--on-strong`. |
| `components/DoneCheckbox.module.css` | Ticked: `--sea-green-ink` fill with a `--panel` check. |
| `components/Panel.module.css`, `components/Layout.module.css` | `#ffffff` on Midnight becomes `--white`. The skip link and the current section pill use `--strong` and `--on-strong`. The brand mark stays `--midnight`. |
| `pages/contacts/StatusFilter.module.css` | The chosen filter on `--strong` with `--on-strong`. |
| `pages/deals/DealsPage.module.css` | The stage chip on `--strong` with `--on-strong`; the × circle wash becomes a token. |
| `pages/deals/StageControl.module.css` | The stage list on `--raised`. |
| `pages/pipeline/Pipeline.module.css` | `#ffffff` in the slim Midnight panel becomes `--white`; the raw washes become the board wash tokens; card menus on `--raised`. |
| `pages/pipeline/Column.tsx` | Today it decides the "+" circle by comparing `onFill` to the string `"var(--ink)"`. That breaks once `onFill` changes, and Won's pill flips from dark to light. The Won "+" circle takes a token that flips with the mode; the other five keep fixed washes. |
| `lib/stages.ts` | Sea Green, Marigold and Coral carry `--midnight`; Negotiation and Lost fill with `--cerulean-fill` and `--raspberry-fill` and carry `--white`; Won fills with `--strong`, carries `--on-strong`, tints `--tint-strong` and marks `--strong`. |
| `pages/dashboard/ChartTooltip.tsx`, `Dashboard.module.css` | The tooltip gets two looks: the white one with Midnight text inside the revenue chart (light-surface scope), and `--raised` with `--ink` for Deals won. The revenue "View as table" box uses `--white` and the light-surface scope. Raw `#ffffff` becomes `--white`. |
| `pages/dashboard/RevenueChart.tsx`, `DealsWonChart.tsx` | `"#ffffff"` becomes `tokens.white`; Deals won uses the raised tooltip. |
| `App.tsx` | The `<Toaster>` maps Sonner's `--normal-bg`, `--normal-border` and `--normal-text` to `--toast-bg`, `--toast-border` and `--toast-text` through its `style` prop. |

### Tests

| File | Change |
|---|---|
| `frontend/src/lib/mode.test.ts` (new), `components/ModeButton.test.tsx` (new) | See Proof. |
| `lib/useTokens.test.ts`, `lib/stages.test.ts`, `components/Layout.test.tsx`, `pages/pipeline/Column.test.tsx`, `pages/dashboard/ChartTooltip.test.tsx`, `App.test.tsx` | Updated for the behavior above. The existing "reads the tokens once" test changes to "keeps them until the mode changes". |
| `e2e/light-colors.spec.ts` (new) | The light-mode baseline (success criterion 5). |
| `e2e/mode.spec.ts` (new) | The toggle, remembering, no flash, and dark colors (success criterion 2). |
| `e2e/accessibility.spec.ts` | Every page and the dialog/table checks run in both modes (success criterion 4). |
| `e2e/helpers.ts` | `startInMode(page, mode)`, which sets `localStorage` with `addInitScript` before the first load. |

### Docs

| File | Change |
|---|---|
| `docs/changes/dark-mode/plan.md` | This plan. |
| `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` | Screenshots at 1440 × 900 (success criterion 3). |
| `docs/STATUS.md` | Dark mode done, and what was checked by hand. |
| `docs/spec.md` | Only if the build adds a token the spec doesn't name (the Won "+" circle, the chip × wash, the light-surface scope), so spec and code still match. |

## Order of work

Each phase ends with `npm run check:quick` passing, and the e2e specs named in it passing, before the next starts.

### Phase 1: Lock in today's light mode

Before any color changes, write `e2e/light-colors.spec.ts` and run it against the current code. It reads computed colors (see Proof) and the expected values are written into the test as literals, taken from this run. Commit it on its own, so the baseline is visibly from before the change.

### Phase 2: Tokens, light mode only

1. Add the new tokens to `tokens.css` with light values only, equal to today's, and rename `--tint-midnight` to `--tint-strong`.
2. Replace every raw color and every wrong-role token in the files listed above, file by file.
3. Add the light-surface scope and the two tooltip looks.
4. Run `grep` for `#`, `rgb(`, `white` and `black` outside `tokens.css` and confirm only non-color matches remain (`white-space`).
5. `light-colors.spec.ts` and the full e2e suite pass unchanged. Light mode is now identical but fully tokenized, and dark mode is just a block of values away.

### Phase 3: Mode mechanics

1. `lib/mode.ts` and its unit tests first.
2. The inline script in `index.html`.
3. `ModeButton` in the top bar, with its unit tests.
4. `useTokens` follows `useMode()`.

At the end of this phase the button switches `data-mode` and saves it, though dark mode still looks light.

### Phase 4: Dark values

1. Add the `:root[data-mode="dark"]` block: surfaces, ink, brand `-ink` and `-mark` shades, tints, `--strong` family, toast, washes, shadows, overlay, `color-scheme`.
2. Wire Sonner to the toast tokens.
3. Look at every screen in dark mode in a real browser: tables, board (drag a card), forms, pickers, menus, dialogs, tooltips, messages, empty states, "Not found".
4. Write `e2e/mode.spec.ts` and extend `accessibility.spec.ts` to both modes. Fix what axe finds in the tokens, never with per-component overrides.

### Phase 5: Finish

1. `npm run check` passes (full, with e2e and 80% coverage).
2. The by-hand check from the spec: use the app end to end in both modes with the console open.
3. Save the four screenshots with the sample data, at 1440 × 900.
4. Update `docs/STATUS.md`, and `docs/spec.md` if Phase 2 or 4 added an unnamed token.
5. Go through the intent's five success criteria one by one.

## Risks

| Risk | What we do about it |
|---|---|
| **Light mode drifts.** Swapping `--ink` for `--midnight` on fills, renaming `--tint-midnight` and moving raw values into tokens are all chances to change a color by accident. | Phase 1 records today's computed colors before anything changes, and Phase 2 must pass it with no dark values present. Tokens use literal values, never `color-mix()`, so computed colors serialize the same as today. |
| **The Midnight panel changes in dark mode.** Its white tooltip and white "View as table" box reuse `--ink`, `--ink-muted` and `--line`, which turn Sea Mist on white in dark mode and fail contrast. | The light-surface scope in `tokens.css` keeps light values inside those white islands. The dark-colors e2e test reads the Midnight panel, its title, a tile and the revenue tooltip in dark mode and expects the same values as light. |
| **A flash of light on load.** In development, Vite loads the CSS from JavaScript, so the page can draw before `tokens.css` arrives. | The inline script runs before any module and sets both `data-mode` and `color-scheme: dark`, so even the unstyled canvas is dark. An e2e test blocks `main.tsx` and checks that the attribute and `color-scheme` are already dark. |
| **Charts keep their old colors after a switch.** `useTokens` memoizes the tokens once per mount. | It depends on `useMode()`. An e2e test switches without reloading and reads the Deals won bar fill and grid lines. |
| **Sonner ignores the tokens.** Sonner injects its own CSS at runtime, with `[data-sonner-theme="light"]` variables that a stylesheet rule may not beat. | Map its variables through the `<Toaster style>` prop, which wins over its stylesheet. Don't use Sonner's `theme` prop, since its light colors must match today exactly. e2e checks a toast's colors in both modes. |
| **Code that compares token strings.** `Column.tsx` tests `onFill !== "var(--ink)"`, and Won's pill is dark in one mode and light in the other. | Replace the comparison with a token for Won's "+" circle. A unit test covers the "+" button on every column. |
| **Close contrast calls.** `--ink-muted` on `--raised` is 4.6:1 and the focus ring on `--raised` is 3.05:1, just above the minimum. Axe can't measure everything (focus rings, text over washes, SVG). | Use the spec's exact values. Axe runs on every page in dark mode, plus an open menu, dialog, tooltip and toast, and the by-hand check covers focus rings and the board washes. |
| **Storage unavailable.** `localStorage` can throw (blocked storage, some private modes). | `try`/`catch` in both the inline script and `mode.ts`. A unit test and an e2e test make storage throw and check that the button still switches with no console error (APP-4). |
| **The inline script and `mode.ts` drift.** `index.html` isn't covered by ESLint or the unit tests, and both parse the saved value. | Keep the script to a few lines with one rule (only `dark` means dark), and let the e2e reload and unknown-value tests cover it. |
| **Switching loses what's on screen.** Putting the mode in React state high in the tree, or in a `key`, would remount the router. | The mode lives on `<html>` and in a small store. Nothing above the pages re-renders except what reads it. e2e checks that search text, page and scroll position survive a switch. |
| **Portals.** Radix dialogs and menus and Sonner render outside `#root`. | The attribute goes on `<html>` and the tokens on `:root`, so portals inherit them. Covered by the dark-colors and axe tests. |
| **Slower end-to-end runs.** Axe on nine pages in two modes may pass the 30-second test timeout. | One test per mode rather than one long loop. |
| **Coverage below 80%.** New code needs tests. | `mode.ts`, `ModeButton` and the `useTokens` change each come with unit tests in the same phase. |

## Proof

`npm run check` runs all of this. No pytest changes, since the backend doesn't change, but pytest still runs.

### Unit tests (Vitest)

**`lib/mode.test.ts`** (new)
- No saved value reads as `light`; `light` and `dark` read as themselves; an unknown value such as `"blue"` reads as `light`.
- A storage whose `getItem` throws reads as `light`.
- `saveMode` writes `accountable-mode`; a storage whose `setItem` throws doesn't throw.
- `applyMode("dark")` sets `data-mode="dark"` and `color-scheme: dark` on `<html>`; `applyMode("light")` puts light back.
- `useMode()` re-renders its component when the mode changes, and only then.

**`components/ModeButton.test.tsx`** (new)
- In light mode it reads "Dark mode" with the moon icon; when the saved mode is dark it reads "Light mode" with the sun.
- A click switches to dark: the label changes, `<html>` has `data-mode="dark"`, and `localStorage` holds `dark`. A second click goes back.
- Enter and Space switch it too, and focus stays on the button.
- With storage that throws, the click still switches the mode.

**`components/Layout.test.tsx`**
- The top bar has the mode button after the section links, on every route including "Not found".

**`lib/useTokens.test.ts`**
- Keeps the same values between renders while the mode stays the same.
- Re-reads when the mode changes, and returns the new values.

**`lib/stages.test.ts`**
- Every stage and status fill that carries white text uses a `-fill` token, never an `-ink` one.
- Sea Green, Marigold and Coral fills carry Midnight, not `--ink`.
- Won uses `--strong` with `--on-strong`.

**`pages/pipeline/Column.test.tsx`**
- Every column heading has its labelled "+" button, and Won's "+" uses the mode-aware wash while the other five keep theirs.

**`pages/dashboard/ChartTooltip.test.tsx`**
- The revenue tooltip is the white one on a light surface; the Deals won tooltip is the raised one. Both still show the month, deals and revenue.

**`App.test.tsx`**
- The message area takes its colors from the toast tokens.

### End-to-end tests (Playwright)

**`e2e/light-colors.spec.ts`** (new, written in Phase 1 against today's code). In light mode it reads computed colors and compares them with the recorded values:
- page background and body text; the top bar; the current section pill and its text;
- a panel (background and shadow); `h1` and muted text;
- primary, secondary, quiet and destructive buttons (background, text, and the primary hover);
- a stage badge and a status badge (tint, dot and text), the Late pill and the overdue count chip;
- all six column heading pills (fill and text) and a pipeline card;
- an input's border, a ticked checkbox, a dialog and its overlay, an open row menu;
- chart marks: the Deals won bar fill, its grid lines and axis text, the revenue line, area and point colors, and both tooltips;
- a save message (background, border and text).

**`e2e/mode.spec.ts`** (new)
- **Toggle works (MODE-1):** the button reads "Dark mode", and a click switches the page to `#04232E`, panels to black and ink to Sea Mist at once, with no reload. It now reads "Light mode" with focus still on it. Enter and Space work the same. It's there on "Not found" too.
- **Remembered (MODE-2):** after switching to dark, a reload stays dark and `localStorage["accountable-mode"]` is `dark`. Switching back and reloading stays light. A new browser context starts light.
- **Defaults:** a missing value and an unknown value both load in light mode.
- **No flash:** with `dark` saved and the request for `main.tsx` blocked, `<html>` already has `data-mode="dark"` and `color-scheme: dark`, before any app code or styles load.
- **Storage blocked:** with `localStorage.setItem` made to throw, the button still switches the mode and the console stays clean.
- **Keeps what's on screen:** a search typed in Deals, the page number and the scroll position are unchanged after a switch.
- **Everything follows (MODE-3):** in dark mode, the computed colors match the spec's dark values for a table row, a pipeline card, an input and its border, an open row menu and picker (`--raised`), a dialog (black) and its overlay (Midnight at 70%), a save message (black, `--line`, Sea Mist), the Deals won bars, grid and tooltip, and a stage badge.
- **Midnight panel unchanged (decision 13):** in dark mode the dashboard and pipeline Midnight panels, their titles, a headline tile, the revenue line and its white tooltip have exactly the light-mode values.
- **Charts redraw without a reload:** after a switch, the Deals won bar fill changes from `#049f77` to `#06d6a0`.

**`e2e/accessibility.spec.ts`**
- "No WCAG 2 AA violations, and one h1, on every page" runs once in light mode and once in dark mode, over all nine addresses (success criterion 4).
- The open form dialog (with its errors) and "View as table" checks run in both modes, plus, in dark mode, an open row menu, a chart tooltip and a save message.

**Every existing e2e spec** keeps passing unchanged in light mode, the default. That's the wider proof that light mode still behaves as before.

### By hand

- Use every section in both modes in Chrome, with the console open: switch on each page, drag a card in dark mode, open each dialog, menu and picker, trigger a save message and an error message, hover both charts, tab through to see the focus rings on panels, on `--raised` surfaces, in the Midnight panel and on the stage chip.
- Reload on a dark page and watch for any light flash.
- Save the four screenshots in `docs/changes/dark-mode/`.
- Record the hand checks in `docs/STATUS.md`.
